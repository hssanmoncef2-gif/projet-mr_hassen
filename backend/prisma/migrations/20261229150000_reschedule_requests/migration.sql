ALTER TABLE "BookingRequest" ADD COLUMN "appointmentId" TEXT;
ALTER TABLE "BookingRequest" ADD COLUMN "proposedStartsAt" TIMESTAMP(3);

CREATE INDEX "BookingRequest_appointmentId_idx" ON "BookingRequest"("appointmentId");

CREATE UNIQUE INDEX "BookingRequest_one_active_reschedule_per_appointment"
  ON "BookingRequest"("appointmentId")
  WHERE "appointmentId" IS NOT NULL AND "status" IN ('OPEN', 'OFFERED');

ALTER TABLE "BookingRequest"
  ADD CONSTRAINT "BookingRequest_appointmentId_fkey"
  FOREIGN KEY ("appointmentId") REFERENCES "Appointment"("id") ON DELETE SET NULL ON UPDATE CASCADE;
