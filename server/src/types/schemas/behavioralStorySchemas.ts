import { z } from 'zod'
import { BEHAVIORAL_THEMES } from '../../utils/behavioralRecall'

export const BehavioralThemeSchema = z.enum(BEHAVIORAL_THEMES)
export const RecallOutcomeSchema = z.enum(['again', 'good', 'easy'])

const uniqueStrings = <T extends string>(items: T[]): T[] => [...new Set(items)]

const CompaniesSchema = z
  .array(z.string().trim().min(1).max(40))
  .max(15)
  .transform((items) => {
    const seen = new Set<string>()
    const result: string[] = []
    for (const item of items) {
      const key = item.toLowerCase()
      if (!seen.has(key)) {
        seen.add(key)
        result.push(item)
      }
    }
    return result
  })

export const CreateBehavioralStorySchema = z
  .object({
    title: z.string().trim().min(3, 'Title must be at least 3 characters').max(160),
    prompt: z.string().trim().max(300).optional().default(''),
    situation: z.string().trim().min(1, 'Situation is required').max(3000),
    task: z.string().trim().min(1, 'Task is required').max(3000),
    action: z.string().trim().min(1, 'Action is required').max(5000),
    result: z.string().trim().min(1, 'Result is required').max(3000),
    metrics: z.string().trim().max(1000).optional().default(''),
    themes: z
      .array(BehavioralThemeSchema)
      .min(1, 'Select at least one theme')
      .max(BEHAVIORAL_THEMES.length)
      .transform(uniqueStrings),
    companies: CompaniesSchema.optional().default([]),
  })
  .strict()

export const UpdateBehavioralStorySchema = z
  .object({
    title: z.string().trim().min(3).max(160).optional(),
    prompt: z.string().trim().max(300).optional(),
    situation: z.string().trim().min(1).max(3000).optional(),
    task: z.string().trim().min(1).max(3000).optional(),
    action: z.string().trim().min(1).max(5000).optional(),
    result: z.string().trim().min(1).max(3000).optional(),
    metrics: z.string().trim().max(1000).optional(),
    themes: z
      .array(BehavioralThemeSchema)
      .min(1, 'Select at least one theme')
      .max(BEHAVIORAL_THEMES.length)
      .transform(uniqueStrings)
      .optional(),
    companies: CompaniesSchema.optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update',
  })

export const PracticeBehavioralStorySchema = z
  .object({
    outcome: RecallOutcomeSchema,
    durationSeconds: z.number().int().min(0).max(3600).optional(),
  })
  .strict()

export type CreateBehavioralStoryInput = z.infer<typeof CreateBehavioralStorySchema>
export type UpdateBehavioralStoryInput = z.infer<typeof UpdateBehavioralStorySchema>
export type PracticeBehavioralStoryInput = z.infer<typeof PracticeBehavioralStorySchema>
