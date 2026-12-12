const express = require('express');
const doctorController = require('../controllers/doctorController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validateMiddleware');
const { listReadingsQuerySchema } = require('../validators/readingValidator');
const {
  reportQuerySchema,
  monthlyTrendQuerySchema,
} = require('../validators/reportValidator');
const {
  requestPatientAccessSchema,
  listRelationshipQuerySchema,
  patientIdParamSchema,
} = require('../validators/doctorValidator');

const router = express.Router();

router.use(authenticate);
router.use(requireRole('DOCTOR'));

router.post(
  '/patient-requests',
  validate(requestPatientAccessSchema),
  doctorController.requestPatientAccess
);
router.get(
  '/patient-requests',
  validate(listRelationshipQuerySchema, 'query'),
  doctorController.listPatientRequests
);
router.get('/patients', doctorController.listApprovedPatients);
router.get(
  '/patients/:patientId/readings',
  validate(patientIdParamSchema, 'params'),
  validate(listReadingsQuerySchema, 'query'),
  doctorController.getPatientReadings
);
router.get(
  '/patients/:patientId/reports/daily',
  validate(patientIdParamSchema, 'params'),
  validate(reportQuerySchema, 'query'),
  doctorController.getPatientDailyReport
);
router.get(
  '/patients/:patientId/reports/month-to-date',
  validate(patientIdParamSchema, 'params'),
  validate(reportQuerySchema, 'query'),
  doctorController.getPatientMonthToDateReport
);
router.get(
  '/patients/:patientId/reports/monthly',
  validate(patientIdParamSchema, 'params'),
  validate(reportQuerySchema, 'query'),
  doctorController.getPatientMonthlyReport
);
router.get(
  '/patients/:patientId/reports/monthly-trend',
  validate(patientIdParamSchema, 'params'),
  validate(monthlyTrendQuerySchema, 'query'),
  doctorController.getPatientMonthlyTrend
);

module.exports = router;
