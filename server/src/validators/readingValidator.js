const { z } = require('zod');
const { isValidDateString, isFutureDate } = require('../utils/dateUtils');

const TIME_SLOTS = [
  'MORNING_FASTING',
  'AFTER_BREAKFAST',
  'AFTER_LUNCH',
  'AFTER_DINNER',
];

const dateField = z
  .string({ required_error: 'Date is required' })
  .refine(isValidDateString, 'Date must be a valid YYYY-MM-DD calendar date')
  .refine((value) => !isFutureDate(value), 'Future dates are not allowed');

const optionalFilterDate = z
  .string()
  .refine(isValidDateString, 'Date must be a valid YYYY-MM-DD calendar date')
  .optional();

const timeSlotField = z.enum(TIME_SLOTS, {
  errorMap: () => ({
    message: `Time slot must be one of: ${TIME_SLOTS.join(', ')}`,
  }),
});

const valueField = z
  .number({
    required_error: 'Glucose value is required',
    invalid_type_error: 'Glucose value must be an integer',
  })
  .int('Glucose value must be an integer')
  .min(40, 'Glucose value must be at least 40 mg/dL')
  .max(600, 'Glucose value must be at most 600 mg/dL');

const createReadingSchema = z.object({
  date: dateField,
  timeSlot: timeSlotField,
  value: valueField,
});

const updateReadingSchema = z
  .object({
    date: dateField.optional(),
    timeSlot: timeSlotField.optional(),
    value: valueField.optional(),
  })
  .refine(
    (data) =>
      data.date !== undefined ||
      data.timeSlot !== undefined ||
      data.value !== undefined,
    { message: 'Provide at least one field to update (date, timeSlot, or value)' }
  );

const listReadingsQuerySchema = z
  .object({
    date: optionalFilterDate,
    from: optionalFilterDate,
    to: optionalFilterDate,
    timeSlot: timeSlotField.optional(),
  })
  .refine((data) => !(data.from && data.to && data.from > data.to), {
    message: '"from" date must not be after "to" date',
  });

const readingIdParamSchema = z.object({
  id: z.string().uuid('Invalid reading ID'),
});

module.exports = {
  TIME_SLOTS,
  createReadingSchema,
  updateReadingSchema,
  listReadingsQuerySchema,
  readingIdParamSchema,
};
