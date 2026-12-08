/** SM-2 scheduling with a one-minute relearn step for missed cards. */

export type Grade = "again" | "hard" | "good" | "easy";

export type ReviewState = {
  ease: number;
  intervalDays: number;
  reps: number;
  lapses: number;
  dueAt: number;
};

const MIN_EASE = 1.3;
const DAY_MS = 24 * 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;

export function freshReview(now = Date.now()): ReviewState {
  return { ease: 2.5, intervalDays: 0, reps: 0, lapses: 0, dueAt: now };
}

function clampEase(ease: number): number {
  return Math.round(Math.max(MIN_EASE, ease) * 100) / 100;
}

/** SuperMemo EF': EF + (0.1 − (5−q) × (0.08 + (5−q) × 0.02)). */
function nextEase(ease: number, quality: 3 | 4 | 5): number {
  const delta = 5 - quality;
  return clampEase(ease + (0.1 - delta * (0.08 + delta * 0.02)));
}

function passingInterval(state: ReviewState, grade: Exclude<Grade, "again">, ease: number): number {
  const { intervalDays, reps } = state;
  if (reps === 0) {
    if (grade === "hard") return 0.5;
    if (grade === "easy") return 4;
    return 1;
  }
  if (reps === 1) {
    if (grade === "hard") return 4;
    if (grade === "easy") return 8;
    return 6;
  }
  if (grade === "hard") return Math.max(intervalDays, Math.round(intervalDays * 1.2 * 10) / 10);
  const factor = grade === "easy" ? ease * 1.3 : ease;
  return Math.max(1, Math.round(intervalDays * factor));
}

export function review(state: ReviewState, grade: Grade, now = Date.now()): ReviewState {
  if (grade === "again") {
    const wasKnown = state.reps > 0 || state.intervalDays > 0;
    return {
      ease: clampEase(state.ease - 0.2),
      intervalDays: 0,
      reps: 0,
      lapses: state.lapses + (wasKnown ? 1 : 0),
      dueAt: now + MINUTE_MS,
    };
  }

  const quality = grade === "hard" ? 3 : grade === "good" ? 4 : 5;
  const ease = nextEase(state.ease, quality);
  const intervalDays = passingInterval(state, grade, ease);
  return {
    ease,
    intervalDays,
    reps: state.reps + 1,
    lapses: state.lapses,
    dueAt: now + Math.round(intervalDays * DAY_MS),
  };
}

export function formatDelay(ms: number): string {
  const minutes = Math.max(1, Math.round(Math.max(0, ms) / MINUTE_MS));
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.round(minutes / 60);
  if (hours < 36) return `${hours}h`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d`;
  const months = Math.max(1, Math.round(days / 30));
  if (months < 24) return `${months}mo`;
  return `${Math.round(months / 12)}y`;
}

export function dueLabel(dueAt: number, now: number): string {
  const delta = dueAt - now;
  if (delta <= 30_000) return "Due now";
  return `In ${formatDelay(delta)}`;
}
