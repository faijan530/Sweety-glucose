const prisma = require('../config/prisma');
const AppError = require('../utils/AppError');
const readingService = require('./readingService');
const reportService = require('./reportService');

const SAFE_USER_SELECT = {
  id: true,
  name: true,
  email: true,
};

function formatDoctorRequest(rel) {
  return {
    id: rel.id,
    doctorId: rel.doctorId,
    patientId: rel.patientId,
    status: rel.status,
    createdAt: rel.createdAt,
    updatedAt: rel.updatedAt,
    patient: rel.patient,
  };
}

function formatPatientDoctorRequest(rel) {
  return {
    id: rel.id,
    doctorId: rel.doctorId,
    patientId: rel.patientId,
    status: rel.status,
    createdAt: rel.createdAt,
    updatedAt: rel.updatedAt,
    doctor: rel.doctor,
  };
}

async function requestPatientAccess(doctorId, patientEmail) {
  const targetUser = await prisma.user.findUnique({
    where: { email: patientEmail },
    select: {
      ...SAFE_USER_SELECT,
      role: true,
    },
  });

  if (!targetUser) {
    throw new AppError('No patient account found with that email', 404);
  }

  if (targetUser.id === doctorId) {
    throw new AppError('Doctors cannot request access to their own account', 400);
  }

  if (targetUser.role !== 'PATIENT') {
    throw new AppError('Access requests can only be sent to patient accounts', 400);
  }

  const existing = await prisma.doctorPatient.findUnique({
    where: {
      doctorId_patientId: {
        doctorId,
        patientId: targetUser.id,
      },
    },
    select: { id: true, status: true },
  });

  if (existing) {
    if (existing.status === 'PENDING') {
      throw new AppError('An access request for this patient is already pending', 409);
    }
    if (existing.status === 'APPROVED') {
      throw new AppError('You already have approved access to this patient', 409);
    }
    throw new AppError('A relationship with this patient already exists and was revoked', 409);
  }

  try {
    const created = await prisma.doctorPatient.create({
      data: {
        doctorId,
        patientId: targetUser.id,
        status: 'PENDING',
      },
      include: {
        patient: {
          select: SAFE_USER_SELECT,
        },
      },
    });

    return formatDoctorRequest(created);
  } catch (err) {
    if (err.code === 'P2002') {
      throw new AppError('A relationship with this patient already exists', 409);
    }
    throw err;
  }
}

async function listDoctorRequests(doctorId, filters = {}) {
  const where = { doctorId };
  if (filters.status) {
    where.status = filters.status;
  }

  const requests = await prisma.doctorPatient.findMany({
    where,
    include: {
      patient: {
        select: SAFE_USER_SELECT,
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  return requests.map(formatDoctorRequest);
}

async function listApprovedPatients(doctorId) {
  const relations = await prisma.doctorPatient.findMany({
    where: {
      doctorId,
      status: 'APPROVED',
      patient: {
        role: 'PATIENT',
      },
    },
    include: {
      patient: {
        select: SAFE_USER_SELECT,
      },
    },
    orderBy: {
      patient: {
        name: 'asc',
      },
    },
  });

  return relations.map((rel) => ({
    relationshipId: rel.id,
    status: rel.status,
    approvedAt: rel.updatedAt,
    patient: rel.patient,
  }));
}

async function verifyApprovedDoctorPatient(doctorId, patientId) {
  const relation = await prisma.doctorPatient.findUnique({
    where: {
      doctorId_patientId: {
        doctorId,
        patientId,
      },
    },
    select: {
      status: true,
      patient: {
        select: {
          ...SAFE_USER_SELECT,
          role: true,
        },
      },
    },
  });

  if (!relation || relation.patient.role !== 'PATIENT') {
    throw new AppError('You do not have approved access to this patient', 403);
  }

  if (relation.status === 'PENDING') {
    throw new AppError('Patient access request is still pending approval', 403);
  }

  if (relation.status === 'REVOKED') {
    throw new AppError('Patient access has been revoked', 403);
  }

  return {
    id: relation.patient.id,
    name: relation.patient.name,
    email: relation.patient.email,
  };
}

async function getPatientReadingsForDoctor(doctorId, patientId, filters) {
  const patient = await verifyApprovedDoctorPatient(doctorId, patientId);
  const result = await readingService.listReadings(patientId, filters);
  return {
    patient,
    ...result,
  };
}

async function getPatientDailyReportForDoctor(doctorId, patientId, dateStr) {
  const patient = await verifyApprovedDoctorPatient(doctorId, patientId);
  const report = await reportService.getDailyReport(patientId, dateStr);
  return { patient, report };
}

async function getPatientMonthToDateReportForDoctor(doctorId, patientId, dateStr) {
  const patient = await verifyApprovedDoctorPatient(doctorId, patientId);
  const report = await reportService.getMonthToDateReport(patientId, dateStr);
  return { patient, report };
}

async function getPatientPreviousMonthReportForDoctor(doctorId, patientId, dateStr) {
  const patient = await verifyApprovedDoctorPatient(doctorId, patientId);
  const report = await reportService.getPreviousMonthReport(patientId, dateStr);
  return { patient, report };
}

async function getPatientMonthlyTrendForDoctor(doctorId, patientId, monthStr) {
  const patient = await verifyApprovedDoctorPatient(doctorId, patientId);
  const report = await reportService.getMonthlyTrendReport(patientId, monthStr);
  return { patient, report };
}

async function listPatientDoctorRequests(patientId, filters = {}) {
  const where = { patientId };
  if (filters.status) {
    where.status = filters.status;
  }

  const requests = await prisma.doctorPatient.findMany({
    where,
    include: {
      doctor: {
        select: SAFE_USER_SELECT,
      },
    },
    orderBy: { updatedAt: 'desc' },
  });

  return requests.map(formatPatientDoctorRequest);
}

async function respondToDoctorRequest(patientId, requestId, decision) {
  const relation = await prisma.doctorPatient.findUnique({
    where: { id: requestId },
    include: {
      doctor: {
        select: SAFE_USER_SELECT,
      },
    },
  });

  if (!relation) {
    throw new AppError('Doctor request not found', 404);
  }

  if (relation.patientId !== patientId) {
    throw new AppError('You do not have permission to respond to this request', 403);
  }

  if (relation.status !== 'PENDING') {
    throw new AppError('This doctor request has already been processed', 409);
  }

  const nextStatus = decision === 'APPROVE' ? 'APPROVED' : 'REVOKED';

  const updated = await prisma.doctorPatient.update({
    where: { id: requestId },
    data: { status: nextStatus },
    include: {
      doctor: {
        select: SAFE_USER_SELECT,
      },
    },
  });

  return formatPatientDoctorRequest(updated);
}

async function revokeDoctorAccess(patientId, doctorId) {
  const relation = await prisma.doctorPatient.findUnique({
    where: {
      doctorId_patientId: {
        doctorId,
        patientId,
      },
    },
  });

  if (!relation) {
    throw new AppError('Doctor relationship not found', 404);
  }

  if (relation.status === 'REVOKED') {
    throw new AppError('Doctor access is already revoked', 409);
  }

  const updated = await prisma.doctorPatient.update({
    where: { id: relation.id },
    data: { status: 'REVOKED' },
    include: {
      doctor: {
        select: SAFE_USER_SELECT,
      },
    },
  });

  return formatPatientDoctorRequest(updated);
}

module.exports = {
  requestPatientAccess,
  listDoctorRequests,
  listApprovedPatients,
  verifyApprovedDoctorPatient,
  getPatientReadingsForDoctor,
  getPatientDailyReportForDoctor,
  getPatientMonthToDateReportForDoctor,
  getPatientPreviousMonthReportForDoctor,
  getPatientMonthlyTrendForDoctor,
  listPatientDoctorRequests,
  respondToDoctorRequest,
  revokeDoctorAccess,
};
