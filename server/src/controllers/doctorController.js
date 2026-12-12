const doctorService = require('../services/doctorService');

async function requestPatientAccess(req, res, next) {
  try {
    const requestRecord = await doctorService.requestPatientAccess(
      req.user.id,
      req.body.patientEmail
    );

    return res.status(201).json({
      success: true,
      message: 'Patient access request sent',
      data: { request: requestRecord },
    });
  } catch (err) {
    return next(err);
  }
}

async function listPatientRequests(req, res, next) {
  try {
    const requests = await doctorService.listDoctorRequests(
      req.user.id,
      req.query
    );

    return res.status(200).json({
      success: true,
      data: { requests },
    });
  } catch (err) {
    return next(err);
  }
}

async function listApprovedPatients(req, res, next) {
  try {
    const patients = await doctorService.listApprovedPatients(req.user.id);

    return res.status(200).json({
      success: true,
      data: { patients },
    });
  } catch (err) {
    return next(err);
  }
}

async function getPatientReadings(req, res, next) {
  try {
    const result = await doctorService.getPatientReadingsForDoctor(
      req.user.id,
      req.params.patientId,
      req.query
    );

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

async function getPatientDailyReport(req, res, next) {
  try {
    const result = await doctorService.getPatientDailyReportForDoctor(
      req.user.id,
      req.params.patientId,
      req.query.date
    );

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

async function getPatientMonthToDateReport(req, res, next) {
  try {
    const result = await doctorService.getPatientMonthToDateReportForDoctor(
      req.user.id,
      req.params.patientId,
      req.query.date
    );

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

async function getPatientMonthlyReport(req, res, next) {
  try {
    const result = await doctorService.getPatientPreviousMonthReportForDoctor(
      req.user.id,
      req.params.patientId,
      req.query.date
    );

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

async function getPatientMonthlyTrend(req, res, next) {
  try {
    const result = await doctorService.getPatientMonthlyTrendForDoctor(
      req.user.id,
      req.params.patientId,
      req.query.month
    );

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  requestPatientAccess,
  listPatientRequests,
  listApprovedPatients,
  getPatientReadings,
  getPatientDailyReport,
  getPatientMonthToDateReport,
  getPatientMonthlyReport,
  getPatientMonthlyTrend,
};
