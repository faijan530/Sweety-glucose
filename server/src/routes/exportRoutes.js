const express = require('express');
const exportController = require('../controllers/exportController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validateMiddleware');
const {
  monthlyExportSchema,
  exportJobIdParamSchema,
} = require('../validators/exportValidator');

const router = express.Router();

router.use(authenticate);
router.use(requireRole('PATIENT'));

router.post(
  '/monthly',
  validate(monthlyExportSchema),
  exportController.requestMonthlyExport
);
router.get(
  '/:jobId/status',
  validate(exportJobIdParamSchema, 'params'),
  exportController.getExportStatus
);
router.get(
  '/:jobId/download',
  validate(exportJobIdParamSchema, 'params'),
  exportController.downloadExport
);

module.exports = router;
