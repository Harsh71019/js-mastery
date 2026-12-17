import { z } from 'zod'
import { STUDY_LIST_COLORS } from '../../models/StudyList'

export const CreateStudyListSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'List name is required')
    .max(60, 'List name must be at most 60 characters'),
  description: z
    .string()
    .trim()
    .max(240, 'Description must be at most 240 characters')
    .optional()
    .default(''),
  color: z.enum(STUDY_LIST_COLORS).optional().default('blue'),
  problemIds: z
    .array(z.string().trim().min(1).max(128))
    .max(500, 'A study list can contain at most 500 problems')
    .optional()
    .default([]),
})

export const UpdateStudyListSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'List name is required')
      .max(60, 'List name must be at most 60 characters')
      .optional(),
    description: z
      .string()
      .trim()
      .max(240, 'Description must be at most 240 characters')
      .optional(),
    color: z.enum(STUDY_LIST_COLORS).optional(),
  })
  .refine(
    (data) =>
      data.name !== undefined ||
      data.description !== undefined ||
      data.color !== undefined,
    { message: 'At least one field (name, description, or color) must be provided' },
  )

export const ModifyListProblemSchema = z.object({
  problemId: z
    .string()
    .trim()
    .min(1, 'Problem ID is required')
    .max(128, 'Problem ID is too long'),
})

export type CreateStudyListInput = z.infer<typeof CreateStudyListSchema>
export type UpdateStudyListInput = z.infer<typeof UpdateStudyListSchema>
export type ModifyListProblemInput = z.infer<typeof ModifyListProblemSchema>
