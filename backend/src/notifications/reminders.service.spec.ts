import { describe, expect, it } from 'vitest';
import { RemindersService } from './reminders.service.js';

describe('RemindersService.reminderWindow', () => {
  const now = Date.parse('2026-12-15T10:00:00.000Z');

  it('spans the 15-minute cron tick ending at the lead time', () => {
    const { from, to } = RemindersService.reminderWindow(now, 24);
    const lead = now + 24 * 3_600_000;
    expect(to.getTime()).toBe(lead);
    expect(from.getTime()).toBe(lead - 15 * 60_000);
  });

  it('respects a custom lead (spec: 24h default, admin-configurable)', () => {
    const { from, to } = RemindersService.reminderWindow(now, 2);
    const lead = now + 2 * 3_600_000;
    expect(to.getTime()).toBe(lead);
    expect(from.getTime()).toBe(lead - 15 * 60_000);
  });

  it('never includes appointments further out than the lead', () => {
    const { to } = RemindersService.reminderWindow(now, 24);
    const farFuture = new Date(now + 25 * 3_600_000);
    expect(farFuture.getTime() > to.getTime()).toBe(true);
  });
});