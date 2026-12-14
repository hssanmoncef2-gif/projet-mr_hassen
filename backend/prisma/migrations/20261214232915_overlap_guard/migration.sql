-- Overlap prevention at the database level (spec §9).
--
-- A doctor cannot hold two overlapping active appointments. Cancelled and
-- rejected appointments release their slot. The range is half-open [startsAt,
-- endsAt), so back-to-back appointments (end == next start) are allowed.
--
-- btree_gist enables gist exclusion constraints on scalar columns.
-- NOTE (deployment): Render PostgreSQL supports btree_gist; it must be
-- creatable by the migration role (see docs/deployment notes).

CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "Appointment"
  ADD CONSTRAINT "Appointment_no_overlap"
  EXCLUDE USING gist (
    "doctorId" WITH =,
    tsrange("startsAt", "endsAt") WITH &&
  )
  WHERE ("status" NOT IN ('CANCELLED', 'REJECTED'));