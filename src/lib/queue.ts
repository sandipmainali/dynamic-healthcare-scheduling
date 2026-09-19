/**
 * Shared severity ordering for doctor-facing queues. Mirrors the server-side
 * QueueEntry.priorityScore heuristic (priority + wait time) so lists are consistent whether or
 * not a queue entry has been created yet for an appointment (e.g. still HELD/PENDING_PAYMENT).
 */
const BASE_SCORE: Record<string, number> = { EMERGENCY: 1000, URGENT: 500, ROUTINE: 100 };

export function queueSeverityScore(priority: string, priorityScore: number | null | undefined, startsAt: string, now = new Date()) {
  if (typeof priorityScore === "number") return priorityScore;
  const base = BASE_SCORE[priority] ?? BASE_SCORE.ROUTINE;
  const waitMinutes = Math.max(0, (now.getTime() - new Date(startsAt).getTime()) / 60_000);
  return Math.round(base + waitMinutes);
}

export function sortBySeverity<T extends { priority: string; priorityScore?: number | null; startsAt: string }>(rows: T[]): T[] {
  const now = new Date();
  return [...rows].sort((a, b) => queueSeverityScore(b.priority, b.priorityScore, b.startsAt, now) - queueSeverityScore(a.priority, a.priorityScore, a.startsAt, now));
}
