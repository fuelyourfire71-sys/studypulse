import { Pause, Play, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { FOCUS_MS, formatRemaining, loadTimer, saveTimer, todayKey, type TimerPhase, type TimerSnapshot } from "@/lib/timer";

const RADIUS = 52;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

function statusLabel(phase: TimerPhase): string {
  if (phase === "running") return "Focusing";
  if (phase === "paused") return "Paused";
  if (phase === "done") return "Session complete";
  return "Ready";
}

export function Pomodoro() {
  const [timer, setTimer] = useState<TimerSnapshot | null>(null);

  useEffect(() => {
    setTimer(loadTimer());
  }, []);

  useEffect(() => {
    if (!timer) return;
    saveTimer({
      ...timer,
      remainingMs: timer.phase === "running" && timer.endsAt ? Math.max(0, timer.endsAt - Date.now()) : timer.remainingMs,
    });
  }, [timer?.phase, timer?.endsAt, timer?.sessions, timer?.sessionDay, timer?.phase === "running" ? 0 : timer?.remainingMs]);

  useEffect(() => {
    if (!timer || timer.phase !== "running" || timer.endsAt === null) return;
    const endsAt = timer.endsAt;
    const id = window.setInterval(() => {
      const remainingMs = Math.max(0, endsAt - Date.now());
      if (remainingMs <= 0) {
        setTimer((current) => {
          if (!current || current.phase !== "running") return current;
          const day = todayKey();
          const sessions = current.sessionDay === day ? current.sessions : 0;
          return {
            phase: "done",
            remainingMs: 0,
            endsAt: null,
            sessions: sessions + 1,
            sessionDay: day,
          };
        });
        return;
      }
      setTimer((current) => {
        if (!current || current.phase !== "running") return current;
        if (current.remainingMs === remainingMs) return current;
        return { ...current, remainingMs };
      });
    }, 200);
    return () => window.clearInterval(id);
  }, [timer?.phase, timer?.endsAt]);

  if (!timer) {
    return (
      <section className="rounded-2xl border border-border bg-surface p-6" aria-hidden>
        <p className="text-sm text-muted">Focus timer</p>
      </section>
    );
  }

  const remaining = timer.phase === "done" ? 0 : timer.remainingMs;
  const dashOffset = CIRCUMFERENCE * (remaining / FOCUS_MS);

  function start() {
    setTimer((current) => {
      if (!current || current.phase === "running") return current;
      const day = todayKey();
      const sessions = current.sessionDay === day ? current.sessions : 0;
      const remainingMs = current.phase === "done" || current.remainingMs <= 0 ? FOCUS_MS : current.remainingMs;
      return {
        phase: "running",
        remainingMs,
        endsAt: Date.now() + remainingMs,
        sessions,
        sessionDay: day,
      };
    });
  }

  function pause() {
    setTimer((current) => {
      if (!current || current.phase !== "running" || !current.endsAt) return current;
      return {
        ...current,
        phase: "paused",
        remainingMs: Math.max(0, current.endsAt - Date.now()),
        endsAt: null,
      };
    });
  }

  function reset() {
    setTimer((current) => {
      if (!current) return current;
      const day = todayKey();
      return {
        phase: "idle",
        remainingMs: FOCUS_MS,
        endsAt: null,
        sessions: current.sessionDay === day ? current.sessions : 0,
        sessionDay: day,
      };
    });
  }

  return (
    <section className="rounded-2xl border border-border bg-surface p-6" aria-labelledby="focus-heading">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="focus-heading" className="font-display text-xl font-medium tracking-tight">
          Focus
        </h2>
        <p className="text-sm text-muted">{statusLabel(timer.phase)}</p>
      </div>
      <p className="mt-1 text-sm text-subtle">25 minutes. One sitting.</p>

      <div className="relative mx-auto mt-6 grid size-48 place-items-center">
        <svg viewBox="0 0 120 120" className="absolute inset-0 size-full -rotate-90" aria-hidden>
          <circle cx="60" cy="60" r={RADIUS} fill="none" className="stroke-border" strokeWidth="4" />
          <circle
            cx="60"
            cy="60"
            r={RADIUS}
            fill="none"
            className="timer-arc stroke-fg"
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={dashOffset}
          />
        </svg>
        <p
          className="font-mono text-4xl font-medium tracking-tight tabular-nums"
          role="timer"
          aria-label={`${formatRemaining(remaining)} remaining`}
        >
          {formatRemaining(remaining)}
        </p>
      </div>

      <p className="sr-only" aria-live="polite">
        {statusLabel(timer.phase)}
      </p>

      <div className="mt-6 grid grid-cols-3 gap-2">
        <Button className="px-2" onClick={start} disabled={timer.phase === "running"} aria-label="Start timer">
          <Play className="size-4 shrink-0" aria-hidden />
          Start
        </Button>
        <Button className="px-2" variant="secondary" onClick={pause} disabled={timer.phase !== "running"} aria-label="Pause timer">
          <Pause className="size-4 shrink-0" aria-hidden />
          Pause
        </Button>
        <Button className="px-2" variant="secondary" onClick={reset} aria-label="Reset timer">
          <RotateCcw className="size-4 shrink-0" aria-hidden />
          Reset
        </Button>
      </div>

      <p className="mt-5 flex items-baseline justify-between border-t border-border pt-4 text-sm">
        <span className="text-muted">Sessions today</span>
        <span className="font-medium tabular-nums">{timer.sessions}</span>
      </p>
    </section>
  );
}
