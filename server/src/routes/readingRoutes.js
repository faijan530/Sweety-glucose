const express = require('express');
const readingController = require('../controllers/readingController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validateMiddleware');
const {
  createReadingSchema,
  updateReadingSchema,
  listReadingsQuerySchema,
  readingIdParamSchema,
} = require('../validators/readingValidator');

const router = express.Router();

router.use(authenticate);
router.use(requireRole('PATIENT'));

router.post('/', validate(createReadingSchema), readingController.createReading);
router.get(
  '/',
  validate(listReadingsQuerySchema, 'query'),
  readingController.listReadings
);
router.get(
  '/:id',
  validate(readingIdParamSchema, 'params'),
  readingController.getReadingById
);
router.put(
  '/:id',
  validate(readingIdParamSchema, 'params'),
  validate(updateReadingSchema),
  readingController.updateReading
);
router.delete(
  '/:id',
  validate(readingIdParamSchema, 'params'),
  readingController.deleteReading
);

module.exports = router;
