const { z } = require('zod');

const registerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Name must be at least 2 characters')
      .max(80)
      .regex(/^[a-zA-Z\s.'-]+$/, 'Name can only contain English letters, spaces, hyphens, apostrophes, and periods'),
    email: z.string().trim().toLowerCase().email('Please enter a valid email').max(120),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(72, 'Password must be 72 characters or fewer')
      .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
      .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
      .regex(/[0-9]/, 'Password must contain at least one number')
      .regex(/[^A-Za-z0-9]/, 'Password must contain at least one special character')
      .refine((val) => !/\s/.test(val), 'Password cannot contain spaces'),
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

const googleAuthSchema = z
  .object({
    credential: z.string().trim().min(20, 'Google ID token is required'),
  })
  .strict();

const resendVerificationSchema = z
  .object({
    email: z.string().trim().toLowerCase().email('Please enter a valid email').max(120),
  })
  .strict();

module.exports = {
  registerSchema,
  loginSchema,
  googleAuthSchema,
  resendVerificationSchema,
};
