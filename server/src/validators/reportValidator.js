const { z } = require('zod');
const {
  isValidDateString,
  isValidMonthString,
  getTodayDateString,
  getCurrentMonthString,
} = require('../utils/dateUtils');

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

const monthlyTrendQuerySchema = z.object({
  month: z
    .preprocess(
      (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
      z
        .string()
        .refine(isValidMonthString, 'Month must be a valid YYYY-MM value')
        .optional()
    )
    .transform((val) => val || getCurrentMonthString()),
});

module.exports = {
  reportQuerySchema,
  monthlyTrendQuerySchema,
};
