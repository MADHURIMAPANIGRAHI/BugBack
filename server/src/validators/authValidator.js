const { z } = require('zod');

const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
    email: z.string().trim().toLowerCase().email('Please enter a valid email').max(120),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(72, 'Password must be 72 characters or fewer'),
    role: z.enum(['faculty', 'student'], {
      errorMap: () => ({ message: 'Role must be faculty or student' }),
    }),
  })
  .strict();

const loginSchema = z
  .object({
    email: z.string().trim().toLowerCase().email('Please enter a valid email').max(120),
    password: z.string().min(1, 'Password is required').max(72),
  })
  .strict();

module.exports = { registerSchema, loginSchema };
