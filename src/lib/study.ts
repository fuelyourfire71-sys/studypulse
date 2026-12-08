import { freshReview, review, type Grade, type ReviewState } from "@/lib/srs";

export const SUBJECTS = ["Physics", "Chemistry", "Coding"] as const;

export type Subject = (typeof SUBJECTS)[number];
export type DeckFilter = "All" | Subject;
export type { Grade };

export type StudyCard = {
  id: string;
  question: string;
  answer: string;
  subject: Subject;
  createdAt: number;
} & ReviewState;

const STORAGE_KEY = "studypulse.cards.v1";

const SEED: Array<Pick<StudyCard, "question" | "answer" | "subject">> = [
  {
    subject: "Physics",
    question: "What does Newton's second law state?",
    answer: "The net force on an object equals its mass times its acceleration: F = ma.",
  },
  {
    subject: "Chemistry",
    question: "What is an isotope?",
    answer:
      "Atoms of the same element with the same number of protons, but a different number of neutrons.",
  },
  {
    subject: "Coding",
    question: "What is the difference between let and const?",
    answer:
      "Both are block-scoped. let can be reassigned. const cannot be reassigned after it is initialized.",
  },
  {
    subject: "Physics",
    question: "How do speed and velocity differ?",
    answer: "Speed is a scalar — how fast. Velocity is a vector: speed with a direction.",
  },
  {
    subject: "Chemistry",
    question: "What does pH measure?",
    answer:
      "How acidic or alkaline a solution is: the negative logarithm of its hydrogen-ion concentration.",
  },
  {
    subject: "Coding",
    question: "What does Big-O notation describe?",
    answer:
      "How an algorithm's time or space grows as the input gets larger, ignoring constant factors.",
  },
];

function isSubject(value: unknown): value is Subject {
  return value === "Physics" || value === "Chemistry" || value === "Coding";
}

function isCard(value: unknown): value is StudyCard {
  if (!value || typeof value !== "object") return false;
  const card = value as StudyCard;
  return (
    typeof card.id === "string" &&
    typeof card.question === "string" &&
    typeof card.answer === "string" &&
    isSubject(card.subject) &&
    typeof card.createdAt === "number"
  );
}

function num(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function normalizeCard(card: StudyCard): StudyCard {
  const fresh = freshReview(card.createdAt);
  return {
    ...card,
    ease: Math.max(1.3, num(card.ease, fresh.ease)),
    intervalDays: Math.max(0, num(card.intervalDays, fresh.intervalDays)),
    reps: Math.max(0, Math.round(num(card.reps, fresh.reps))),
    lapses: Math.max(0, Math.round(num(card.lapses, fresh.lapses))),
    dueAt: num(card.dueAt, fresh.dueAt),
  };
}

function makeSeed(): StudyCard[] {
  const now = Date.now();
  return SEED.map((card, index) => ({
    ...card,
    ...freshReview(now - index),
    id: crypto.randomUUID(),
    createdAt: now - index,
  }));
}

export function loadCards(): StudyCard[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) {
      const seeded = makeSeed();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isCard).map(normalizeCard);
  } catch {
    return [];
  }
}

export function saveCards(cards: StudyCard[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(cards));
}

export function createCard(input: {
  question: string;
  answer: string;
  subject: Subject;
}): StudyCard {
  return {
    id: crypto.randomUUID(),
    question: input.question.trim(),
    answer: input.answer.trim(),
    subject: input.subject,
    createdAt: Date.now(),
    ...freshReview(),
  };
}

export function scheduleCard(card: StudyCard, grade: Grade, now = Date.now()): StudyCard {
  return { ...card, ...review(card, grade, now) };
}

export function sortByDue(cards: StudyCard[]): StudyCard[] {
  return [...cards].sort((a, b) => a.dueAt - b.dueAt || b.createdAt - a.createdAt);
}
