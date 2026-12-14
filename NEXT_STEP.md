# NEXT_STEP

**Phase 3 — Scheduling engine** (the core business logic). Start with task 3.1.

Phase 2 is COMPLETE (schema, migrations, seed, auth, RBAC, catalog, schedules,
people, clinic, audit — all curl-verified, unit 14/14 + e2e 1/1).

Phase 3 tasks, in order (see IMPLEMENTATION_PLAN.md):
1. **3.1 AvailabilityService** — generate bookable slots for a doctor+service+date:
   weekly schedule − breaks − exceptions (holiday/unavailable/block/temp-change)
   − replacement shifts − booked appointments; duration from DoctorServiceDuration
   or Service.defaultDurationMin; respect maxAdvanceBookingDays + clinic opening
   hours. Unit-test heavily (edge cases: break splits, temp changes, Sat/Sun).
2. **3.2 BookingService** — create appointment inside a transaction with a
   per-doctor PostgreSQL advisory lock (`pg_advisory_xact_lock(hashtext(doctorId))`);
   re-validate overlap + cooldown (ClinicSettings.cooldownMinutes, default 10)
   server-side; status = autoConfirm ? CONFIRMED : PENDING; generate unique
   `reference` (crypto, ≥96 bits); guest vs patient paths; audit + notification hooks.
3. **3.3 Concurrency test** — N parallel bookings for one slot → exactly 1 wins
   (exclusion constraint is the last line of defense; advisory lock prevents waste).
4. **3.4 Status transitions** — approve/reject/complete/cancel/no-show + reschedule
   (validates target slot, links rescheduledFromId) + deadline rules
   (cancellationDeadlineHours / rescheduleDeadlineHours from settings).
5. **3.5 Exceptions admin** — already exposed (Phase 2 schedules module); add
   availability-aware checks where needed.
6. **3.6 Booking requests** — create/list/offer/close queue (REQUESTS_MANAGE);
   never reserves slots.
7. **3.7 Waitlist** — join; on cancellation find WAITING matches (doctor/service/
   date proximity); notify; claim via transaction + lock with claimToken +
   claimExpiresAt (settings.waitlistClaimExpiryMinutes); release expired;
   double-claim race test.

Conventions: reuse `mapPrismaError`, audit.log on mutations, Zod schemas,
`@RequirePermissions`, unit specs beside code. Appointments module will live in
`src/appointments/`.

Prereqs: DB running; API dev server optional (tests run standalone).