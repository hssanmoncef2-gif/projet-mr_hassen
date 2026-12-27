import { describe, it, beforeAll, afterAll, expect } from 'vitest';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, StandardSchemaValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from './../src/app.module.js';

/**
 * RBAC matrix e2e (spec §6: "Enforce authorization on the backend").
 * Verifies that role/permission boundaries hold over HTTP for every
 * seeded role, using the synthetic demo accounts.
 */
describe('RBAC matrix (e2e)', () => {
  let app: INestApplication;

  const tokens: Record<string, string> = {};

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api', { exclude: ['health', 'docs'] });
    app.useGlobalPipes(new StandardSchemaValidationPipe());
    await app.init();

    const patient = await request(app.getHttpServer())
      .post('/api/auth/patient/login')
      .send({ email: 'ines@carevia-demo.local', password: process.env.CAREVIA_PATIENT1 });
    tokens.patient = patient.body.accessToken;

    const admin = await request(app.getHttpServer())
      .post('/api/auth/staff/login')
      .send({ email: 'moncefhssan@carevia-demo.local', password: process.env.CAREVIA_MONCEFHSSAN });
    tokens.admin = admin.body.accessToken;

    const reception = await request(app.getHttpServer())
      .post('/api/auth/staff/login')
      .send({ email: 'medaziz@carevia-demo.local', password: process.env.CAREVIA_MEDAZIZ });
    tokens.reception = reception.body.accessToken;

    const doctor = await request(app.getHttpServer())
      .post('/api/auth/staff/login')
      .send({
        email: 'medalitrad@carevia-demo.local',
        password: process.env.CAREVIA_MEDALITRAD,
      });
    tokens.doctor = doctor.body.accessToken;
  });

  afterAll(async () => {
    await app.close();
  });

  const get = (path: string, token?: string) => {
    const r = request(app.getHttpServer()).get(path);
    if (token) r.set('Authorization', `Bearer ${token}`);
    return r;
  };

  async function expectStatus(
    promise: Promise<{ status: number }>,
    code: number,
  ) {
    const res = await promise;
    expect(res.status).toBe(code);
  }

  it('rejects unauthenticated access to protected routes', async () => {
    await expectStatus(get('/api/appointments/me'), 401);
    await expectStatus(get('/api/appointments'), 401);
    await expectStatus(get('/api/settings'), 401);
  });

  it('patient: own data yes, staff data no', async () => {
    await expectStatus(get('/api/appointments/me', tokens.patient), 200);
    await expectStatus(get('/api/waitlist/mine', tokens.patient), 200);
    await expectStatus(get('/api/appointments', tokens.patient), 403);
    await expectStatus(get('/api/patients', tokens.patient), 403);
    await expectStatus(get('/api/audit-logs', tokens.patient), 403);
    await expectStatus(get('/api/settings', tokens.patient), 403);
    await expectStatus(get('/api/staff', tokens.patient), 403);
  });

  it('patient cannot use the patient-booking staff endpoint', async () => {
    await request(app.getHttpServer())
      .post('/api/appointments/book')
      .set('Authorization', `Bearer ${tokens.patient}`)
      .send({ doctorId: 'doc_medalitrad', serviceId: 'svc_general_consult', startsAt: 'not-a-date' })
      .expect(400); // passes RBAC, fails validation — RBAC alone must not 200 staff data
  });

  it('reception: appointment ops yes, audit/settings no, patient routes no', async () => {
    await expectStatus(get('/api/appointments?status=PENDING', tokens.reception), 200);
    await expectStatus(get('/api/patients', tokens.reception), 200);
    await expectStatus(get('/api/booking-requests', tokens.reception), 200);
    await expectStatus(get('/api/waitlist', tokens.reception), 200);
    await expectStatus(get('/api/appointments/me', tokens.reception), 403);
    await expectStatus(get('/api/audit-logs', tokens.reception), 403);
    await expectStatus(get('/api/settings', tokens.reception), 403);
  });

  it('doctor: own appointments yes, patient records no', async () => {
    await expectStatus(
      get('/api/appointments?doctorId=doc_medalitrad', tokens.doctor),
      200,
    );
    await expectStatus(get('/api/patients', tokens.doctor), 403);
    await expectStatus(get('/api/settings', tokens.doctor), 403);
    await expectStatus(get('/api/staff', tokens.doctor), 403);
  });

  it('admin: full access', async () => {
    await expectStatus(get('/api/appointments?status=PENDING', tokens.admin), 200);
    await expectStatus(get('/api/patients', tokens.admin), 200);
    await expectStatus(get('/api/audit-logs', tokens.admin), 200);
    await expectStatus(get('/api/settings', tokens.admin), 200);
    await expectStatus(get('/api/staff', tokens.admin), 200);
    await expectStatus(get('/api/roles', tokens.admin), 200);
  });
});