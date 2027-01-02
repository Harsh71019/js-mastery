import { z } from 'zod'

export const AI_PROVIDERS = ['auto', 'ollama', 'gemini', 'fallback'] as const
export type AiProvider = (typeof AI_PROVIDERS)[number]

export const AiProviderSchema = z.enum(AI_PROVIDERS)

export const SocraticMessageSchema = z
  .object({
    role: z.enum(['user', 'assistant']),
    content: z.string().trim().min(1).max(2000),
  })
  .strict()

export type SocraticMessage = z.infer<typeof SocraticMessageSchema>

export const SocraticRequestSchema = z
  .object({
    problemId: z.string().trim().min(1, 'problemId is required').max(120),
    problemTitle: z.string().trim().min(1).max(200).optional(),
    problemDescription: z.string().trim().max(6000).optional(),
    patternTag: z.string().trim().max(80).optional(),
    difficulty: z.string().trim().max(40).optional(),
    userMessage: z.string().trim().min(1, 'Message cannot be empty').max(2000),
    history: z.array(SocraticMessageSchema).max(20).optional().default([]),
    hintLevel: z.number().int().min(1).max(3).optional().default(1),
    codeSnippet: z.string().max(10_000).optional(),
    consentToSendCode: z.boolean().optional(),
    provider: AiProviderSchema.optional().default('auto'),
    mode: z
      .enum(['learn', 'practice', 'independent', 'real_world', 'recall', 'drill', 'mock', 'oa'])
      .optional(),
  })
  .strict()

export type SocraticRequestInput = z.infer<typeof SocraticRequestSchema>

export const SocraticResponseSchema = z
  .object({
    reply: z.string().min(1),
    nudgeLevel: z.number().int().min(1).max(3),
    followUpQuestion: z.string().min(1),
    guardrailTriggered: z.boolean(),
    provider: AiProviderSchema,
    model: z.string().nullable(),
    fallback: z.boolean(),
    fallbackReason: z.string().optional(),
  })
  .strict()

export type SocraticResponse = z.infer<typeof SocraticResponseSchema>

export const PitchGradeRequestSchema = z
  .object({
    problemId: z.string().trim().min(1, 'problemId is required').max(120),
    problemTitle: z.string().trim().min(1).max(200).optional(),
    problemDescription: z.string().trim().max(6000).optional(),
    patternTag: z.string().trim().max(80).optional(),
    difficulty: z.string().trim().max(40).optional(),
    optimalTimeComplexity: z.string().trim().max(60).optional(),
    optimalSpaceComplexity: z.string().trim().max(60).optional(),
    pitch: z
      .string()
      .trim()
      .min(10, 'Write at least 10 characters explaining your approach')
      .max(2000),
    provider: AiProviderSchema.optional().default('auto'),
  })
  .strict()

export type PitchGradeRequestInput = z.infer<typeof PitchGradeRequestSchema>

export const PitchGradePayloadSchema = z.object({
  clarityScore: z.number().int().min(1).max(10),
  summary: z.string().trim().min(1).max(600),
  strengths: z.array(z.string().trim().min(1).max(300)).min(1).max(6),
  potentialFlaws: z.array(z.string().trim().min(1).max(300)).min(1).max(6),
  clarifyingQuestion: z.string().trim().min(1).max(400),
  suggestedNextStep: z.string().trim().min(1).max(400),
})

export const PitchGradeResponseSchema = PitchGradePayloadSchema.extend({
  provider: AiProviderSchema,
  model: z.string().nullable(),
  fallback: z.boolean(),
  fallbackReason: z.string().optional(),
}).strict()

export type PitchGradeResponse = z.infer<typeof PitchGradeResponseSchema>

export const CodeReviewRequestSchema = z
  .object({
    problemId: z.string().trim().min(1, 'problemId is required').max(120),
    problemTitle: z.string().trim().min(1).max(200).optional(),
    problemDescription: z.string().trim().max(6000).optional(),
    patternTag: z.string().trim().max(80).optional(),
    difficulty: z.string().trim().max(40).optional(),
    optimalTimeComplexity: z.string().trim().max(60).optional(),
    optimalSpaceComplexity: z.string().trim().max(60).optional(),
    code: z.string().trim().min(1, 'Code cannot be empty').max(30_000),
    accepted: z.boolean().optional().default(true),
    executionTimeMs: z.number().min(0).max(300_000).optional(),
    memoryUsageMb: z.number().min(0).max(4096).optional(),
    consentToSendCode: z.boolean().optional(),
    provider: AiProviderSchema.optional().default('auto'),
    mode: z
      .enum(['learn', 'practice', 'independent', 'real_world', 'recall', 'drill', 'mock', 'oa'])
      .optional(),
  })
  .strict()

export type CodeReviewRequestInput = z.infer<typeof CodeReviewRequestSchema>

export const CodeReviewPayloadSchema = z.object({
  overallSummary: z.string().trim().min(1).max(600),
  readabilityScore: z.number().int().min(1).max(10),
  readabilityNotes: z.array(z.string().trim().min(1).max(300)).min(1).max(6),
  variableNaming: z.array(z.string().trim().min(1).max(300)).min(1).max(6),
  missedEdgeCases: z.array(z.string().trim().min(1).max(300)).min(1).max(6),
  bigOTradeoffs: z.object({
    estimatedTime: z.string().trim().min(1).max(120),
    estimatedSpace: z.string().trim().min(1).max(120),
    assessment: z.string().trim().min(1).max(500),
  }),
  concreteImprovements: z.array(z.string().trim().min(1).max(300)).min(1).max(6),
})

export const CodeReviewResponseSchema = CodeReviewPayloadSchema.extend({
  provider: AiProviderSchema,
  model: z.string().nullable(),
  fallback: z.boolean(),
  fallbackReason: z.string().optional(),
}).strict()

export type CodeReviewResponse = z.infer<typeof CodeReviewResponseSchema>

export const AiStatusResponseSchema = z
  .object({
    defaultProvider: AiProviderSchema,
    socraticGuardrailsEnabled: z.literal(true),
    providers: z.object({
      ollama: z.object({
        configured: z.boolean(),
        reachable: z.boolean(),
        model: z.string(),
        baseUrlHost: z.string().nullable(),
      }),
      gemini: z.object({
        configured: z.boolean(),
        model: z.string(),
      }),
      fallback: z.object({
        configured: z.literal(true),
      }),
    }),
  })
  .strict()

export type AiStatusResponse = z.infer<typeof AiStatusResponseSchema>
