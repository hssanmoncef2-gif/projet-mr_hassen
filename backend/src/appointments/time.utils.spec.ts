import { describe, expect, it } from 'vitest';
import {
  addMinutes,
  computeDaySlots,
  dateAtMinutes,
  dateKey,
  dayOfWeekUtc,
  parseDateKey,
  type MinuteWindow,
} from './time.utils.js';

describe('time utils', () => {
  it('parses and formats date keys as UTC', () => {
    const d = parseDateKey('2026-12-20');
    expect(d.toISOString()).toBe('2026-12-20T00:00:00.000Z');
    expect(dateKey(d)).toBe('2026-12-20');
  });

  it('builds timestamps from minutes of day', () => {
    const d = dateAtMinutes('2026-12-20', 615); // 10:15
    expect(d.toISOString()).toBe('2026-12-20T10:15:00.000Z');
    expect(addMinutes(d, 45).toISOString()).toBe('2026-12-20T11:00:00.000Z');
  });

  it('computes UTC day of week', () => {
    expect(dayOfWeekUtc(parseDateKey('2026-12-20'))).toBe(0); // Sunday
    expect(dayOfWeekUtc(parseDateKey('2026-12-21'))).toBe(1); // Monday
  });
});

describe('computeDaySlots', () => {
  const base = {
    window: { start: 480, end: 1020 } as MinuteWindow, // 08:00–17:00
    unavailableWindows: [] as MinuteWindow[],
    booked: [] as MinuteWindow[],
    durationMin: 30,
    cooldownMin: 10,
  };

  it('tiles the working window into slots', () => {
    const slots = computeDaySlots(base);
    expect(slots).toHaveLength(18); // (17:00-08:00)/30min
    expect(slots[0]).toMatchObject({ start: 480, end: 510, available: true });
    expect(slots.at(-1)).toMatchObject({ start: 990, end: 1020, available: true });
  });

  it('returns nothing without a window', () => {
    expect(computeDaySlots({ ...base, window: null })).toEqual([]);
  });

  it('marks slots overlapping a break as unavailable', () => {
    const slots = computeDaySlots({
      ...base,
      unavailableWindows: [{ start: 750, end: 810 }], // 12:30–13:30
    });
    const breakSlots = slots.filter((s) => s.reason === 'break');
    expect(breakSlots.map((s) => s.start)).toEqual([750, 780]);
    expect(slots.filter((s) => s.available)).toHaveLength(16);
  });

  it('marks overlapping booked slots and respects cooldown around them', () => {
    const slots = computeDaySlots({
      ...base,
      booked: [{ start: 600, end: 630 }], // 10:00–10:30 booked
    });
    const byStart = new Map(slots.map((s) => [s.start, s]));
    // overlapping slot
    expect(byStart.get(600)).toMatchObject({ available: false, reason: 'booked' });
    // cooldown after: 10:30 start would end 11:00; booked ends 10:30 + 10 cooldown
    // => 10:30 slot candidate.start(630) < 630+10? no: candidate.start < w.end+cooldown => 630 < 640 true => cooldown
    expect(byStart.get(630)).toMatchObject({ available: false, reason: 'cooldown' });
    // 11:00 slot: candidate.start(660) < 640? no; w.start(600) < candidate.end(690)+10? yes but rule is
    // candidate.start < w.end + cooldown (660 < 640 false) OR w.start < candidate.end + cooldown (600 < 700 true)
    // hmm — second clause would flag everything after. Verify actual behavior:
    const slot660 = byStart.get(660);
    expect(slot660?.available).toBe(true); // must be bookable: 30min gap after cooldown
  });

  it('flags slots before a booked appointment within cooldown', () => {
    const slots = computeDaySlots({
      ...base,
      booked: [{ start: 600, end: 630 }],
    });
    const byStart = new Map(slots.map((s) => [s.start, s]));
    // 09:30 slot (570–600): ends exactly when booked starts; cooldown requires
    // gap >= 10 => unavailable
    expect(byStart.get(570)).toMatchObject({ available: false });
    // 09:00 slot (540–570): 30min gap => available
    expect(byStart.get(540)).toMatchObject({ available: true });
  });

  it('zero cooldown allows back-to-back slots', () => {
    const slots = computeDaySlots({
      ...base,
      cooldownMin: 0,
      booked: [{ start: 600, end: 630 }],
    });
    const byStart = new Map(slots.map((s) => [s.start, s]));
    expect(byStart.get(630)).toMatchObject({ available: true });
    expect(byStart.get(570)).toMatchObject({ available: true });
  });

  it('break takes precedence over booked/cooldown reasons', () => {
    const slots = computeDaySlots({
      ...base,
      unavailableWindows: [{ start: 540, end: 660 }],
      booked: [{ start: 555, end: 585 }],
    });
    const byStart = new Map(slots.map((s) => [s.start, s]));
    expect(byStart.get(540)?.reason).toBe('break');
  });
});