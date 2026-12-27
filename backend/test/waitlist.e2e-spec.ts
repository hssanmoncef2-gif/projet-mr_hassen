import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, StandardSchemaValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from './../src/app.module.js';
import { PrismaService } from './../src/prisma/prisma.service.js';
import { AppointmentsService } from './../src/appointments/appointments.service.js';
import { WaitlistService } from './../src/waitlist/waitlist.service.js';
import { futureWeekdayDate } from './test-utils.js';

/**
 * Waitlist + booking-request integration tests (Phase 3, tasks 3.6–3.7).
 */
describe('Waitlist & requests (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let appointments: AppointmentsService;
  let waitlist: WaitlistService;
  let adminToken: string;

  const createdAppointments: string[] = [];
  const createdWaitlist: string[] = [];
  const createdRequests: string[] = [];

  const DOCTOR = 'doc_medalitrad';
  const SERVICE = 'svc_general_consult'; // autoConfirm

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api', { exclude: ['health', 'docs'] });
    app.useGlobalPipes(new StandardSchemaValidationPipe());
    await app.init();
    prisma = moduleFixture.get(PrismaService);
    appointments = moduleFixture.get(AppointmentsService);
    waitlist = moduleFixture.get(WaitlistService);

    const login = await request(app.getHttpServer())
      .post('/api/auth/staff/login')
      .send({ email: 'moncefhssan@carevia-demo.local', password: process.env.CAREVIA_MONCEFHSSAN })
      .expect(200);
    adminToken = login.body.accessToken;
  });

  afterAll(async () => {
    const appts = await prisma.appointment.findMany({
      where: { reference: { in: createdAppointments } },
      select: { id: true },
    });
    const ids = appts.map((a) => a.id);
    if (ids.length) {
      await prisma.notification.deleteMany({ where: { appointmentId: { in: ids } } });
      await prisma.auditLog.deleteMany({ where: { appointmentId: { in: ids } } });
      await prisma.waitlistEntry.updateMany({
        where: { matchedAppointmentId: { in: ids } },
        data: { matchedAppointmentId: null },
      });
      await prisma.appointment.deleteMany({ where: { id: { in: ids } } });
    }
    await prisma.waitlistEntry.deleteMany({ where: { id: { in: createdWaitlist } } });
    await prisma.bookingRequest.deleteMany({ where: { id: { in: createdRequests } } });
    await prisma.notification.deleteMany({
      where: { type: { startsWith: 'waitlist.' } },
    });
    await app.close();
  });

  /** Poll until condition true (event handlers are fire-and-forget). */
  async function waitFor(cond: () => Promise<boolean>, ms = 3000): Promise<void> {
    const start = Date.now();
    while (Date.now() - start < ms) {
      if (await cond()) return;
      await new Promise((r) => setTimeout(r, 100));
    }
    throw new Error('waitFor timed out');
  }

  async function bookConfirmed(startsAt: Date, email: string) {
    const result = await appointments.createBooking({
      doctorId: DOCTOR,
      serviceId: SERVICE,
      startsAt,
      guest: { fullName: 'WL Test', email, phone: '+216 55 000 100' },
    });
    createdAppointments.push(result.reference);
    return result;
  }

  // ------------------------------------------------------------- waitlist

  it('matches a freed slot to the first eligible waiter and claims it', async () => {
    // 1. Patient joins the waitlist (flexible doctor/service)
    const joined = await waitlist.join({
      guestFullName: 'Waitlist Guest',
      guestEmail: 'wl-guest@carevia-demo.local',
      preferredDates: [],
    });
    createdWaitlist.push(joined.id);

    // 2. Someone books a slot, then staff cancels it
    const startsAt = futureWeekdayDate(1, 5, 8);
    const booking = await bookConfirmed(startsAt, 'wl-before@carevia-demo.local');
    const appt = await prisma.appointment.findUniqueOrThrow({
      where: { reference: booking.reference },
    });
    await appointments.changeStatus(appt.id, 'user_medaziz', 'CANCELLED', 'test');

    // 3. The waiter gets notified with a claim token
    await waitFor(async () => {
      const entry = await prisma.waitlistEntry.findUnique({
        where: { id: joined.id },
      });
      return entry?.status === 'NOTIFIED' && !!entry.claimToken;
    });
    const entry = await prisma.waitlistEntry.findUniqueOrThrow({
      where: { id: joined.id },
    });
    expect(entry.status).toBe('NOTIFIED');
    expect(entry.claimToken).toBeTruthy();
    expect(entry.proposedStartsAt?.toISOString()).toBe(startsAt.toISOString());

    // 4. Claiming creates the appointment
    const claimed = await waitlist.claim(entry.claimToken!);
    expect(claimed.status).toBe('CONFIRMED');
    createdAppointments.push(claimed.reference);

    const after = await prisma.waitlistEntry.findUniqueOrThrow({
      where: { id: joined.id },
    });
    expect(after.status).toBe('CLAIMED');

    // 5. Token cannot be reused
    await expect(waitlist.claim(entry.claimToken!)).rejects.toThrow();
  });

  it('only ONE of two simultaneous claims wins', async () => {
    const joined = await waitlist.join({
      patientId: 'user_patient2',
      serviceId: SERVICE,
    });
    createdWaitlist.push(joined.id);

    const startsAt = futureWeekdayDate(2, 6, 8);
    const booking = await bookConfirmed(startsAt, 'wl-race@carevia-demo.local');
    const appt = await prisma.appointment.findUniqueOrThrow({
      where: { reference: booking.reference },
    });
    await appointments.changeStatus(appt.id, 'user_medaziz', 'CANCELLED');

    await waitFor(async () => {
      const e = await prisma.waitlistEntry.findUnique({ where: { id: joined.id } });
      return e?.status === 'NOTIFIED';
    });
    const entry = await prisma.waitlistEntry.findUniqueOrThrow({
      where: { id: joined.id },
    });

    const results = await Promise.allSettled([
      waitlist.claim(entry.claimToken!),
      waitlist.claim(entry.claimToken!),
    ]);
    const ok = results.filter((r) => r.status === 'fulfilled');
    const failed = results.filter((r) => r.status === 'rejected');
    expect(ok).toHaveLength(1);
    expect(failed).toHaveLength(1);
    if (ok[0]!.status === 'fulfilled') {
      createdAppointments.push(ok[0].value.reference);
    }
  });

  it('expires an overdue claim safely', async () => {
    const joined = await waitlist.join({ guestEmail: 'wl-expire@carevia-demo.local', guestFullName: 'Expire Guest' });
    createdWaitlist.push(joined.id);

    const startsAt = futureWeekdayDate(3, 7, 8);
    const booking = await bookConfirmed(startsAt, 'wl-expire-book@carevia-demo.local');
    const appt = await prisma.appointment.findUniqueOrThrow({
      where: { reference: booking.reference },
    });
    await appointments.changeStatus(appt.id, 'user_medaziz', 'CANCELLED');

    await waitFor(async () => {
      const e = await prisma.waitlistEntry.findUnique({ where: { id: joined.id } });
      return e?.status === 'NOTIFIED';
    });
    // Force expiry
    await prisma.waitlistEntry.update({
      where: { id: joined.id },
      data: { claimExpiresAt: new Date(Date.now() - 1000) },
    });

    await expect(
      waitlist.claim(
        (await prisma.waitlistEntry.findUniqueOrThrow({ where: { id: joined.id } }))
          .claimToken!,
      ),
    ).rejects.toThrow(/expired/i);

    const after = await prisma.waitlistEntry.findUniqueOrThrow({
      where: { id: joined.id },
    });
    expect(after.status).toBe('EXPIRED');
  });

  // ------------------------------------------------------------- requests

  it('guest request enters the staff queue, never reserves a slot', async () => {
    const before = await prisma.appointment.count();

    const created = await request(app.getHttpServer())
      .post('/api/booking-requests')
      .send({
        serviceId: 'svc_cardio',
        doctorId: 'doc_medalitrad',
        preferredDates: [futureWeekdayDate(4, 9, 0).toISOString().slice(0, 10)],
        preferredTimes: ['09:00'],
        guestFullName: 'Request Guest',
        guestEmail: 'req-guest@carevia-demo.local',
      })
      .expect(201);
    createdRequests.push(created.body.id);

    const queue = await request(app.getHttpServer())
      .get('/api/booking-requests?status=OPEN')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(queue.body.some((r: { id: string }) => r.id === created.body.id)).toBe(true);

    // Staff offers alternatives
    const offered = await request(app.getHttpServer())
      .patch(`/api/booking-requests/${created.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'OFFERED', staffNote: 'Proposed: Thursday 10:00' })
      .expect(200);
    expect(offered.body.status).toBe('OFFERED');

    // No appointment was created by the request
    const after = await prisma.appointment.count();
    expect(after).toBe(before);

    // Guest lookup by email works
    const lookup = await request(app.getHttpServer())
      .post('/api/booking-requests/lookup')
      .send({ email: 'req-guest@carevia-demo.local' })
      .expect(200);
    expect(lookup.body.requests.length).toBeGreaterThan(0);
  });
});