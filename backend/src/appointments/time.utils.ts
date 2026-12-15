/**
 * Scheduling time helpers (Phase 3).
 *
 * Convention: all appointment times are clinic-local times stored as
 * UTC-naive timestamps. The engine computes exclusively in UTC so results
 * are deterministic regardless of the server's timezone. The frontend
 * formats/collects times as the clinic's local wall-clock time.
 */

export function parseDateKey(key: string): Date {
  // "YYYY-MM-DD" -> UTC midnight
  const [y, m, d] = key.split('-').map(Number);
  if (!y || !m || !d) throw new Error(`Invalid date key: ${key}`);
  return new Date(Date.UTC(y, m - 1, d));
}

export function dateKey(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Minutes from UTC midnight. */
export function minutesOfDay(d: Date): number {
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

/** UTC timestamp for a given day key + minute-of-day. */
export function dateAtMinutes(dayKeyStr: string, minute: number): Date {
  return new Date(parseDateKey(dayKeyStr).getTime() + minute * 60_000);
}

export function addMinutes(d: Date, minutes: number): Date {
  return new Date(d.getTime() + minutes * 60_000);
}

/** 0=Sun .. 6=Sat (UTC). */
export function dayOfWeekUtc(d: Date): number {
  return d.getUTCDay();
}

export function startOfDayUtc(d: Date): Date {
  return parseDateKey(dateKey(d));
}

export function isSameDayUtc(a: Date, b: Date): boolean {
  return dateKey(a) === dateKey(b);
}

// ---------------------------------------------------------------------------
// Pure slot computation (no DB access — unit-testable)
// ---------------------------------------------------------------------------

export interface MinuteWindow {
  start: number;
  end: number;
}

export interface SlotComputationInput {
  /** Working window for the day, minutes from midnight. */
  window: MinuteWindow | null;
  /** Breaks + blocks that remove time from the day. */
  unavailableWindows: MinuteWindow[];
  /** Existing ACTIVE appointments for the doctor that day, in minutes. */
  booked: MinuteWindow[];
  durationMin: number;
  /** Cooldown between appointments with the same doctor, minutes. */
  cooldownMin: number;
}

export interface ComputedSlot extends MinuteWindow {
  available: boolean;
  reason?: 'break' | 'booked' | 'cooldown';
}

function overlaps(a: MinuteWindow, b: MinuteWindow): boolean {
  return a.start < b.end && b.start < a.end;
}

/**
 * Tiles the working window into `durationMin` slots and marks each slot
 * available / unavailable (break, booked, or cooldown violation).
 * Cooldown: a candidate may not start before (booked.end + cooldown) nor end
 * after (booked.start - cooldown) — i.e. no active appointment within
 * ±cooldown minutes of the candidate.
 */
export function computeDaySlots(input: SlotComputationInput): ComputedSlot[] {
  const { window, unavailableWindows, booked, durationMin, cooldownMin } =
    input;
  if (!window || durationMin <= 0) return [];

  const slots: ComputedSlot[] = [];
  for (
    let start = window.start;
    start + durationMin <= window.end;
    start += durationMin
  ) {
    const candidate: MinuteWindow = { start, end: start + durationMin };

    if (unavailableWindows.some((w) => overlaps(candidate, w))) {
      slots.push({ ...candidate, available: false, reason: 'break' });
      continue;
    }
    if (booked.some((w) => overlaps(candidate, w))) {
      slots.push({ ...candidate, available: false, reason: 'booked' });
      continue;
    }
    const cooldownConflict = booked.some(
      (w) =>
        candidate.start < w.end + cooldownMin &&
        w.start < candidate.end + cooldownMin,
    );
    if (cooldownConflict) {
      slots.push({ ...candidate, available: false, reason: 'cooldown' });
      continue;
    }
    slots.push({ ...candidate, available: true });
  }
  return slots;
}