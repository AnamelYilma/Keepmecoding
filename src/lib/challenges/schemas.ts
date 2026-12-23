import { z } from 'zod';

export const uuidSchema = z.string().uuid('Invalid identifier format.');

export const challengeSourceInputSchema = z
  .object({
    label: z.string().trim().max(120, 'Source label must be 120 characters or fewer.'),
    url: z.string().trim().url('Each source must be a valid HTTP or HTTPS URL.'),
  })
  .strict();

export const patchChallengeSchema = z
  .object({
    title: z.string().trim().min(3, 'Title must be 3 to 120 characters.').max(120, 'Title must be 3 to 120 characters.').optional(),
    summary: z.string().trim().min(10, 'Summary must be 10 to 500 characters.').max(500, 'Summary must be 10 to 500 characters.').optional(),
    topic: z.string().trim().min(1, 'Topic is required.').max(80, 'Topic must be 80 characters or fewer.').optional(),
    reason: z.string().trim().max(2000, 'Reason must be 2000 characters or fewer.').optional(),
    learningGoal: z.string().trim().max(500, 'Practice goal must be 500 characters or fewer.').optional(),
    visibility: z.enum(['public', 'private'], { error: 'Visibility must be public or private.' }).optional(),
    explanation: z.string().trim().max(8000, 'Explanation must be 8000 characters or fewer.').optional(),
    sources: z.array(challengeSourceInputSchema).max(8, 'Attach at most 8 source links.').optional(),
    rawText: z.string().trim().min(1, 'Challenge text cannot be empty.').max(300_000, 'Challenge text must be under 300,000 characters.').optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one field to update.',
  });

export type PatchChallengeInput = z.infer<typeof patchChallengeSchema>;

export const revokeInviteSchema = z
  .object({
    inviteId: uuidSchema,
  })
  .strict();

export const removeMemberSchema = z
  .object({
    userId: uuidSchema,
  })
  .strict();

export const REPORT_REASONS = ['spam', 'offensive', 'incorrect', 'other'] as const;

export const reportChallengeSchema = z
  .object({
    reason: z.enum(REPORT_REASONS, { error: 'Choose a reason.' }),
    details: z.string().trim().max(500, 'Details must be 500 characters or fewer.').default(''),
  })
  .strict();

export const resolveReportsSchema = z
  .object({
    challengeId: uuidSchema,
    action: z.enum(['hide', 'unhide', 'dismiss']),
  })
  .strict();
