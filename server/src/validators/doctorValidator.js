const { z } = require('zod');

const RELATIONSHIP_STATUSES = ['PENDING', 'APPROVED', 'REVOKED'];

const requestPatientAccessSchema = z.object({
  patientEmail: z
    .string({ required_error: 'Patient email is required' })
    .trim()
    .toLowerCase()
    .email('Please provide a valid patient email address'),
});

const listRelationshipQuerySchema = z.object({
  status: z
    .enum(RELATIONSHIP_STATUSES, {
      errorMap: () => ({
        message: `Status must be one of: ${RELATIONSHIP_STATUSES.join(', ')}`,
      }),
    })
    .optional(),
});

const relationshipIdParamSchema = z.object({
  id: z.string().uuid('Invalid relationship request ID'),
});

const patientIdParamSchema = z.object({
  patientId: z.string().uuid('Invalid patient ID'),
});

const doctorIdParamSchema = z.object({
  doctorId: z.string().uuid('Invalid doctor ID'),
});

module.exports = {
  RELATIONSHIP_STATUSES,
  requestPatientAccessSchema,
  listRelationshipQuerySchema,
  relationshipIdParamSchema,
  patientIdParamSchema,
  doctorIdParamSchema,
};
