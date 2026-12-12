const express = require('express');
const patientController = require('../controllers/patientController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validateMiddleware');
const {
  listRelationshipQuerySchema,
  relationshipIdParamSchema,
  doctorIdParamSchema,
} = require('../validators/doctorValidator');

const router = express.Router();

router.use(authenticate);
router.use(requireRole('PATIENT'));

router.get(
  '/doctor-requests',
  validate(listRelationshipQuerySchema, 'query'),
  patientController.listDoctorRequests
);
router.patch(
  '/doctor-requests/:id/approve',
  validate(relationshipIdParamSchema, 'params'),
  patientController.approveDoctorRequest
);
router.patch(
  '/doctor-requests/:id/reject',
  validate(relationshipIdParamSchema, 'params'),
  patientController.rejectDoctorRequest
);
router.patch(
  '/doctors/:doctorId/revoke',
  validate(doctorIdParamSchema, 'params'),
  patientController.revokeDoctorAccess
);

module.exports = router;
