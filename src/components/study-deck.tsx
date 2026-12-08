import { Atom, ChevronLeft, ChevronRight, Code2, FlaskConical, Layers, Trash2 } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Pomodoro } from "@/components/pomodoro";
import { Button } from "@/components/ui/button";
import { Label, Textarea } from "@/components/ui/field";
import { dueLabel, formatDelay, review, type Grade } from "@/lib/srs";
import { createCard, loadCards, saveCards, sortByDue, SUBJECTS, type DeckFilter, type StudyCard, type Subject } from "@/lib/study";
import { cn } from "@/lib/utils";

const SUBJECT_ICON: Record<Subject, LucideIcon> = {
  Physics: Atom,
  Chemistry: FlaskConical,
  Coding: Code2,
};

const FILTERS: Array<{ id: DeckFilter; label: string; icon: LucideIcon }> = [
  { id: "All", label: "All", icon: Layers },
  { id: "Physics", label: "Physics", icon: Atom },
  { id: "Chemistry", label: "Chemistry", icon: FlaskConical },
  { id: "Coding", label: "Coding", icon: Code2 },
];

const GRADES: Array<{ id: Grade; label: string; key: string }> = [
  { id: "again", label: "Again", key: "1" },
  { id: "hard", label: "Hard", key: "2" },
  { id: "good", label: "Good", key: "3" },
  { id: "easy", label: "Easy", key: "4" },
];

export function StudyDeck() {
  const [cards, setCards] = useState<StudyCard[] | null>(null);
  const [filter, setFilter] = useState<DeckFilter>("All");
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [subject, setSubject] = useState<Subject>("Physics");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [formError, setFormError] = useState("");

  useEffect(() => {
    setCards(loadCards());
  }, []);

  useEffect(() => {
    if (cards) saveCards(cards);
  }, [cards]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 15000);
    return () => window.clearInterval(id);
  }, []);

  const deck = useMemo(() => {
    if (!cards) return [];
    const filtered = filter === "All" ? cards : cards.filter((card) => card.subject === filter);
    return sortByDue(filtered);
  }, [cards, filter]);

  const index = Math.max(0, deck.findIndex((card) => card.id === currentId));
  const current = deck[index] ?? deck[0];
  const dueCount = deck.filter((card) => card.dueAt <= now).length;

  function go(step: number) {
    if (deck.length === 0) return;
    const base = deck.findIndex((card) => card.id === current?.id);
    const start = base < 0 ? 0 : base;
    const next = deck[(start + step + deck.length) % deck.length];
    setCurrentId(next.id);
    setFlipped(false);
  }

  function chooseFilter(next: DeckFilter) {
    setFilter(next);
    setCurrentId(null);
    setFlipped(false);
  }

  function removeCurrent() {
    if (!current) return;
    const id = current.id;
    const position = deck.findIndex((card) => card.id === id);
    const neighbor = deck[position + 1] ?? deck[position - 1];
    setCards((prev) => (prev ? prev.filter((card) => card.id !== id) : prev));
    setCurrentId(neighbor && neighbor.id !== id ? neighbor.id : null);
    setFlipped(false);
  }

  function gradeCurrent(grade: Grade) {
    if (!current || !cards) return;
    const stamp = Date.now();
    const nextCards = cards.map((card) => (card.id === current.id ? { ...card, ...review(card, grade, stamp) } : card));
    const nextDeck = sortByDue(filter === "All" ? nextCards : nextCards.filter((card) => card.subject === filter));
    const nextDue = nextDeck.find((card) => card.id !== current.id && card.dueAt <= stamp);
    const position = nextDeck.findIndex((card) => card.id === current.id);
    const neighbor = nextDeck[position + 1] ?? nextDeck[0];
    setCards(nextCards);
    setNow(stamp);
    setCurrentId((nextDue ?? neighbor)?.id ?? null);
    setFlipped(false);
  }

  const actions = useRef({ go, gradeCurrent, flipped });
  actions.current = { go, gradeCurrent, flipped };

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable);
      if (typing) return;
      const { go: move, gradeCurrent: grade, flipped: showingAnswer } = actions.current;
      if (event.key === "ArrowRight") {
        event.preventDefault();
        move(1);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        move(-1);
      } else if ((event.key === " " || event.key === "f" || event.key === "F") && target?.tagName !== "BUTTON") {
        event.preventDefault();
        setFlipped((value) => !value);
      } else if (showingAnswer && target?.tagName !== "BUTTON" && ["1", "2", "3", "4"].includes(event.key)) {
        event.preventDefault();
        grade(GRADES[Number(event.key) - 1].id);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function addCard(event: FormEvent) {
    event.preventDefault();
    const nextQuestion = question.trim();
    const nextAnswer = answer.trim();
    if (!nextQuestion || !nextAnswer) {
      setFormError("Add both a question and an answer.");
      return;
    }
    const card = createCard({ question: nextQuestion, answer: nextAnswer, subject });
    setCards((prev) => [card, ...(prev ?? [])]);
    setFilter(subject);
    setCurrentId(card.id);
    setFlipped(false);
    setQuestion("");
    setAnswer("");
    setFormError("");
  }

  const totalLabel = cards === null ? "…" : String(cards.length);

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-4 lg:col-span-2">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-md border border-border bg-surface text-fg" aria-hidden>
            <span className="size-5 rounded-full border-2 border-current" />
          </span>
          <div>
            <h1 className="font-display text-3xl font-medium tracking-tight">StudyPulse</h1>
            <p className="text-sm text-muted">Rate a card after you flip it. Missed ones return in a minute.</p>
          </div>
        </div>
        <p className="text-sm text-muted">
          <span className="font-medium text-fg tabular-nums">{totalLabel}</span> saved on this device
        </p>
      </header>

      <section className="order-2 flex flex-col gap-4 lg:order-none lg:row-span-2" aria-labelledby="deck-heading">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="deck-heading" className="font-display text-xl font-medium tracking-tight">
            Deck
          </h2>
          <p className="text-sm text-subtle">
            <span className="tabular-nums text-fg">{cards === null ? "…" : dueCount}</span> due
            <span className="hidden sm:inline"> · Space flips{flipped ? " · 1–4 rates" : ""}</span>
          </p>
        </div>

        <div className="grid grid-cols-2 gap-1 rounded-md bg-surface-2 p-1 sm:grid-cols-4" role="toolbar" aria-label="Filter by subject">
          {FILTERS.map((item) => {
            const Icon = item.icon;
            const selected = filter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={selected}
                onClick={() => chooseFilter(item.id)}
                className={cn(
                  "pressable inline-flex h-11 min-w-0 items-center justify-center gap-2 rounded-sm px-2 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  selected ? "bg-accent text-accent-fg" : "text-muted hover:text-fg",
                )}
              >
                <Icon className="size-4 shrink-0" aria-hidden />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>

        {cards === null ? (
          <div className="min-h-72 rounded-2xl border border-border bg-surface p-6">
            <p className="text-sm text-muted">Opening your deck…</p>
          </div>
        ) : current ? (
          <>
            <div className="flip-scene">
              <button
                type="button"
                className={cn(
                  "flip-inner w-full rounded-2xl bg-transparent text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  flipped && "is-flipped",
                )}
                onClick={() => setFlipped((value) => !value)}
                aria-pressed={flipped}
                aria-label={flipped ? "Showing the answer. Activate to show the question." : "Showing the question. Activate to reveal the answer."}
              >
                <CardFace
                  side="front"
                  kicker={`${current.subject} · ${dueLabel(current.dueAt, now)}`}
                  title={current.question}
                  hint="Tap the card to flip"
                />
                <CardFace
                  side="back"
                  kicker={`Answer · ${current.subject}`}
                  title={current.answer}
                  hint="Rate how well you recalled it"
                />
              </button>
            </div>

            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
              <Button variant="secondary" onClick={() => go(-1)} aria-label="Previous card">
                <ChevronLeft className="size-4" aria-hidden />
                Previous
              </Button>
              <p className="px-2 text-sm text-muted tabular-nums">
                {index + 1} / {deck.length}
              </p>
              <Button variant="secondary" onClick={() => go(1)} aria-label="Next card">
                Next
                <ChevronRight className="size-4" aria-hidden />
              </Button>
            </div>

            {flipped ? (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label="Schedule next review">
                {GRADES.map((grade) => {
                  const delay = review(current, grade.id, now).dueAt - now;
                  return (
                    <Button
                      key={grade.id}
                      variant={grade.id === "good" ? "primary" : "secondary"}
                      className="h-auto min-h-11 flex-col gap-0 px-2 py-2"
                      onClick={() => gradeCurrent(grade.id)}
                      aria-label={`${grade.label}, next review in ${formatDelay(delay)}`}
                    >
                      <span>{grade.label}</span>
                      <span className={cn("text-xs font-normal tabular-nums", grade.id === "good" ? "text-accent-fg/70" : "text-subtle")}>
                        {formatDelay(delay)}
                      </span>
                    </Button>
                  );
                })}
              </div>
            ) : null}

            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" onClick={() => setFlipped((value) => !value)}>
                {flipped ? "Show question" : "Flip"}
              </Button>
              <Button variant="danger" onClick={removeCurrent}>
                <Trash2 className="size-4" aria-hidden />
                Remove
              </Button>
            </div>
          </>
        ) : (
          <div className="flex min-h-72 flex-col justify-center rounded-2xl border border-dashed border-border bg-surface p-6">
            <p className="font-display text-2xl font-medium tracking-tight">
              {filter === "All" ? "Your deck is empty" : `No ${filter} cards`}
            </p>
            <p className="mt-2 max-w-sm text-sm text-muted">
              {filter === "All"
                ? "Write a question and an answer to make the first card."
                : "Add one below, or switch the filter to see the rest of your deck."}
            </p>
          </div>
        )}
      </section>

      <div className="order-1 lg:order-none">
        <Pomodoro />
      </div>

      <CardForm
        subject={subject}
        question={question}
        answer={answer}
        error={formError}
        onSubject={setSubject}
        onQuestion={(value) => {
          setQuestion(value);
          if (formError) setFormError("");
        }}
        onAnswer={(value) => {
          setAnswer(value);
          if (formError) setFormError("");
        }}
        onSubmit={addCard}
      />
    </>
  );
}

function CardFace({
  side,
  kicker,
  title,
  hint,
}: {
  side: "front" | "back";
  kicker: string;
  title: string;
  hint: string;
}) {
  return (
    <span
      className={cn(
        "flip-face flex min-h-72 w-full flex-col rounded-2xl border p-6 card-shadow",
        side === "back" ? "flip-back border-border-strong bg-surface-2" : "border-border bg-surface",
      )}
    >
      <span className="text-sm font-medium text-subtle">{kicker}</span>
      <span className="mt-4 flex flex-1 items-center font-display text-2xl font-medium tracking-tight break-words text-fg sm:text-3xl">
        {title}
      </span>
      <span className="mt-6 text-sm text-subtle">{hint}</span>
    </span>
  );
}

function CardForm({
  subject,
  question,
  answer,
  error,
  onSubject,
  onQuestion,
  onAnswer,
  onSubmit,
}: {
  subject: Subject;
  question: string;
  answer: string;
  error: string;
  onSubject: (subject: Subject) => void;
  onQuestion: (value: string) => void;
  onAnswer: (value: string) => void;
  onSubmit: (event: FormEvent) => void;
}) {
  return (
    <section className="order-3 rounded-2xl border border-border bg-surface p-6 lg:order-none" aria-labelledby="new-card-heading">
      <h2 id="new-card-heading" className="font-display text-xl font-medium tracking-tight">
        New card
      </h2>
      <p className="mt-1 text-sm text-subtle">It stays in this browser after you refresh.</p>

      <form className="mt-5 flex flex-col gap-4" onSubmit={onSubmit}>
        <fieldset>
          <legend className="text-sm font-medium text-muted">Subject</legend>
          <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label="Subject">
            {SUBJECTS.map((item) => {
              const Icon = SUBJECT_ICON[item];
              const selected = subject === item;
              return (
                <button
                  key={item}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => onSubject(item)}
                  className={cn(
                    "pressable inline-flex h-11 items-center gap-2 rounded-md border px-3 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    selected ? "border-transparent bg-accent text-accent-fg" : "border-border text-muted hover:text-fg",
                  )}
                >
                  <Icon className="size-4" aria-hidden />
                  {item}
                </button>
              );
            })}
          </div>
        </fieldset>

        <div className="flex flex-col gap-2">
          <Label htmlFor="card-question">Question</Label>
          <Textarea
            id="card-question"
            value={question}
            onChange={(event) => onQuestion(event.target.value)}
            placeholder="What should you be able to recall?"
            required
          />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="card-answer">Answer</Label>
          <Textarea
            id="card-answer"
            value={answer}
            onChange={(event) => onAnswer(event.target.value)}
            placeholder="The answer you want on the back"
            required
          />
        </div>

        {error ? (
          <p className="text-sm text-danger" role="alert">
            {error}
          </p>
        ) : null}

        <Button type="submit" className="w-full">
          Add card
        </Button>
      </form>
    </section>
  );
}
