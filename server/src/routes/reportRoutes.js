const express = require('express');
const reportController = require('../controllers/reportController');
const { authenticate } = require('../middleware/authMiddleware');
const { validate } = require('../middleware/validateMiddleware');
const { reportQuerySchema } = require('../validators/reportValidator');

const router = express.Router();

router.use(authenticate);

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

module.exports = router;
