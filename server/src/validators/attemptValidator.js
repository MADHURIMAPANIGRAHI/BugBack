const { z } = require('zod');
const { BUG_TYPE_KEYS } = require('../constants/bugTypes');

const submitAttemptSchema = z
  .object({
    skip: z.boolean().optional().default(false),
    chosenLine: z.number().int().positive('Line number must be a positive integer').optional(),
    chosenType: z.enum(BUG_TYPE_KEYS).optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (!data.skip) {
      if (data.chosenLine === undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['chosenLine'],
          message: 'Please select a line number or skip the challenge',
        });
      }
      if (data.chosenType === undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['chosenType'],
          message: 'Please select a bug type or skip the challenge',
        });
      }
    }
  });

const reportAttemptSchema = z
  .object({
    reason: z
      .string()
      .trim()
      .min(5, 'Please explain why this bug feels unfair (min 5 characters)')
      .max(500, 'Reason must be 500 characters or fewer'),
  })
  .strict();

module.exports = { submitAttemptSchema, reportAttemptSchema };
