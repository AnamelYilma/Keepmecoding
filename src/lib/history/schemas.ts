import { z } from 'zod';
import { uuidSchema } from '@/lib/challenges/schemas';

export const historyRecordInputSchema = z
  .object({
    clientRecordId: z.string().trim().min(1).max(120).optional(),
    challengeId: uuidSchema.nullable().optional(),
    builtinId: z.string().trim().min(1).max(120).nullable().optional(),
    track: z.number().int().min(1).max(10),
    trackName: z.string().trim().max(80).nullable().optional(),
    level: z.number().int().min(1).max(12),
    type: z.string().trim().min(1).max(60),
    taskTitle: z.string().trim().min(1).max(200),
    verdict: z.enum(['PASS', 'PARTIAL', 'FAIL']),
    language: z.string().trim().min(1).max(40),
    timestamp: z.number().finite().positive().optional(),
  })
  .strict();

export const postHistoryBodySchema = z.union([
  historyRecordInputSchema,
  z
    .object({
      records: z.array(historyRecordInputSchema).min(1).max(100),
    })
    .strict(),
]);

export const historyQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  verdict: z.enum(['PASS', 'PARTIAL', 'FAIL']).optional(),
  language: z.string().trim().max(40).optional(),
});

export type HistoryRecordInput = z.infer<typeof historyRecordInputSchema>;
