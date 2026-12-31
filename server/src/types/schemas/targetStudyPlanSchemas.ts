import { z } from 'zod'

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/

const TRACKS = ['swe', 'frontend', 'fullstack'] as const
const PRESET_WEEKS = [4, 8, 12] as const

const isValidCalendarDate = (value: string): boolean => {
  if (!ISO_DATE_RE.test(value)) return false
  const parsed = new Date(`${value}T00:00:00.000Z`)
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

export const CreateTargetStudyPlanSchema = z
  .object({
    title: z.string().trim().min(1).max(120).optional(),
    targetDate: z
      .string()
      .trim()
      .refine(isValidCalendarDate, 'targetDate must be a valid YYYY-MM-DD date')
      .optional(),
    presetWeeks: z
      .number()
      .int()
      .refine((v): v is 4 | 8 | 12 => (PRESET_WEEKS as readonly number[]).includes(v), {
        message: 'presetWeeks must be 4, 8, or 12',
      })
      .optional(),
    hoursPerWeek: z.number().min(2).max(60),
    track: z.enum(TRACKS),
    targetCompany: z.string().trim().min(1).max(60).nullable().optional(),
  })
  .refine((data) => Boolean(data.targetDate || data.presetWeeks), {
    message: 'Either targetDate or presetWeeks (4, 8, or 12) must be provided',
    path: ['targetDate'],
  })

export const UpdateTargetStudyPlanSchema = z
  .object({
    title: z.string().trim().min(1).max(120).optional(),
    targetDate: z
      .string()
      .trim()
      .refine(isValidCalendarDate, 'targetDate must be a valid YYYY-MM-DD date')
      .optional(),
    presetWeeks: z
      .number()
      .int()
      .refine((v): v is 4 | 8 | 12 => (PRESET_WEEKS as readonly number[]).includes(v), {
        message: 'presetWeeks must be 4, 8, or 12',
      })
      .nullable()
      .optional(),
    hoursPerWeek: z.number().min(2).max(60).optional(),
    track: z.enum(TRACKS).optional(),
    targetCompany: z.string().trim().min(1).max(60).nullable().optional(),
  })
  .strict()

export const RebalanceTargetStudyPlanSchema = z
  .object({
    reason: z.enum(['manual', 'missed_days', 'ahead_of_schedule']).optional(),
  })
  .optional()
  .default({})

export type CreateTargetStudyPlanInput = z.infer<typeof CreateTargetStudyPlanSchema>
export type UpdateTargetStudyPlanInput = z.infer<typeof UpdateTargetStudyPlanSchema>
export type RebalanceTargetStudyPlanInput = z.infer<typeof RebalanceTargetStudyPlanSchema>
