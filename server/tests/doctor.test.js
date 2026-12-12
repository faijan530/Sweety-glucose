const request = require('supertest');
const app = require('../src/app');
const prisma = require('../src/config/prisma');
const { promoteUserToDoctor } = require('../src/scripts/promoteToDoctor');
const {
  cleanupByEmailPrefix,
  registerTestUser,
  disconnectDb,
} = require('./helpers/testDb');

const TEST_PREFIX = 'jest_doctor_';

describe('Doctor Role & RBAC Authorization', () => {
  let patientA;
  let patientB;
  let doctorUser;
  let secondDoctor;

  beforeAll(async () => {
    await cleanupByEmailPrefix(TEST_PREFIX);
    const ts = Date.now();

    patientA = await registerTestUser(`${TEST_PREFIX}patient_a_${ts}@example.com`, {
      name: 'Patient Alpha',
    });
    patientB = await registerTestUser(`${TEST_PREFIX}patient_b_${ts}@example.com`, {
      name: 'Patient Beta',
    });

    const docAccount = await registerTestUser(`${TEST_PREFIX}doc1_${ts}@example.com`, {
      name: 'Doctor One',
    });
    await promoteUserToDoctor(docAccount.user.id);
    const docLogin = await request(app).post('/api/auth/login').send({
      email: docAccount.user.email,
      password: 'Password123',
    });
    doctorUser = docLogin.body.data;

    const doc2Account = await registerTestUser(`${TEST_PREFIX}doc2_${ts}@example.com`, {
      name: 'Doctor Two',
    });
    await promoteUserToDoctor(doc2Account.user.id);
    const doc2Login = await request(app).post('/api/auth/login').send({
      email: doc2Account.user.email,
      password: 'Password123',
    });
    secondDoctor = doc2Login.body.data;
  });

  afterAll(async () => {
    await cleanupByEmailPrefix(TEST_PREFIX);
    await disconnectDb();
  });

  test('new and public registrations default to PATIENT and cannot supply DOCTOR role', async () => {
    const email = `${TEST_PREFIX}attempt_doc_${Date.now()}@example.com`;

    const res = await request(app).post('/api/auth/register').send({
      name: 'Sneaky User',
      email,
      password: 'Password123',
      role: 'DOCTOR',
    });

    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('PATIENT');

    const dbUser = await prisma.user.findUnique({ where: { email } });
    expect(dbUser.role).toBe('PATIENT');
  });

  test('patient cannot access doctor endpoints and doctor cannot access patient-only endpoints', async () => {
    const patientHitsDoctor = await request(app)
      .get('/api/doctor/patients')
      .set('Authorization', `Bearer ${patientA.token}`);
    expect(patientHitsDoctor.status).toBe(403);

    const doctorHitsReadings = await request(app)
      .get('/api/readings')
      .set('Authorization', `Bearer ${doctorUser.token}`);
    expect(doctorHitsReadings.status).toBe(403);

    const doctorCreatesReading = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${doctorUser.token}`)
      .send({ date: '2026-12-01', timeSlot: 'MORNING_FASTING', value: 110 });
    expect(doctorCreatesReading.status).toBe(403);

    const doctorHitsReports = await request(app)
      .get('/api/reports/daily?date=2026-12-01')
      .set('Authorization', `Bearer ${doctorUser.token}`);
    expect(doctorHitsReports.status).toBe(403);

    const doctorHitsExports = await request(app)
      .post('/api/exports/monthly')
      .set('Authorization', `Bearer ${doctorUser.token}`)
      .send({ month: '2026-12' });
    expect(doctorHitsExports.status).toBe(403);

    const doctorHitsPatientReq = await request(app)
      .get('/api/patient/doctor-requests')
      .set('Authorization', `Bearer ${doctorUser.token}`);
    expect(doctorHitsPatientReq.status).toBe(403);
  });

  test('prevents doctor self-assignment at database and API levels', async () => {
    const selfApi = await request(app)
      .post('/api/doctor/patient-requests')
      .set('Authorization', `Bearer ${doctorUser.token}`)
      .send({ patientEmail: doctorUser.user.email });
    expect(selfApi.status).toBe(400);

    await expect(
      prisma.doctorPatient.create({
        data: {
          doctorId: doctorUser.user.id,
          patientId: doctorUser.user.id,
        },
      })
    ).rejects.toThrow();
  });

  test('patient manages personal readings while blocking unrelated/unapproved doctor access', async () => {
    const created = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${patientA.token}`)
      .send({ date: '2026-12-10', timeSlot: 'MORNING_FASTING', value: 105 });
    expect(created.status).toBe(201);

    const secondCreated = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${patientA.token}`)
      .send({ date: '2026-12-10', timeSlot: 'AFTER_LUNCH', value: 145 });
    expect(secondCreated.status).toBe(201);

    const unrelatedReadings = await request(app)
      .get(`/api/doctor/patients/${patientA.user.id}/readings`)
      .set('Authorization', `Bearer ${doctorUser.token}`);
    expect(unrelatedReadings.status).toBe(403);

    const unrelatedReport = await request(app)
      .get(`/api/doctor/patients/${patientA.user.id}/reports/daily?date=2026-12-10`)
      .set('Authorization', `Bearer ${doctorUser.token}`);
    expect(unrelatedReport.status).toBe(403);
  });

  test('doctor requests access, prevents duplicates, stays blocked while pending, and accesses readings & reports after approval', async () => {
    const createReq = await request(app)
      .post('/api/doctor/patient-requests')
      .set('Authorization', `Bearer ${doctorUser.token}`)
      .send({ patientEmail: patientA.user.email });

    expect(createReq.status).toBe(201);
    expect(createReq.body.data.request.status).toBe('PENDING');
    const requestId = createReq.body.data.request.id;

    // Duplicate prevention
    const dupReq = await request(app)
      .post('/api/doctor/patient-requests')
      .set('Authorization', `Bearer ${doctorUser.token}`)
      .send({ patientEmail: patientA.user.email });
    expect(dupReq.status).toBe(409);

    // Doctor cannot access patient while request is still PENDING
    const pendingAccess = await request(app)
      .get(`/api/doctor/patients/${patientA.user.id}/readings`)
      .set('Authorization', `Bearer ${doctorUser.token}`);
    expect(pendingAccess.status).toBe(403);

    // Another patient cannot approve Patient A's request
    const wrongPatientApprove = await request(app)
      .patch(`/api/patient/doctor-requests/${requestId}/approve`)
      .set('Authorization', `Bearer ${patientB.token}`);
    expect(wrongPatientApprove.status).toBe(403);

    // Patient A views incoming request and approves it
    const incomingRes = await request(app)
      .get('/api/patient/doctor-requests?status=PENDING')
      .set('Authorization', `Bearer ${patientA.token}`);
    expect(incomingRes.status).toBe(200);
    expect(incomingRes.body.data.requests.some((r) => r.id === requestId)).toBe(true);

    const approveRes = await request(app)
      .patch(`/api/patient/doctor-requests/${requestId}/approve`)
      .set('Authorization', `Bearer ${patientA.token}`);
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.request.status).toBe('APPROVED');

    // Doctor now sees Patient A in approved list, readings, and reports
    const approvedPatients = await request(app)
      .get('/api/doctor/patients')
      .set('Authorization', `Bearer ${doctorUser.token}`);
    expect(approvedPatients.status).toBe(200);
    expect(
      approvedPatients.body.data.patients.some((p) => p.patient.id === patientA.user.id)
    ).toBe(true);

    const patientReadings = await request(app)
      .get(`/api/doctor/patients/${patientA.user.id}/readings`)
      .set('Authorization', `Bearer ${doctorUser.token}`);
    expect(patientReadings.status).toBe(200);
    expect(patientReadings.body.data.readings).toHaveLength(2);

    const dailyReport = await request(app)
      .get(`/api/doctor/patients/${patientA.user.id}/reports/daily?date=2026-12-10`)
      .set('Authorization', `Bearer ${doctorUser.token}`);
    expect(dailyReport.status).toBe(200);
    expect(dailyReport.body.data.report).toMatchObject({
      totalReadings: 2,
      highest: 145,
      lowest: 105,
      average: 125,
    });

    const monthlyReport = await request(app)
      .get(`/api/doctor/patients/${patientA.user.id}/reports/monthly?date=2026-12-10`)
      .set('Authorization', `Bearer ${doctorUser.token}`);
    expect(monthlyReport.status).toBe(200);

    // Doctor cannot access unrelated Patient B
    const unrelatedRes = await request(app)
      .get(`/api/doctor/patients/${patientB.user.id}/readings`)
      .set('Authorization', `Bearer ${doctorUser.token}`);
    expect(unrelatedRes.status).toBe(403);

    // Doctor cannot modify patient reading even when approved
    const readingId = patientReadings.body.data.readings[0].id;
    const doctorUpdateReading = await request(app)
      .put(`/api/readings/${readingId}`)
      .set('Authorization', `Bearer ${doctorUser.token}`)
      .send({ value: 200 });
    expect(doctorUpdateReading.status).toBe(403);

    // Patient revokes access -> doctor is immediately blocked
    const revokeRes = await request(app)
      .patch(`/api/patient/doctors/${doctorUser.user.id}/revoke`)
      .set('Authorization', `Bearer ${patientA.token}`);
    expect(revokeRes.status).toBe(200);
    expect(revokeRes.body.data.request.status).toBe('REVOKED');

    const afterRevokeReadings = await request(app)
      .get(`/api/doctor/patients/${patientA.user.id}/readings`)
      .set('Authorization', `Bearer ${doctorUser.token}`);
    expect(afterRevokeReadings.status).toBe(403);

    const afterRevokeReports = await request(app)
      .get(`/api/doctor/patients/${patientA.user.id}/reports/daily?date=2026-12-10`)
      .set('Authorization', `Bearer ${doctorUser.token}`);
    expect(afterRevokeReports.status).toBe(403);
  });

  test('patient rejection blocks doctor access', async () => {
    const reqRes = await request(app)
      .post('/api/doctor/patient-requests')
      .set('Authorization', `Bearer ${secondDoctor.token}`)
      .send({ patientEmail: patientB.user.email });
    expect(reqRes.status).toBe(201);
    const requestId = reqRes.body.data.request.id;

    const rejectRes = await request(app)
      .patch(`/api/patient/doctor-requests/${requestId}/reject`)
      .set('Authorization', `Bearer ${patientB.token}`);
    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.data.request.status).toBe('REVOKED');

    const accessAfterReject = await request(app)
      .get(`/api/doctor/patients/${patientB.user.id}/readings`)
      .set('Authorization', `Bearer ${secondDoctor.token}`);
    expect(accessAfterReject.status).toBe(403);
  });
});
