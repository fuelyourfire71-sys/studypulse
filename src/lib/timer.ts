export const FOCUS_MS = 25 * 60 * 1000;

export type TimerPhase = "idle" | "running" | "paused" | "done";

export type TimerSnapshot = {
  phase: TimerPhase;
  remainingMs: number;
  endsAt: number | null;
  sessions: number;
  sessionDay: string;
};

const STORAGE_KEY = "studypulse.timer.v1";

export function todayKey(now = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export function formatRemaining(ms: number): string {
  const safe = Math.max(0, ms);
  const totalSeconds = Math.ceil(safe / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function freshSnapshot(): TimerSnapshot {
  return {
    phase: "idle",
    remainingMs: FOCUS_MS,
    endsAt: null,
    sessions: 0,
    sessionDay: todayKey(),
  };
}

function normalize(raw: Partial<TimerSnapshot> | null): TimerSnapshot {
  const base = freshSnapshot();
  if (!raw) return base;
  const day = todayKey();
  const sessions = raw.sessionDay === day && typeof raw.sessions === "number" ? raw.sessions : 0;
  let phase: TimerPhase =
    raw.phase === "running" || raw.phase === "paused" || raw.phase === "done" || raw.phase === "idle"
      ? raw.phase
      : "idle";
  let remainingMs =
    typeof raw.remainingMs === "number" ? Math.max(0, Math.min(FOCUS_MS, raw.remainingMs)) : FOCUS_MS;
  let endsAt = typeof raw.endsAt === "number" ? raw.endsAt : null;

  if (phase === "running" && endsAt) {
    remainingMs = Math.max(0, endsAt - Date.now());
    if (remainingMs <= 0) {
      phase = "done";
      remainingMs = 0;
      endsAt = null;
      return {
        phase,
        remainingMs,
        endsAt,
        sessions: sessions + 1,
        sessionDay: day,
      };
    }
  }

  if (phase !== "running") endsAt = null;
  if (phase === "done") remainingMs = 0;
  if (phase === "idle" && remainingMs <= 0) remainingMs = FOCUS_MS;

  return { phase, remainingMs, endsAt, sessions, sessionDay: day };
}

export function loadTimer(): TimerSnapshot {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return freshSnapshot();
    return normalize(JSON.parse(raw) as Partial<TimerSnapshot>);
  } catch {
    return freshSnapshot();
  }
}

export function saveTimer(snapshot: TimerSnapshot): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
}
