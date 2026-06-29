import { z } from 'zod';

const passwordPolicy = z
  .string()
  .min(8)
  .regex(/[A-Z]/, 'Must include uppercase letter')
  .regex(/[a-z]/, 'Must include lowercase letter')
  .regex(/[0-9]/, 'Must include number')
  .regex(/[^A-Za-z0-9]/, 'Must include special character');

export const updateMeSchema = z
  .object({
    name: z.string().min(2).max(120).optional(),
    email: z.string().email().optional(),
    phone: z
      .string()
      .trim()
      .regex(/^\+?[1-9]\d{7,14}$/, 'Phone must be a valid international format (+E.164)')
      .optional(),
  })
  .strict()
  .refine((value) => value.name !== undefined || value.email !== undefined || value.phone !== undefined, {
    message: 'At least one field must be provided',
  });

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: passwordPolicy,
});

const emptyBodySchema = z.preprocess(
  (value) => (value == null ? {} : value),
  z.object({}).strict()
);

export const createAvatarUploadSignatureSchema = emptyBodySchema;

export const updateAvatarSchema = z
  .object({
    avatarUrl: z
      .string()
      .url()
      .startsWith('https://res.cloudinary.com/', 'Avatar URL must be Cloudinary HTTPS URL'),
    avatarPublicId: z
      .string()
      .regex(
        /^users\/avatars\/[A-Za-z0-9/_-]+$/,
        'Avatar public ID must be under users/avatars'
      ),
  })
  .strict();

export const deleteAvatarSchema = emptyBodySchema;

export type UpdateMeInput = z.infer<typeof updateMeSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type UpdateAvatarInput = z.infer<typeof updateAvatarSchema>;
