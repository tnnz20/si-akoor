import { z } from 'zod';

export const MAX_COMMENT_LENGTH = 500;

export const surveySchema = z.object({
  rating: z.enum(['1', '2', '3', '4', '5'], 'Pilih salah satu nilai kepuasan terlebih dahulu.'),
  aspects: z.array(z.string()).default([]),
  comment: z.string().max(MAX_COMMENT_LENGTH, `Komentar maksimal ${MAX_COMMENT_LENGTH} karakter.`),
});

export type SurveyFormValues = z.infer<typeof surveySchema>;
