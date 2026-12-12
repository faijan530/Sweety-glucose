const doctorService = require('../services/doctorService');

async function listDoctorRequests(req, res, next) {
  try {
    const requests = await doctorService.listPatientDoctorRequests(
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

async function approveDoctorRequest(req, res, next) {
  try {
    const requestRecord = await doctorService.respondToDoctorRequest(
      req.user.id,
      req.params.id,
      'APPROVE'
    );

    return res.status(200).json({
      success: true,
      message: 'Doctor access approved',
      data: { request: requestRecord },
    });
  } catch (err) {
    return next(err);
  }
}

async function rejectDoctorRequest(req, res, next) {
  try {
    const requestRecord = await doctorService.respondToDoctorRequest(
      req.user.id,
      req.params.id,
      'REJECT'
    );

    return res.status(200).json({
      success: true,
      message: 'Doctor access request rejected',
      data: { request: requestRecord },
    });
  } catch (err) {
    return next(err);
  }
}

async function revokeDoctorAccess(req, res, next) {
  try {
    const requestRecord = await doctorService.revokeDoctorAccess(
      req.user.id,
      req.params.doctorId
    );

    return res.status(200).json({
      success: true,
      message: 'Doctor access revoked',
      data: { request: requestRecord },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listDoctorRequests,
  approveDoctorRequest,
  rejectDoctorRequest,
  revokeDoctorAccess,
};
