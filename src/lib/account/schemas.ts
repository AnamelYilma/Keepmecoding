import { z } from 'zod';

export const updateProfileSchema = z
  .object({
    action: z.literal('update_profile'),
    fullName: z
      .string()
      .trim()
      .min(2, 'Display name must be 2 to 80 characters.')
      .max(80, 'Display name must be 2 to 80 characters.'),
  })
  .strict();

export const changePasswordSchema = z
  .object({
    action: z.literal('change_password'),
    currentPassword: z.string().min(1, 'Enter your current password.'),
    newPassword: z
      .string()
      .min(8, 'Use at least 8 characters for your new password.')
      .max(128, 'Password must be 128 characters or fewer.'),
    confirmPassword: z.string().min(1, 'Confirm your new password.'),
  })
  .strict()
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'The new passwords do not match.',
    path: ['confirmPassword'],
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: 'Choose a new password different from your current password.',
    path: ['newPassword'],
  });

export const patchAccountSchema = z.discriminatedUnion('action', [
  updateProfileSchema,
  changePasswordSchema,
]);

export const deleteAccountSchema = z
  .object({
    confirmation: z.literal('DELETE', {
      error: 'Type DELETE exactly to confirm account deletion.',
    }),
  })
  .strict();
