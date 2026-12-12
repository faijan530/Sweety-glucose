const { z } = require('zod');
const { isValidMonthString } = require('../utils/dateUtils');

const monthlyExportSchema = z.object({
  month: z
    .string({ required_error: 'Month is required' })
    .refine(isValidMonthString, 'Month must be a valid YYYY-MM value'),
});

const exportJobIdParamSchema = z.object({
  jobId: z
    .string()
    .trim()
    .min(1, 'Job ID is required')
    .max(128, 'Invalid job ID')
    .regex(/^[a-zA-Z0-9:_-]+$/, 'Invalid job ID format'),
});

const exportJobPayloadSchema = z.object({
  userId: z.string().uuid('Invalid user ID'),
  month: z.string().refine(isValidMonthString, 'Invalid month'),
});

module.exports = {
  monthlyExportSchema,
  exportJobIdParamSchema,
  exportJobPayloadSchema,
};
