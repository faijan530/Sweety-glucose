const express = require('express');
const reportController = require('../controllers/reportController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validateMiddleware');
const {
  reportQuerySchema,
  monthlyTrendQuerySchema,
} = require('../validators/reportValidator');

const router = express.Router();

router.use(authenticate);
router.use(requireRole('PATIENT'));

router.get(
  '/daily',
  validate(reportQuerySchema, 'query'),
  reportController.getDailyReport
);
router.get(
  '/month-to-date',
  validate(reportQuerySchema, 'query'),
  reportController.getMonthToDateReport
);
router.get(
  '/monthly',
  validate(reportQuerySchema, 'query'),
  reportController.getPreviousMonthReport
);
router.get(
  '/monthly-trend',
  validate(monthlyTrendQuerySchema, 'query'),
  reportController.getMonthlyTrendReport
);

module.exports = router;
