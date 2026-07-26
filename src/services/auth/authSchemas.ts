import { z } from 'zod';

export const emailSchema = z.string().trim().toLowerCase()
  .min(1, 'Email address is required.')
  .email('Enter a valid email address, such as name@example.com.')
  .max(254, 'Email address is too long.');
export const passwordSchema = z.string()
  .min(10, 'Password must be at least 10 characters.')
  .max(128)
  .regex(/[a-z]/, 'Password must include a lowercase letter.')
  .regex(/[A-Z]/, 'Password must include an uppercase letter.')
  .regex(/\d/, 'Password must include a number.');
export const mobileSchema = z.string().trim()
  .min(8, 'Enter a valid mobile number.')
  .max(20, 'Mobile number is too long.')
  .regex(/^\+?[0-9 ()-]+$/, 'Mobile number can contain only digits and a country code.');
export const otpSchema = z.string().trim().regex(/^\d{6}$/);
