import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, StandardSchemaValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from './../src/app.module.js';
import { PrismaService } from './../src/prisma/prisma.service.js';
import { AppointmentsService } from './../src/appointments/appointments.service.js';
import { addMinutes, dateKey } from './../src/appointments/time.utils.js';

/**
 * Booking engine integration tests (Phase 3, tasks 3.2–3.4).
 * Runs against the local PostgreSQL dev database; cleans up after itself.
 */
describe('Booking engine (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let appointments: AppointmentsService;
  const createdRefs: string[] = [];

  const DOCTOR_ID = 'doc_medalitrad';
  const AUTO_SERVICE = 'svc_general_consult'; // autoConfirm: true
  const APPROVAL_SERVICE = 'svc_dental_checkup'; // autoConfirm: false (but different doctor...)

  /** Next occurrence of a weekday (0=Sun..6=Sat) at least `minDays` ahead. */
  function futureWeekday(weekday: number, minDays: number, hour: number): Date {
    const d = new Date();
    d.setUTCHours(hour, 0, 0, 0);
    const delta = (weekday - d.getUTCDay() + 7) % 7 || 7;
    d.setUTCDate(d.getUTCDate() + delta);
    if (d.getTime() < Date.now() + minDays * 86_400_000) {
      d.setUTCDate(d.getUTCDate() + 7);
    }
    return d;
  }

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    // Mirror main.ts wiring so HTTP-level tests hit real routes/pipes.
    app.setGlobalPrefix('api', { exclude: ['health', 'docs'] });
    app.useGlobalPipes(new StandardSchemaValidationPipe());
    await app.init();
    prisma = moduleFixture.get(PrismaService);
    appointments = moduleFixture.get(AppointmentsService);
  });

  afterAll(async () => {
    // Clean up everything created by these tests (audit rows are kept by design).
    if (createdRefs.length > 0) {
      const appts = await prisma.appointment.findMany({
        where: { reference: { in: createdRefs } },
        select: { id: true },
      });
      const ids = appts.map((a) => a.id);
      await prisma.notification.deleteMany({
        where: { appointmentId: { in: ids } },
      });
      await prisma.auditLog.deleteMany({
        where: { appointmentId: { in: ids } },
      });
      await prisma.appointment.deleteMany({ where: { id: { in: ids } } });
    }
    await app.close();
  });

  async function book(input: Parameters<AppointmentsService['createBooking']>[0]) {
    const result = await appointments.createBooking(input);
    createdRefs.push(result.reference);
    return result;
  }

  // ------------------------------------------------------------- happy paths

  it('books an auto-confirm service as a guest (CONFIRMED)', async () => {
    const startsAt = futureWeekday(1, 3, 15); // Monday, 15:00
    const result = await book({
      doctorId: DOCTOR_ID,
      serviceId: AUTO_SERVICE,
      startsAt,
      guest: {
        fullName: 'Race Test Guest',
        email: 'race-test@carevia-demo.local',
        phone: '+216 55 000 001',
      },
    });

    expect(result.status).toBe('CONFIRMED');
    expect(result.reference).toMatch(/^[A-Za-z0-9_-]{16}$/);
    expect(result.endsAt.getTime() - result.startsAt.getTime()).toBe(30 * 60_000);

    // Lookup by reference + email works; wrong email does not.
    const found = await appointments.lookupByReference(
      result.reference,
      'race-test@carevia-demo.local',
    );
    expect(found.found).toBe(true);
    const wrong = await appointments.lookupByReference(
      result.reference,
      'someone.else@carevia-demo.local',
    );
    expect(wrong.found).toBe(false);
  });

  it('books an approval-required service as PENDING', async () => {
    // dental checkup belongs to dentistry (doc_medalitrad)
    const startsAt = futureWeekday(2, 4, 15);
    const result = await book({
      doctorId: 'doc_medalitrad',
      serviceId: 'svc_dental_checkup',
      startsAt,
      patientId: 'user_patient1',
    });
    expect(result.status).toBe('PENDING');
  });

  it('rejects overlapping bookings (same slot twice)', async () => {
    const startsAt = futureWeekday(3, 5, 9);
    await book({
      doctorId: DOCTOR_ID,
      serviceId: AUTO_SERVICE,
      startsAt,
      guest: {
        fullName: 'Overlap One',
        email: 'overlap1@carevia-demo.local',
        phone: '+216 55 000 002',
      },
    });

    await expect(
      book({
        doctorId: DOCTOR_ID,
        serviceId: AUTO_SERVICE,
        startsAt,
        guest: {
          fullName: 'Overlap Two',
          email: 'overlap2@carevia-demo.local',
          phone: '+216 55 000 003',
        },
      }),
    ).rejects.toThrow(/taken|available/i);
  });

  it('enforces the cooldown between appointments (10 min default)', async () => {
    const first = futureWeekday(4, 6, 9);
    await book({
      doctorId: DOCTOR_ID,
      serviceId: AUTO_SERVICE,
      startsAt: first,
      guest: {
        fullName: 'Cooldown One',
        email: 'cooldown1@carevia-demo.local',
        phone: '+216 55 000 004',
      },
    });

    // 09:30 start = 0 min gap after the 09:00-09:30 appointment => cooldown violation
    await expect(
      book({
        doctorId: DOCTOR_ID,
        serviceId: AUTO_SERVICE,
        startsAt: addMinutes(first, 30),
        guest: {
          fullName: 'Cooldown Two',
          email: 'cooldown2@carevia-demo.local',
          phone: '+216 55 000 005',
        },
      }),
    ).rejects.toThrow(/cooldown/i);

    // 10:00 start = 30 min gap => allowed, and on the 30-min slot grid
    const ok = await book({
      doctorId: DOCTOR_ID,
      serviceId: AUTO_SERVICE,
      startsAt: addMinutes(first, 60),
      guest: {
        fullName: 'Cooldown Three',
        email: 'cooldown3@carevia-demo.local',
        phone: '+216 55 000 006',
      },
    });
    expect(ok.status).toBe('CONFIRMED');
  });

  it('allows the same time for a different doctor', async () => {
    const startsAt = futureWeekday(1, 3, 16);
    const result = await book({
      doctorId: 'doc_parallel', // also works Mondays
      serviceId: AUTO_SERVICE,
      startsAt,
      guest: {
        fullName: 'Parallel Doctor',
        email: 'parallel@carevia-demo.local',
        phone: '+216 55 000 007',
      },
    });
    expect(result.status).toBe('CONFIRMED');
  });

  // ---------------------------------------------------------- concurrency

  it('allows exactly ONE of N simultaneous bookings for the same slot', async () => {
    const startsAt = futureWeekday(2, 8, 14);
    const attempts = Array.from({ length: 6 }, (_, i) =>
      appointments
        .createBooking({
          doctorId: DOCTOR_ID,
          serviceId: AUTO_SERVICE,
          startsAt,
          guest: {
            fullName: `Racer ${i}`,
            email: `racer${i}@carevia-demo.local`,
            phone: '+216 55 000 010',
          },
        })
        .then((r) => ({ ok: true as const, reference: r.reference }))
        .catch((e: unknown) => ({ ok: false as const, error: String(e) })),
    );

    const results = await Promise.all(attempts);
    const winners = results.filter((r) => r.ok);
    const losers = results.filter((r) => !r.ok);

    expect(winners).toHaveLength(1);
    expect(losers).toHaveLength(5);
    createdRefs.push(winners[0]!.reference);

    // The DB holds exactly one active appointment for that slot.
    const count = await prisma.appointment.count({
      where: {
        doctorId: DOCTOR_ID,
        startsAt,
        status: { in: ['PENDING', 'CONFIRMED', 'COMPLETED', 'NO_SHOW'] },
      },
    });
    expect(count).toBe(1);
  });

  // ----------------------------------------------------------- transitions

  it('approves a PENDING appointment and notifies', async () => {
    const startsAt = futureWeekday(3, 9, 10);
    const created = await book({
      doctorId: 'doc_medalitrad',
      serviceId: 'svc_dental_checkup',
      startsAt,
      patientId: 'user_patient2',
    });
    expect(created.status).toBe('PENDING');

    const appt = await prisma.appointment.findUniqueOrThrow({
      where: { reference: created.reference },
    });
    const updated = await appointments.changeStatus(
      appt.id,
      'user_medaziz',
      'CONFIRMED',
    );
    expect(updated.status).toBe('CONFIRMED');

    const notification = await prisma.notification.findFirst({
      where: { appointmentId: appt.id, type: 'appointment.confirmed' },
    });
    expect(notification).not.toBeNull();

    // Terminal states reject further transitions.
    await expect(
      appointments.changeStatus(appt.id, 'user_medaziz', 'REJECTED'),
    ).rejects.toThrow(/Cannot move/i);
  });

  it('patient cancellation respects the deadline rule', async () => {
    // Appointment far in the future => cancellable
    const far = futureWeekday(4, 12, 11);
    const created = await book({
      doctorId: DOCTOR_ID,
      serviceId: AUTO_SERVICE,
      startsAt: far,
      patientId: 'user_patient1',
    });
    const appt = await prisma.appointment.findUniqueOrThrow({
      where: { reference: created.reference },
    });
    const cancelled = await appointments.cancelByPatient(
      appt.id,
      'user_patient1',
      'test cancel',
    );
    expect(cancelled.status).toBe('CANCELLED');

    // Another patient cannot cancel it
    await expect(
      appointments.cancelByPatient(appt.id, 'user_patient2'),
    ).rejects.toThrow(/not your appointment/i);
  });

  it('rejects booking in the past', async () => {
    await expect(
      book({
        doctorId: DOCTOR_ID,
        serviceId: AUTO_SERVICE,
        startsAt: addMinutes(new Date(), -60),
        guest: {
          fullName: 'Past Guest',
          email: 'past@carevia-demo.local',
          phone: '+216 55 000 008',
        },
      }),
    ).rejects.toThrow(/future/i);
  });

  // ------------------------------------------------------------ HTTP layer

  it('POST /api/appointments books as a guest over HTTP', async () => {
    const startsAt = futureWeekday(5, 10, 14);
    const res = await request(app.getHttpServer())
      .post('/api/appointments')
      .send({
        doctorId: DOCTOR_ID,
        serviceId: AUTO_SERVICE,
        startsAt: startsAt.toISOString(),
        guestFullName: 'HTTP Guest',
        guestEmail: 'http-guest@carevia-demo.local',
        guestPhone: '+216 55 000 009',
      })
      .expect(201);
    createdRefs.push(res.body.reference);
    expect(res.body.status).toBe('CONFIRMED');
    expect(res.body.message).toBe('confirmed');
  });

  it('GET /api/availability returns slots publicly', async () => {
    const date = dateKey(futureWeekday(1, 3, 8));
    const res = await request(app.getHttpServer())
      .get('/api/availability')
      .query({ doctorId: DOCTOR_ID, serviceId: AUTO_SERVICE, date })
      .expect(200);
    expect(res.body.status).toBe('open');
    expect(res.body.slots.length).toBeGreaterThan(0);
  });
});