const { z } = require('zod');
const { BUG_TYPE_KEYS, DEFAULT_ALLOWED_BUG_TYPES } = require('../constants/bugTypes');

const bugTypeEnum = z.enum(BUG_TYPE_KEYS);

const createAssignmentSchema = z
  .object({
    title: z.string().trim().min(3, 'Title must be at least 3 characters').max(120),
    description: z.string().trim().max(500).optional().default(''),
    allowedBugTypes: z
      .array(bugTypeEnum)
      .min(1, 'Select at least one bug type')
      .max(BUG_TYPE_KEYS.length)
      .transform((arr) => [...new Set(arr)])
      .optional()
      .default(DEFAULT_ALLOWED_BUG_TYPES),
    allowFallback: z.boolean().optional().default(true),
    questionCount: z.number().int().min(1, 'At least 1 question').max(10, 'Maximum 10 questions').optional().default(1),
  })
  .strict();

const updateBugTypesSchema = z
  .object({
    allowedBugTypes: z
      .array(bugTypeEnum)
      .min(1, 'Select at least one bug type')
      .max(BUG_TYPE_KEYS.length)
      .transform((arr) => [...new Set(arr)]),
    allowFallback: z.boolean().optional(),
    questionCount: z.number().int().min(1, 'At least 1 question').max(10, 'Maximum 10 questions').optional(),
  })
  .strict();

const joinAssignmentSchema = z
  .object({
    joinCode: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9]{6,10}$/, 'Please enter a valid join code'),
  })
  .strict();

module.exports = {
  createAssignmentSchema,
  updateBugTypesSchema,
  joinAssignmentSchema,
};
