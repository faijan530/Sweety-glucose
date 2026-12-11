const { z } = require('zod');
const { isValidDateString, getTodayDateString } = require('../utils/dateUtils');

const reportQuerySchema = z.object({
  date: z
    .preprocess(
      (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
      z
        .string()
        .refine(isValidDateString, 'Date must be a valid YYYY-MM-DD calendar date')
        .optional()
    )
    .transform((val) => val || getTodayDateString()),
});

module.exports = {
  reportQuerySchema,
};
