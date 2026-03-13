import { z } from 'zod';

export const joinSchema = z.object({
  joinCode: z.string().min(3).max(20),
  fullName: z.string().min(2).max(80),
});

export const commentSchema = z.object({
  body: z.string().min(1).max(2000),
  parentCommentId: z.string().uuid().optional().nullable(),
});

export const adminLoginSchema = z.object({
  passcode: z.string().min(1),
});

export const sessionCreateSchema = z.object({
  name: z.string().min(1).max(80),
  joinCode: z.string().min(3).max(20),
});

export const sessionPhaseSchema = z.object({
  action: z.enum(['advance', 'set']),
  phase: z.enum(['intro', 'stage1', 'stage2', 'voting', 'results']).optional(),
});

export const articleSchema = z.object({
  slug: z.string().min(3).max(80),
  title: z.string().min(1).max(160),
  topicTag: z.string().min(2).max(40),
  stageNum: z.number().int().min(1).max(2),
  task: z.string().max(400).optional().nullable(),
  bodyMd: z.string().min(1).optional().nullable(),
});

export const articleVariantSchema = z.object({
  articleId: z.string().uuid(),
  variantKey: z.enum(['A', 'B']),
  title: z.string().min(1).max(200),
  description: z.string().max(240).optional().nullable(),
  bodyMd: z.string().min(1),
});

export const votingQuestionSchema = z.object({
  sessionId: z.string().uuid(),
  prompt: z.string().min(1).max(240),
  questionType: z.enum(['multiple_choice', 'agree_disagree', 'free_response']),
  options: z.array(z.string()).optional(),
  required: z.boolean().default(true),
  displayOrder: z.number().int().default(0),
}).refine((value) => {
  if (value.questionType === 'free_response') {
    return !value.options || value.options.length === 0;
  }
  return Array.isArray(value.options) && value.options.length > 0;
}, {
  message: 'Options are required for choice questions and must be empty for free response.',
  path: ['options'],
});

export const votingResponseSchema = z.object({
  responses: z.array(
    z.object({
      questionId: z.string().uuid(),
      value: z.union([z.string(), z.array(z.string())]),
    })
  ),
});
