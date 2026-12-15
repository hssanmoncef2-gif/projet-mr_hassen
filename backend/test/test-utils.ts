/** Shared helpers for e2e specs. */

/**
 * Next occurrence of a UTC weekday (0=Sun..6=Sat) at least `minDays` ahead,
 * at the given UTC hour. Times are UTC-naive clinic wall-clock (see
 * src/appointments/time.utils.ts).
 */
export function futureWeekdayDate(
  weekday: number,
  minDays: number,
  hour: number,
  minute = 0,
): Date {
  const d = new Date();
  d.setUTCHours(hour, minute, 0, 0);
  const delta = (weekday - d.getUTCDay() + 7) % 7 || 7;
  d.setUTCDate(d.getUTCDate() + delta);
  if (d.getTime() < Date.now() + minDays * 86_400_000) {
    d.setUTCDate(d.getUTCDate() + 7);
  }
  return d;
}