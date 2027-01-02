import { z, type ZodType } from 'zod'
import {
  AiProviderSchema,
  AiStatusResponseSchema,
  CodeReviewRequestSchema,
  CodeReviewResponseSchema,
  PitchGradeRequestSchema,
  PitchGradeResponseSchema,
  SocraticMessageSchema,
  SocraticRequestSchema,
  SocraticResponseSchema,
} from '../types/schemas/aiSchemas'
import {
  ArticleDomainSchema,
  ArticleNoteSchema,
  ArticleQuerySchema,
  ArticleQuizSubmissionSchema,
} from '../types/schemas/articleSchemas'
import {
  BehavioralThemeSchema,
  CreateBehavioralStorySchema,
  PracticeBehavioralStorySchema,
  RecallOutcomeSchema,
  UpdateBehavioralStorySchema,
} from '../types/schemas/behavioralStorySchemas'
import {
  CheckpointMockSessionSchema,
  MockChecklistPatchSchema,
  MockResultPatchSchema,
  MockTelemetryPatchSchema,
  StartMockSessionSchema,
  SubmitMockProblemPayloadSchema,
  SubmitMockSessionSchema,
} from '../types/schemas/mockSessionSchemas'
import { SaveNoteSchema } from '../types/schemas/noteSchemas'
import {
  ApproachSchema,
  BulkCreateProblemSchema,
  CompanyStatSchema,
  CreateProblemSchema,
  EvaluateProblemSchema,
  FollowUpSchema,
  PatchProblemSchema,
  ProblemListQuerySchema,
  UiCheckSchema,
} from '../types/schemas/problemSchemas'
import {
  AttemptBodySchema,
  FollowUpProgressBodySchema,
  ImportBodySchema,
  SolveBodySchema,
} from '../types/schemas/progressSchemas'
import {
  CreateStudyListSchema,
  ModifyListProblemSchema,
  UpdateStudyListSchema,
} from '../types/schemas/studyListSchemas'
import {
  CreateSubmissionSchema,
  SubmissionComplexitySchema,
  SubmissionReflectionSchema,
} from '../types/schemas/submissionSchemas'
import {
  CreateTargetStudyPlanSchema,
  RebalanceTargetStudyPlanSchema,
  UpdateTargetStudyPlanSchema,
} from '../types/schemas/targetStudyPlanSchemas'
import { UpsertCodingSessionSchema } from '../types/schemas/telemetrySchemas'

export type JsonSchemaObject = Record<string, unknown>

export interface OpenApiParameter {
  name: string
  in: 'path' | 'query'
  required?: boolean
  description?: string
  schema: JsonSchemaObject
}

export interface OpenApiOperation {
  tags: string[]
  summary: string
  description?: string
  security?: Array<Record<string, string[]>>
  parameters?: OpenApiParameter[]
  requestBody?: {
    required?: boolean
    content: {
      'application/json': {
        schema: JsonSchemaObject
      }
    }
  }
  responses: Record<
    string,
    {
      description: string
      content?: {
        'application/json': {
          schema: JsonSchemaObject
        }
      }
    }
  >
}

export interface OpenApiSpec {
  openapi: '3.0.3'
  info: {
    title: string
    version: string
    description: string
  }
  servers: Array<{ url: string; description: string }>
  tags: Array<{ name: string; description: string }>
  paths: Record<string, Record<string, OpenApiOperation>>
  components: {
    securitySchemes: Record<string, JsonSchemaObject>
    schemas: Record<string, JsonSchemaObject>
  }
}

const stripDisallowedKeys = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    return value.map(stripDisallowedKeys)
  }
  if (value !== null && typeof value === 'object') {
    const out: JsonSchemaObject = {}
    for (const [key, entry] of Object.entries(value as JsonSchemaObject)) {
      if (key === '$schema') continue
      out[key] = stripDisallowedKeys(entry)
    }
    return out
  }
  return value
}

const toOpenApiSchema = (
  schema: ZodType,
  name: string,
  io: 'input' | 'output' = 'input',
): JsonSchemaObject => {
  try {
    const converted = z.toJSONSchema(schema, {
      target: 'openapi-3.0',
      unrepresentable: 'any',
      io,
    })
    return stripDisallowedKeys(converted) as JsonSchemaObject
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err)
    throw new Error(`Failed to convert Zod schema "${name}" to OpenAPI 3.0 JSON Schema: ${reason}`)
  }
}

const schemaRef = (name: string): JsonSchemaObject => ({
  $ref: `#/components/schemas/${name}`,
})

const jsonBody = (schemaName: string, required = true): OpenApiOperation['requestBody'] => ({
  required,
  content: {
    'application/json': {
      schema: schemaRef(schemaName),
    },
  },
})

const jsonResponse = (
  description: string,
  schema: JsonSchemaObject = { type: 'object', additionalProperties: true },
) => ({
  description,
  content: {
    'application/json': { schema },
  },
})

const errorResponse = (description: string) => jsonResponse(description, schemaRef('ErrorResponse'))

const pathParam = (name: string, description: string): OpenApiParameter => ({
  name,
  in: 'path',
  required: true,
  description,
  schema: { type: 'string' },
})

const queryParamsFromSchema = (schema: JsonSchemaObject): OpenApiParameter[] => {
  const properties = schema.properties
  if (!properties || typeof properties !== 'object') return []
  const requiredSet = new Set(Array.isArray(schema.required) ? schema.required.map(String) : [])
  return Object.entries(properties as Record<string, JsonSchemaObject>).map(([name, propSchema]) => ({
    name,
    in: 'query',
    required: requiredSet.has(name),
    schema: propSchema,
  }))
}

const ownerSec: Array<Record<string, string[]>> = [{ ownerCookie: [] }]
const adminSec: Array<Record<string, string[]>> = [{ adminBearer: [] }]
const metricsSec: Array<Record<string, string[]>> = [{ ownerCookie: [] }, { adminBearer: [] }]

const commonErrors = {
  '400': errorResponse('Invalid request payload or parameters'),
  '401': errorResponse('Authentication required'),
}

const HealthResponseSchema = z.object({
  ok: z.boolean(),
  db: z.enum(['connected', 'disconnected']),
  uptime: z.number().int().min(0),
  timestamp: z.iso.datetime({ offset: true }),
})

const MetricsResponseSchema = HealthResponseSchema.extend({
  process: z.object({
    pid: z.number().int().min(1),
    nodeVersion: z.string(),
  }),
  metrics: z.object({
    memory: z.object({
      rssMb: z.number(),
      heapUsedMb: z.number(),
      heapTotalMb: z.number(),
      externalMb: z.number(),
    }),
    cpu: z.object({
      userMicroseconds: z.number(),
      systemMicroseconds: z.number(),
    }),
  }),
})

const ErrorResponseSchema = z.object({
  error: z.string(),
})

const PaginationMetaSchema = z.object({
  page: z.number().int().min(1),
  limit: z.number().int().min(1),
  total: z.number().int().min(0),
  totalPages: z.number().int().min(0),
})

const OwnerSessionStatusSchema = z.object({
  authenticated: z.boolean(),
  configured: z.boolean(),
})

const OwnerSignInSchema = z.object({
  email: z.string().min(1),
  password: z.string().min(1).max(1024),
})

const TrackerPairSchema = z.object({
  code: z.string().regex(/^[a-f0-9]{32}$/),
})

const TrackerStatusSchema = z.object({
  paired: z.boolean(),
})

export const buildOpenApiSpec = (): OpenApiSpec => {
  const problemListQuerySchema = toOpenApiSchema(ProblemListQuerySchema, 'ProblemListQuery', 'input')
  const articleQuerySchema = toOpenApiSchema(ArticleQuerySchema, 'ArticleQuery', 'input')

  const schemas: Record<string, JsonSchemaObject> = {
    // Common
    HealthResponse: toOpenApiSchema(HealthResponseSchema, 'HealthResponse', 'output'),
    MetricsResponse: toOpenApiSchema(MetricsResponseSchema, 'MetricsResponse', 'output'),
    ErrorResponse: toOpenApiSchema(ErrorResponseSchema, 'ErrorResponse', 'output'),
    PaginationMeta: toOpenApiSchema(PaginationMetaSchema, 'PaginationMeta', 'output'),

    // Auth & tracker
    OwnerSessionStatusResponse: toOpenApiSchema(
      OwnerSessionStatusSchema,
      'OwnerSessionStatusResponse',
      'output',
    ),
    OwnerSignInRequest: toOpenApiSchema(OwnerSignInSchema, 'OwnerSignInRequest', 'input'),
    TrackerStatusResponse: toOpenApiSchema(TrackerStatusSchema, 'TrackerStatusResponse', 'output'),
    TrackerPairRequest: toOpenApiSchema(TrackerPairSchema, 'TrackerPairRequest', 'input'),

    // Problems
    CompanyStat: toOpenApiSchema(CompanyStatSchema, 'CompanyStat', 'input'),
    FollowUp: toOpenApiSchema(FollowUpSchema, 'FollowUp', 'input'),
    Approach: toOpenApiSchema(ApproachSchema, 'Approach', 'input'),
    UiCheck: toOpenApiSchema(UiCheckSchema, 'UiCheck', 'input'),
    CreateProblemRequest: toOpenApiSchema(CreateProblemSchema, 'CreateProblemRequest', 'input'),
    BulkCreateProblemRequest: toOpenApiSchema(
      BulkCreateProblemSchema,
      'BulkCreateProblemRequest',
      'input',
    ),
    PatchProblemRequest: toOpenApiSchema(PatchProblemSchema, 'PatchProblemRequest', 'input'),
    EvaluateProblemRequest: toOpenApiSchema(
      EvaluateProblemSchema,
      'EvaluateProblemRequest',
      'input',
    ),
    ProblemListQuery: problemListQuerySchema,

    // Progress
    SolveBodyRequest: toOpenApiSchema(SolveBodySchema, 'SolveBodyRequest', 'input'),
    AttemptBodyRequest: toOpenApiSchema(AttemptBodySchema, 'AttemptBodyRequest', 'input'),
    FollowUpProgressRequest: toOpenApiSchema(
      FollowUpProgressBodySchema,
      'FollowUpProgressRequest',
      'input',
    ),
    ImportProgressRequest: toOpenApiSchema(ImportBodySchema, 'ImportProgressRequest', 'input'),

    // Submissions
    CreateSubmissionRequest: toOpenApiSchema(
      CreateSubmissionSchema,
      'CreateSubmissionRequest',
      'input',
    ),
    SubmissionReflectionRequest: toOpenApiSchema(
      SubmissionReflectionSchema,
      'SubmissionReflectionRequest',
      'input',
    ),
    SubmissionComplexityRequest: toOpenApiSchema(
      SubmissionComplexitySchema,
      'SubmissionComplexityRequest',
      'input',
    ),

    // Telemetry
    UpsertCodingSessionRequest: toOpenApiSchema(
      UpsertCodingSessionSchema,
      'UpsertCodingSessionRequest',
      'input',
    ),

    // Mock sessions
    MockChecklistPatch: toOpenApiSchema(MockChecklistPatchSchema, 'MockChecklistPatch', 'input'),
    MockTelemetryPatch: toOpenApiSchema(MockTelemetryPatchSchema, 'MockTelemetryPatch', 'input'),
    MockResultPatch: toOpenApiSchema(MockResultPatchSchema, 'MockResultPatch', 'input'),
    StartMockSessionRequest: toOpenApiSchema(
      StartMockSessionSchema,
      'StartMockSessionRequest',
      'input',
    ),
    CheckpointMockSessionRequest: toOpenApiSchema(
      CheckpointMockSessionSchema,
      'CheckpointMockSessionRequest',
      'input',
    ),
    SubmitMockProblemPayload: toOpenApiSchema(
      SubmitMockProblemPayloadSchema,
      'SubmitMockProblemPayload',
      'input',
    ),
    SubmitMockSessionRequest: toOpenApiSchema(
      SubmitMockSessionSchema,
      'SubmitMockSessionRequest',
      'input',
    ),

    // Custom study plans
    CreateTargetStudyPlanRequest: toOpenApiSchema(
      CreateTargetStudyPlanSchema,
      'CreateTargetStudyPlanRequest',
      'input',
    ),
    UpdateTargetStudyPlanRequest: toOpenApiSchema(
      UpdateTargetStudyPlanSchema,
      'UpdateTargetStudyPlanRequest',
      'input',
    ),
    RebalanceTargetStudyPlanRequest: toOpenApiSchema(
      RebalanceTargetStudyPlanSchema,
      'RebalanceTargetStudyPlanRequest',
      'input',
    ),

    // Behavioral stories
    BehavioralTheme: toOpenApiSchema(BehavioralThemeSchema, 'BehavioralTheme', 'output'),
    RecallOutcome: toOpenApiSchema(RecallOutcomeSchema, 'RecallOutcome', 'output'),
    CreateBehavioralStoryRequest: toOpenApiSchema(
      CreateBehavioralStorySchema,
      'CreateBehavioralStoryRequest',
      'input',
    ),
    UpdateBehavioralStoryRequest: toOpenApiSchema(
      UpdateBehavioralStorySchema,
      'UpdateBehavioralStoryRequest',
      'input',
    ),
    PracticeBehavioralStoryRequest: toOpenApiSchema(
      PracticeBehavioralStorySchema,
      'PracticeBehavioralStoryRequest',
      'input',
    ),

    // AI
    AiProvider: toOpenApiSchema(AiProviderSchema, 'AiProvider', 'output'),
    SocraticMessage: toOpenApiSchema(SocraticMessageSchema, 'SocraticMessage', 'input'),
    SocraticRequest: toOpenApiSchema(SocraticRequestSchema, 'SocraticRequest', 'input'),
    SocraticResponse: toOpenApiSchema(SocraticResponseSchema, 'SocraticResponse', 'output'),
    PitchGradeRequest: toOpenApiSchema(PitchGradeRequestSchema, 'PitchGradeRequest', 'input'),
    PitchGradeResponse: toOpenApiSchema(PitchGradeResponseSchema, 'PitchGradeResponse', 'output'),
    CodeReviewRequest: toOpenApiSchema(CodeReviewRequestSchema, 'CodeReviewRequest', 'input'),
    CodeReviewResponse: toOpenApiSchema(CodeReviewResponseSchema, 'CodeReviewResponse', 'output'),
    AiStatusResponse: toOpenApiSchema(AiStatusResponseSchema, 'AiStatusResponse', 'output'),

    // Notes
    SaveNoteRequest: toOpenApiSchema(SaveNoteSchema, 'SaveNoteRequest', 'input'),

    // Study lists
    CreateStudyListRequest: toOpenApiSchema(
      CreateStudyListSchema,
      'CreateStudyListRequest',
      'input',
    ),
    UpdateStudyListRequest: toOpenApiSchema(
      UpdateStudyListSchema,
      'UpdateStudyListRequest',
      'input',
    ),
    ModifyListProblemRequest: toOpenApiSchema(
      ModifyListProblemSchema,
      'ModifyListProblemRequest',
      'input',
    ),

    // Articles
    ArticleDomain: toOpenApiSchema(ArticleDomainSchema, 'ArticleDomain', 'output'),
    ArticleQuery: articleQuerySchema,
    ArticleNoteRequest: toOpenApiSchema(ArticleNoteSchema, 'ArticleNoteRequest', 'input'),
    ArticleQuizSubmissionRequest: toOpenApiSchema(
      ArticleQuizSubmissionSchema,
      'ArticleQuizSubmissionRequest',
      'input',
    ),
  }

  const paths: OpenApiSpec['paths'] = {
    // System
    '/api/health': {
      get: {
        tags: ['System'],
        summary: 'Health check',
        responses: {
          '200': jsonResponse('Service and MongoDB are healthy', schemaRef('HealthResponse')),
          '503': jsonResponse('Database disconnected', schemaRef('HealthResponse')),
        },
      },
    },
    '/api/metrics': {
      get: {
        tags: ['System'],
        summary: 'Runtime metrics (owner session or admin bearer token)',
        security: metricsSec,
        responses: {
          '200': jsonResponse('Process memory and CPU metrics', schemaRef('MetricsResponse')),
          '401': commonErrors['401'],
        },
      },
    },

    // Owner session & tracker
    '/api/owner-session': {
      get: {
        tags: ['Auth'],
        summary: 'Get owner session status',
        responses: {
          '200': jsonResponse('Session status', schemaRef('OwnerSessionStatusResponse')),
        },
      },
      post: {
        tags: ['Auth'],
        summary: 'Sign in as owner',
        requestBody: jsonBody('OwnerSignInRequest'),
        responses: {
          '200': jsonResponse('Signed in', schemaRef('OwnerSessionStatusResponse')),
          '400': commonErrors['400'],
          '401': errorResponse('Invalid credentials'),
          '429': errorResponse('Account temporarily locked'),
        },
      },
      delete: {
        tags: ['Auth'],
        summary: 'Sign out owner session',
        parameters: [
          {
            name: 'all',
            in: 'query',
            required: false,
            description: 'Set to true to rotate the session key and revoke all sessions',
            schema: { type: 'string', enum: ['true', 'false'] },
          },
        ],
        responses: {
          '200': jsonResponse('Signed out'),
          '401': commonErrors['401'],
        },
      },
    },
    '/api/tracker': {
      get: {
        tags: ['Tracker'],
        summary: 'Check device pairing status',
        security: ownerSec,
        responses: {
          '200': jsonResponse('Pairing status', schemaRef('TrackerStatusResponse')),
          '401': commonErrors['401'],
        },
      },
    },
    '/api/tracker/pair': {
      post: {
        tags: ['Tracker'],
        summary: 'Pair a tracker device using a 32-hex invite code',
        security: ownerSec,
        requestBody: jsonBody('TrackerPairRequest'),
        responses: {
          '200': jsonResponse('Device paired', schemaRef('TrackerStatusResponse')),
          '400': errorResponse('Invalid pairing code'),
          '403': errorResponse('Invalid or expired pairing code'),
        },
      },
    },

    // Problems
    '/api/problems': {
      get: {
        tags: ['Problems'],
        summary: 'List published problems with filters and pagination',
        security: ownerSec,
        parameters: queryParamsFromSchema(problemListQuerySchema),
        responses: {
          '200': jsonResponse('Paginated problem list'),
          '401': commonErrors['401'],
        },
      },
      post: {
        tags: ['Problems', 'Admin'],
        summary: 'Create a problem (admin)',
        security: adminSec,
        requestBody: jsonBody('CreateProblemRequest'),
        responses: {
          '201': jsonResponse('Created problem'),
          '400': commonErrors['400'],
          '401': commonErrors['401'],
        },
      },
    },
    '/api/problems/bulk': {
      post: {
        tags: ['Problems', 'Admin'],
        summary: 'Bulk create problems (admin)',
        security: adminSec,
        requestBody: jsonBody('BulkCreateProblemRequest'),
        responses: {
          '201': jsonResponse('Bulk creation summary'),
          '400': commonErrors['400'],
          '401': commonErrors['401'],
        },
      },
    },
    '/api/problems/patterns': {
      get: {
        tags: ['Problems'],
        summary: 'List available pattern tags and counts',
        security: ownerSec,
        responses: { '200': jsonResponse('Pattern counts'), '401': commonErrors['401'] },
      },
    },
    '/api/problems/patterns/roadmap': {
      get: {
        tags: ['Problems'],
        summary: 'Get pattern mastery roadmap',
        security: ownerSec,
        responses: { '200': jsonResponse('Pattern roadmap'), '401': commonErrors['401'] },
      },
    },
    '/api/problems/patterns/flash-drill': {
      get: {
        tags: ['Problems'],
        summary: 'Get pattern recognition flash drill items',
        security: ownerSec,
        responses: { '200': jsonResponse('Flash drill items'), '401': commonErrors['401'] },
      },
    },
    '/api/problems/categories/counts': {
      get: {
        tags: ['Problems'],
        summary: 'Get problem counts grouped by category',
        security: ownerSec,
        responses: { '200': jsonResponse('Category counts'), '401': commonErrors['401'] },
      },
    },
    '/api/problems/collections/counts': {
      get: {
        tags: ['Problems'],
        summary: 'Get problem counts grouped by collection',
        security: ownerSec,
        responses: { '200': jsonResponse('Collection counts'), '401': commonErrors['401'] },
      },
    },
    '/api/problems/companies/counts': {
      get: {
        tags: ['Problems'],
        summary: 'Get problem counts grouped by company',
        security: ownerSec,
        responses: { '200': jsonResponse('Company counts'), '401': commonErrors['401'] },
      },
    },
    '/api/problems/company-playbooks': {
      get: {
        tags: ['Problems'],
        summary: 'List company interview playbooks',
        security: ownerSec,
        responses: { '200': jsonResponse('Company playbooks'), '401': commonErrors['401'] },
      },
    },
    '/api/problems/company-playbooks/{slug}': {
      get: {
        tags: ['Problems'],
        summary: 'Get a single company playbook by slug',
        security: ownerSec,
        parameters: [pathParam('slug', 'Company slug')],
        responses: {
          '200': jsonResponse('Company playbook'),
          '404': errorResponse('Playbook not found'),
        },
      },
    },
    '/api/problems/study-plans': {
      get: {
        tags: ['Problems'],
        summary: 'List curated study plans',
        security: ownerSec,
        responses: { '200': jsonResponse('Study plans'), '401': commonErrors['401'] },
      },
    },
    '/api/problems/quiz/stats': {
      get: {
        tags: ['Problems'],
        summary: 'Get quiz/MCQ/trick problem statistics',
        security: ownerSec,
        responses: { '200': jsonResponse('Quiz stats'), '401': commonErrors['401'] },
      },
    },
    '/api/problems/{id}': {
      get: {
        tags: ['Problems'],
        summary: 'Get problem details by ID',
        security: ownerSec,
        parameters: [pathParam('id', 'Problem ID')],
        responses: {
          '200': jsonResponse('Problem details'),
          '404': errorResponse('Problem not found'),
        },
      },
    },
    '/api/problems/{id}/workspace': {
      get: {
        tags: ['Problems'],
        summary: 'Get problem workspace payload',
        security: ownerSec,
        parameters: [pathParam('id', 'Problem ID')],
        responses: {
          '200': jsonResponse('Problem workspace payload'),
          '404': errorResponse('Problem not found'),
        },
      },
    },
    '/api/problems/{id}/submit-tests': {
      get: {
        tags: ['Problems'],
        summary: 'Get test metadata for client-side fallback submission',
        security: ownerSec,
        parameters: [pathParam('id', 'Problem ID')],
        responses: {
          '200': jsonResponse('Submit test cases'),
          '404': errorResponse('Problem not found'),
        },
      },
    },
    '/api/problems/{id}/evaluate': {
      post: {
        tags: ['Problems'],
        summary: 'Evaluate submitted code against problem test suite',
        security: ownerSec,
        parameters: [pathParam('id', 'Problem ID')],
        requestBody: jsonBody('EvaluateProblemRequest'),
        responses: {
          '200': jsonResponse('Evaluation verdict and test results'),
          '400': commonErrors['400'],
          '401': commonErrors['401'],
          '404': errorResponse('Problem not found'),
        },
      },
    },

    // Admin problems
    '/api/admin/problems': {
      get: {
        tags: ['Admin'],
        summary: 'List all problems (including drafts)',
        security: adminSec,
        responses: { '200': jsonResponse('Admin problem list'), '401': commonErrors['401'] },
      },
      post: {
        tags: ['Admin'],
        summary: 'Create a problem',
        security: adminSec,
        requestBody: jsonBody('CreateProblemRequest'),
        responses: {
          '201': jsonResponse('Created problem'),
          '400': commonErrors['400'],
          '401': commonErrors['401'],
        },
      },
    },
    '/api/admin/problems/stats': {
      get: {
        tags: ['Admin'],
        summary: 'Get admin catalog statistics',
        security: adminSec,
        responses: { '200': jsonResponse('Catalog statistics'), '401': commonErrors['401'] },
      },
    },
    '/api/admin/problems/bulk': {
      post: {
        tags: ['Admin'],
        summary: 'Bulk create problems',
        security: adminSec,
        requestBody: jsonBody('BulkCreateProblemRequest'),
        responses: {
          '201': jsonResponse('Bulk creation result'),
          '400': commonErrors['400'],
          '401': commonErrors['401'],
        },
      },
    },
    '/api/admin/problems/{id}': {
      get: {
        tags: ['Admin'],
        summary: 'Get a problem by ID (admin)',
        security: adminSec,
        parameters: [pathParam('id', 'Problem ID')],
        responses: {
          '200': jsonResponse('Problem record'),
          '404': errorResponse('Problem not found'),
        },
      },
      patch: {
        tags: ['Admin'],
        summary: 'Partially update a problem',
        security: adminSec,
        parameters: [pathParam('id', 'Problem ID')],
        requestBody: jsonBody('PatchProblemRequest'),
        responses: {
          '200': jsonResponse('Updated problem'),
          '400': commonErrors['400'],
          '404': errorResponse('Problem not found'),
        },
      },
      delete: {
        tags: ['Admin'],
        summary: 'Delete a problem',
        security: adminSec,
        parameters: [pathParam('id', 'Problem ID')],
        responses: {
          '200': jsonResponse('Deleted'),
          '404': errorResponse('Problem not found'),
        },
      },
    },
    '/api/admin/problems/{id}/publish': {
      post: {
        tags: ['Admin'],
        summary: 'Publish a problem',
        security: adminSec,
        parameters: [pathParam('id', 'Problem ID')],
        responses: { '200': jsonResponse('Published'), '404': errorResponse('Problem not found') },
      },
    },
    '/api/admin/problems/{id}/unpublish': {
      post: {
        tags: ['Admin'],
        summary: 'Unpublish a problem',
        security: adminSec,
        parameters: [pathParam('id', 'Problem ID')],
        responses: {
          '200': jsonResponse('Unpublished'),
          '404': errorResponse('Problem not found'),
        },
      },
    },

    // Progress
    '/api/progress': {
      get: {
        tags: ['Progress'],
        summary: 'Get user progress state',
        security: ownerSec,
        responses: { '200': jsonResponse('Progress state'), '401': commonErrors['401'] },
      },
      delete: {
        tags: ['Progress'],
        summary: 'Reset all user progress',
        security: ownerSec,
        responses: { '200': jsonResponse('Progress reset'), '401': commonErrors['401'] },
      },
    },
    '/api/progress/solve/{problemId}': {
      post: {
        tags: ['Progress'],
        summary: 'Record a problem solve',
        security: ownerSec,
        parameters: [pathParam('problemId', 'Problem ID')],
        requestBody: jsonBody('SolveBodyRequest'),
        responses: {
          '200': jsonResponse('Updated progress'),
          '400': commonErrors['400'],
          '401': commonErrors['401'],
        },
      },
    },
    '/api/progress/attempt/{problemId}': {
      post: {
        tags: ['Progress'],
        summary: 'Record a problem attempt',
        security: ownerSec,
        parameters: [pathParam('problemId', 'Problem ID')],
        requestBody: jsonBody('AttemptBodyRequest'),
        responses: {
          '200': jsonResponse('Updated progress'),
          '400': commonErrors['400'],
          '401': commonErrors['401'],
        },
      },
    },
    '/api/progress/follow-up/{problemId}': {
      post: {
        tags: ['Progress'],
        summary: 'Record a follow-up challenge result',
        security: ownerSec,
        parameters: [pathParam('problemId', 'Problem ID')],
        requestBody: jsonBody('FollowUpProgressRequest'),
        responses: {
          '200': jsonResponse('Updated follow-up progress'),
          '400': commonErrors['400'],
          '401': commonErrors['401'],
        },
      },
    },
    '/api/progress/recall/{problemId}': {
      post: {
        tags: ['Progress'],
        summary: 'Record a spaced-repetition recall review',
        security: ownerSec,
        parameters: [pathParam('problemId', 'Problem ID')],
        responses: { '200': jsonResponse('Updated recall state'), '401': commonErrors['401'] },
      },
    },
    '/api/progress/recall-skip/{problemId}': {
      post: {
        tags: ['Progress'],
        summary: 'Skip spaced-repetition recall for a problem',
        security: ownerSec,
        parameters: [pathParam('problemId', 'Problem ID')],
        responses: { '200': jsonResponse('Recall skipped'), '401': commonErrors['401'] },
      },
    },
    '/api/progress/review-queue': {
      get: {
        tags: ['Progress'],
        summary: 'Get problems due for review',
        security: ownerSec,
        responses: { '200': jsonResponse('Review queue'), '401': commonErrors['401'] },
      },
    },
    '/api/progress/practice-next': {
      get: {
        tags: ['Progress'],
        summary: 'Get recommended next practice problems',
        security: ownerSec,
        responses: { '200': jsonResponse('Next practice recommendations'), '401': commonErrors['401'] },
      },
    },
    '/api/progress/activity': {
      get: {
        tags: ['Progress'],
        summary: 'Get activity heatmap data',
        security: ownerSec,
        responses: { '200': jsonResponse('Activity heatmap'), '401': commonErrors['401'] },
      },
    },
    '/api/progress/execution-times': {
      get: {
        tags: ['Progress'],
        summary: 'Get historical execution times',
        security: ownerSec,
        responses: { '200': jsonResponse('Execution time stats'), '401': commonErrors['401'] },
      },
    },
    '/api/progress/dismiss-banner/{milestone}': {
      put: {
        tags: ['Progress'],
        summary: 'Dismiss backup reminder banner for a milestone',
        security: ownerSec,
        parameters: [pathParam('milestone', 'Milestone count')],
        responses: { '200': jsonResponse('Banner dismissed'), '401': commonErrors['401'] },
      },
    },
    '/api/progress/import': {
      post: {
        tags: ['Progress'],
        summary: 'Import progress backup JSON (up to 16MB)',
        security: ownerSec,
        requestBody: jsonBody('ImportProgressRequest'),
        responses: {
          '200': jsonResponse('Import result'),
          '400': commonErrors['400'],
          '401': commonErrors['401'],
        },
      },
    },
    '/api/progress/export': {
      get: {
        tags: ['Progress'],
        summary: 'Export progress backup JSON',
        security: ownerSec,
        responses: { '200': jsonResponse('Exported progress backup'), '401': commonErrors['401'] },
      },
    },

    // Submissions
    '/api/submissions/{problemId}': {
      get: {
        tags: ['Submissions'],
        summary: 'List submissions for a problem',
        security: ownerSec,
        parameters: [pathParam('problemId', 'Problem ID')],
        responses: { '200': jsonResponse('Submission list'), '401': commonErrors['401'] },
      },
      post: {
        tags: ['Submissions'],
        summary: 'Create a submission for a problem',
        security: ownerSec,
        parameters: [pathParam('problemId', 'Problem ID')],
        requestBody: jsonBody('CreateSubmissionRequest'),
        responses: {
          '201': jsonResponse('Created submission'),
          '400': commonErrors['400'],
          '401': commonErrors['401'],
        },
      },
    },
    '/api/submissions/{problemId}/distribution': {
      get: {
        tags: ['Submissions'],
        summary: 'Get runtime and memory distribution percentiles for a problem',
        security: ownerSec,
        parameters: [pathParam('problemId', 'Problem ID')],
        responses: { '200': jsonResponse('Distribution data'), '401': commonErrors['401'] },
      },
    },
    '/api/submissions/{problemId}/{submissionId}': {
      get: {
        tags: ['Submissions'],
        summary: 'Get a single submission',
        security: ownerSec,
        parameters: [
          pathParam('problemId', 'Problem ID'),
          pathParam('submissionId', 'Submission ID'),
        ],
        responses: {
          '200': jsonResponse('Submission detail'),
          '404': errorResponse('Submission not found'),
        },
      },
    },
    '/api/submissions/{problemId}/{submissionId}/reflection': {
      patch: {
        tags: ['Submissions'],
        summary: 'Save post-solve reflection metadata on a submission',
        security: ownerSec,
        parameters: [
          pathParam('problemId', 'Problem ID'),
          pathParam('submissionId', 'Submission ID'),
        ],
        requestBody: jsonBody('SubmissionReflectionRequest'),
        responses: {
          '200': jsonResponse('Updated submission'),
          '400': commonErrors['400'],
          '404': errorResponse('Submission not found'),
        },
      },
    },
    '/api/submissions/{problemId}/{submissionId}/complexity': {
      patch: {
        tags: ['Submissions'],
        summary: 'Grade and save user-selected Big-O complexity on a submission',
        security: ownerSec,
        parameters: [
          pathParam('problemId', 'Problem ID'),
          pathParam('submissionId', 'Submission ID'),
        ],
        requestBody: jsonBody('SubmissionComplexityRequest'),
        responses: {
          '200': jsonResponse('Complexity grading result'),
          '400': commonErrors['400'],
          '404': errorResponse('Submission not found'),
        },
      },
    },

    // Telemetry
    '/api/telemetry/dashboard': {
      get: {
        tags: ['Telemetry'],
        summary: 'Get telemetry analytics dashboard',
        security: ownerSec,
        responses: { '200': jsonResponse('Telemetry dashboard'), '401': commonErrors['401'] },
      },
    },
    '/api/telemetry/problems/{problemId}': {
      get: {
        tags: ['Telemetry'],
        summary: 'Get telemetry stats for a specific problem',
        security: ownerSec,
        parameters: [pathParam('problemId', 'Problem ID')],
        responses: { '200': jsonResponse('Problem telemetry stats'), '401': commonErrors['401'] },
      },
    },
    '/api/telemetry/sessions/{sessionId}': {
      put: {
        tags: ['Telemetry'],
        summary: 'Upsert a coding session telemetry snapshot',
        security: ownerSec,
        parameters: [pathParam('sessionId', 'Client-generated session ID')],
        requestBody: jsonBody('UpsertCodingSessionRequest'),
        responses: {
          '200': jsonResponse('Upserted session'),
          '400': commonErrors['400'],
          '401': commonErrors['401'],
        },
      },
      post: {
        tags: ['Telemetry'],
        summary: 'Upsert a coding session telemetry snapshot (sendBeacon alias)',
        security: ownerSec,
        parameters: [pathParam('sessionId', 'Client-generated session ID')],
        requestBody: jsonBody('UpsertCodingSessionRequest'),
        responses: {
          '200': jsonResponse('Upserted session'),
          '400': commonErrors['400'],
          '401': commonErrors['401'],
        },
      },
    },

    // Mock sessions
    '/api/mock-sessions': {
      get: {
        tags: ['Mock Sessions'],
        summary: 'List mock interview and OA sessions',
        security: ownerSec,
        responses: { '200': jsonResponse('Mock sessions list'), '401': commonErrors['401'] },
      },
      post: {
        tags: ['Mock Sessions'],
        summary: 'Start a new mock interview or OA session',
        security: ownerSec,
        requestBody: jsonBody('StartMockSessionRequest'),
        responses: {
          '201': jsonResponse('Created mock session'),
          '400': commonErrors['400'],
          '401': commonErrors['401'],
        },
      },
    },
    '/api/mock-sessions/active': {
      get: {
        tags: ['Mock Sessions'],
        summary: 'Get the currently active mock session',
        security: ownerSec,
        responses: { '200': jsonResponse('Active mock session or null'), '401': commonErrors['401'] },
      },
    },
    '/api/mock-sessions/{sessionId}': {
      get: {
        tags: ['Mock Sessions'],
        summary: 'Get a mock session by ID',
        security: ownerSec,
        parameters: [pathParam('sessionId', 'Mock session ID')],
        responses: {
          '200': jsonResponse('Mock session details'),
          '404': errorResponse('Session not found'),
        },
      },
    },
    '/api/mock-sessions/{sessionId}/checkpoint': {
      patch: {
        tags: ['Mock Sessions'],
        summary: 'Checkpoint problem progress during an active mock session',
        security: ownerSec,
        parameters: [pathParam('sessionId', 'Mock session ID')],
        requestBody: jsonBody('CheckpointMockSessionRequest'),
        responses: {
          '200': jsonResponse('Checkpointed mock session'),
          '400': commonErrors['400'],
          '404': errorResponse('Session not found'),
        },
      },
    },
    '/api/mock-sessions/{sessionId}/submit': {
      post: {
        tags: ['Mock Sessions'],
        summary: 'Submit and score a mock session',
        security: ownerSec,
        parameters: [pathParam('sessionId', 'Mock session ID')],
        requestBody: jsonBody('SubmitMockSessionRequest'),
        responses: {
          '200': jsonResponse('Completed mock session and scorecard'),
          '400': commonErrors['400'],
          '404': errorResponse('Session not found'),
        },
      },
    },
    '/api/mock-sessions/{sessionId}/abandon': {
      post: {
        tags: ['Mock Sessions'],
        summary: 'Abandon an active mock session',
        security: ownerSec,
        parameters: [pathParam('sessionId', 'Mock session ID')],
        responses: {
          '200': jsonResponse('Abandoned mock session'),
          '404': errorResponse('Session not found'),
        },
      },
    },

    // Custom study plans
    '/api/study-plans/custom': {
      get: {
        tags: ['Study Plans'],
        summary: 'List custom target study plans',
        security: ownerSec,
        responses: { '200': jsonResponse('Study plans list'), '401': commonErrors['401'] },
      },
      post: {
        tags: ['Study Plans'],
        summary: 'Create a custom target study plan',
        security: ownerSec,
        requestBody: jsonBody('CreateTargetStudyPlanRequest'),
        responses: {
          '201': jsonResponse('Created study plan'),
          '400': commonErrors['400'],
          '401': commonErrors['401'],
        },
      },
    },
    '/api/study-plans/custom/active': {
      get: {
        tags: ['Study Plans'],
        summary: 'Get the currently active custom study plan',
        security: ownerSec,
        responses: { '200': jsonResponse('Active study plan or null'), '401': commonErrors['401'] },
      },
    },
    '/api/study-plans/custom/active/rebalance': {
      post: {
        tags: ['Study Plans'],
        summary: 'Rebalance the active custom study plan',
        security: ownerSec,
        requestBody: jsonBody('RebalanceTargetStudyPlanRequest', false),
        responses: { '200': jsonResponse('Rebalanced study plan'), '401': commonErrors['401'] },
      },
    },
    '/api/study-plans/custom/{planId}': {
      get: {
        tags: ['Study Plans'],
        summary: 'Get a custom study plan by ID',
        security: ownerSec,
        parameters: [pathParam('planId', 'Study plan ID')],
        responses: {
          '200': jsonResponse('Study plan details'),
          '404': errorResponse('Plan not found'),
        },
      },
      patch: {
        tags: ['Study Plans'],
        summary: 'Update a custom study plan',
        security: ownerSec,
        parameters: [pathParam('planId', 'Study plan ID')],
        requestBody: jsonBody('UpdateTargetStudyPlanRequest'),
        responses: {
          '200': jsonResponse('Updated study plan'),
          '400': commonErrors['400'],
          '404': errorResponse('Plan not found'),
        },
      },
      delete: {
        tags: ['Study Plans'],
        summary: 'Archive a custom study plan',
        security: ownerSec,
        parameters: [pathParam('planId', 'Study plan ID')],
        responses: {
          '200': jsonResponse('Archived study plan'),
          '404': errorResponse('Plan not found'),
        },
      },
    },
    '/api/study-plans/custom/{planId}/rebalance': {
      post: {
        tags: ['Study Plans'],
        summary: 'Rebalance a specific custom study plan',
        security: ownerSec,
        parameters: [pathParam('planId', 'Study plan ID')],
        requestBody: jsonBody('RebalanceTargetStudyPlanRequest', false),
        responses: {
          '200': jsonResponse('Rebalanced study plan'),
          '404': errorResponse('Plan not found'),
        },
      },
    },

    // Behavioral stories
    '/api/behavioral-stories': {
      get: {
        tags: ['Behavioral Stories'],
        summary: 'List all behavioral STAR stories with vault summary',
        security: ownerSec,
        responses: { '200': jsonResponse('Behavioral stories response'), '401': commonErrors['401'] },
      },
      post: {
        tags: ['Behavioral Stories'],
        summary: 'Create a behavioral STAR story',
        security: ownerSec,
        requestBody: jsonBody('CreateBehavioralStoryRequest'),
        responses: {
          '201': jsonResponse('Created story'),
          '400': commonErrors['400'],
          '401': commonErrors['401'],
        },
      },
    },
    '/api/behavioral-stories/recall-queue': {
      get: {
        tags: ['Behavioral Stories'],
        summary: 'Get behavioral stories due for recall practice',
        security: ownerSec,
        responses: { '200': jsonResponse('Recall queue'), '401': commonErrors['401'] },
      },
    },
    '/api/behavioral-stories/{storyId}': {
      get: {
        tags: ['Behavioral Stories'],
        summary: 'Get a behavioral story by ID',
        security: ownerSec,
        parameters: [pathParam('storyId', 'Behavioral story ID')],
        responses: {
          '200': jsonResponse('Behavioral story'),
          '404': errorResponse('Story not found'),
        },
      },
      patch: {
        tags: ['Behavioral Stories'],
        summary: 'Update a behavioral story',
        security: ownerSec,
        parameters: [pathParam('storyId', 'Behavioral story ID')],
        requestBody: jsonBody('UpdateBehavioralStoryRequest'),
        responses: {
          '200': jsonResponse('Updated story'),
          '400': commonErrors['400'],
          '404': errorResponse('Story not found'),
        },
      },
      delete: {
        tags: ['Behavioral Stories'],
        summary: 'Delete a behavioral story',
        security: ownerSec,
        parameters: [pathParam('storyId', 'Behavioral story ID')],
        responses: { '200': jsonResponse('Deleted'), '404': errorResponse('Story not found') },
      },
    },
    '/api/behavioral-stories/{storyId}/practice': {
      post: {
        tags: ['Behavioral Stories'],
        summary: 'Record recall practice outcome for a behavioral story',
        security: ownerSec,
        parameters: [pathParam('storyId', 'Behavioral story ID')],
        requestBody: jsonBody('PracticeBehavioralStoryRequest'),
        responses: {
          '200': jsonResponse('Updated story and next review date'),
          '400': commonErrors['400'],
          '404': errorResponse('Story not found'),
        },
      },
    },

    // AI
    '/api/ai/status': {
      get: {
        tags: ['AI'],
        summary: 'Check AI provider configuration and reachability',
        security: ownerSec,
        responses: {
          '200': jsonResponse('AI provider status', schemaRef('AiStatusResponse')),
          '401': commonErrors['401'],
        },
      },
    },
    '/api/ai/socratic': {
      post: {
        tags: ['AI'],
        summary: 'Request a Socratic hint without revealing full solutions',
        security: ownerSec,
        requestBody: jsonBody('SocraticRequest'),
        responses: {
          '200': jsonResponse('Socratic mentor reply', schemaRef('SocraticResponse')),
          '400': commonErrors['400'],
          '401': commonErrors['401'],
        },
      },
    },
    '/api/ai/pitch-grade': {
      post: {
        tags: ['AI'],
        summary: 'Grade a spoken/written approach pitch',
        security: ownerSec,
        requestBody: jsonBody('PitchGradeRequest'),
        responses: {
          '200': jsonResponse('Pitch grading feedback', schemaRef('PitchGradeResponse')),
          '400': commonErrors['400'],
          '401': commonErrors['401'],
        },
      },
    },
    '/api/ai/code-review': {
      post: {
        tags: ['AI'],
        summary: 'Run an AI code review on a solution',
        security: ownerSec,
        requestBody: jsonBody('CodeReviewRequest'),
        responses: {
          '200': jsonResponse('Code review feedback', schemaRef('CodeReviewResponse')),
          '400': commonErrors['400'],
          '401': commonErrors['401'],
        },
      },
    },

    // Notes
    '/api/notes': {
      get: {
        tags: ['Notes'],
        summary: 'List all saved problem notes',
        security: ownerSec,
        responses: { '200': jsonResponse('Notes list'), '401': commonErrors['401'] },
      },
    },
    '/api/notes/{problemId}': {
      get: {
        tags: ['Notes'],
        summary: 'Get note for a problem',
        security: ownerSec,
        parameters: [pathParam('problemId', 'Problem ID')],
        responses: { '200': jsonResponse('Problem note'), '401': commonErrors['401'] },
      },
      put: {
        tags: ['Notes'],
        summary: 'Save or update note for a problem',
        security: ownerSec,
        parameters: [pathParam('problemId', 'Problem ID')],
        requestBody: jsonBody('SaveNoteRequest'),
        responses: {
          '200': jsonResponse('Saved note'),
          '400': commonErrors['400'],
          '401': commonErrors['401'],
        },
      },
      delete: {
        tags: ['Notes'],
        summary: 'Delete note for a problem',
        security: ownerSec,
        parameters: [pathParam('problemId', 'Problem ID')],
        responses: { '200': jsonResponse('Deleted'), '401': commonErrors['401'] },
      },
    },

    // Study lists
    '/api/lists': {
      get: {
        tags: ['Study Lists'],
        summary: 'List all custom study lists and bookmarks',
        security: ownerSec,
        responses: { '200': jsonResponse('Study lists'), '401': commonErrors['401'] },
      },
      post: {
        tags: ['Study Lists'],
        summary: 'Create a study list',
        security: ownerSec,
        requestBody: jsonBody('CreateStudyListRequest'),
        responses: {
          '201': jsonResponse('Created study list'),
          '400': commonErrors['400'],
          '401': commonErrors['401'],
        },
      },
    },
    '/api/lists/bookmarks/toggle': {
      post: {
        tags: ['Study Lists'],
        summary: 'Toggle bookmark status for a problem',
        security: ownerSec,
        requestBody: jsonBody('ModifyListProblemRequest'),
        responses: {
          '200': jsonResponse('Updated bookmarks list'),
          '400': commonErrors['400'],
          '401': commonErrors['401'],
        },
      },
    },
    '/api/lists/{id}': {
      get: {
        tags: ['Study Lists'],
        summary: 'Get a study list with problem summaries',
        security: ownerSec,
        parameters: [pathParam('id', 'Study list ID')],
        responses: { '200': jsonResponse('Study list detail'), '404': errorResponse('List not found') },
      },
      patch: {
        tags: ['Study Lists'],
        summary: 'Update a study list',
        security: ownerSec,
        parameters: [pathParam('id', 'Study list ID')],
        requestBody: jsonBody('UpdateStudyListRequest'),
        responses: {
          '200': jsonResponse('Updated study list'),
          '400': commonErrors['400'],
          '404': errorResponse('List not found'),
        },
      },
      delete: {
        tags: ['Study Lists'],
        summary: 'Delete a study list',
        security: ownerSec,
        parameters: [pathParam('id', 'Study list ID')],
        responses: { '200': jsonResponse('Deleted'), '404': errorResponse('List not found') },
      },
    },
    '/api/lists/{id}/problems': {
      post: {
        tags: ['Study Lists'],
        summary: 'Add a problem to a study list',
        security: ownerSec,
        parameters: [pathParam('id', 'Study list ID')],
        requestBody: jsonBody('ModifyListProblemRequest'),
        responses: {
          '200': jsonResponse('Updated study list'),
          '400': commonErrors['400'],
          '404': errorResponse('List not found'),
        },
      },
    },
    '/api/lists/{id}/problems/{problemId}': {
      delete: {
        tags: ['Study Lists'],
        summary: 'Remove a problem from a study list',
        security: ownerSec,
        parameters: [pathParam('id', 'Study list ID'), pathParam('problemId', 'Problem ID')],
        responses: {
          '200': jsonResponse('Updated study list'),
          '404': errorResponse('List not found'),
        },
      },
    },

    // Articles
    '/api/articles': {
      get: {
        tags: ['Articles'],
        summary: 'List engineering articles with filters and pagination',
        security: ownerSec,
        parameters: queryParamsFromSchema(articleQuerySchema),
        responses: { '200': jsonResponse('Articles list'), '401': commonErrors['401'] },
      },
    },
    '/api/articles/stats': {
      get: {
        tags: ['Articles'],
        summary: 'Get article reading and quiz statistics',
        security: ownerSec,
        responses: { '200': jsonResponse('Article statistics'), '401': commonErrors['401'] },
      },
    },
    '/api/articles/daily': {
      get: {
        tags: ['Articles'],
        summary: 'Get the daily recommended engineering article',
        security: ownerSec,
        responses: { '200': jsonResponse('Daily article'), '401': commonErrors['401'] },
      },
    },
    '/api/articles/{id}': {
      get: {
        tags: ['Articles'],
        summary: 'Get an article by ID',
        security: ownerSec,
        parameters: [pathParam('id', 'Article ID')],
        responses: { '200': jsonResponse('Article detail'), '404': errorResponse('Article not found') },
      },
    },
    '/api/articles/complete/{id}': {
      post: {
        tags: ['Articles'],
        summary: 'Mark an article as read/completed',
        security: ownerSec,
        parameters: [pathParam('id', 'Article ID')],
        responses: { '200': jsonResponse('Updated reading progress'), '401': commonErrors['401'] },
      },
    },
    '/api/articles/bookmark/{id}': {
      post: {
        tags: ['Articles'],
        summary: 'Toggle bookmark status for an article',
        security: ownerSec,
        parameters: [pathParam('id', 'Article ID')],
        responses: { '200': jsonResponse('Updated bookmark status'), '401': commonErrors['401'] },
      },
    },
    '/api/articles/notes/{id}': {
      post: {
        tags: ['Articles'],
        summary: 'Save notes for an article',
        security: ownerSec,
        parameters: [pathParam('id', 'Article ID')],
        requestBody: jsonBody('ArticleNoteRequest'),
        responses: {
          '200': jsonResponse('Saved article note'),
          '400': commonErrors['400'],
          '401': commonErrors['401'],
        },
      },
    },
    '/api/articles/quiz/{id}': {
      post: {
        tags: ['Articles'],
        summary: 'Submit answers for an article knowledge check quiz',
        security: ownerSec,
        parameters: [pathParam('id', 'Article ID')],
        requestBody: jsonBody('ArticleQuizSubmissionRequest'),
        responses: {
          '200': jsonResponse('Quiz grading results'),
          '400': commonErrors['400'],
          '401': commonErrors['401'],
        },
      },
    },

    // Daily
    '/api/daily': {
      get: {
        tags: ['Daily'],
        summary: 'Get today’s daily challenge',
        security: ownerSec,
        responses: { '200': jsonResponse('Daily challenge'), '401': commonErrors['401'] },
      },
    },
    '/api/daily/retention': {
      get: {
        tags: ['Daily'],
        summary: 'Get spaced-repetition retention summary and queue',
        security: ownerSec,
        responses: { '200': jsonResponse('Retention summary'), '401': commonErrors['401'] },
      },
    },
    '/api/daily/complete': {
      post: {
        tags: ['Daily'],
        summary: 'Mark today’s daily challenge as complete',
        security: ownerSec,
        responses: { '200': jsonResponse('Updated daily streak'), '401': commonErrors['401'] },
      },
    },

    // Visits
    '/api/visits/stats': {
      get: {
        tags: ['Visits'],
        summary: 'Get problem visit statistics',
        security: ownerSec,
        responses: { '200': jsonResponse('Visit stats'), '401': commonErrors['401'] },
      },
    },
    '/api/visits/{problemId}': {
      post: {
        tags: ['Visits'],
        summary: 'Record a visit to a problem',
        security: ownerSec,
        parameters: [pathParam('problemId', 'Problem ID')],
        responses: { '200': jsonResponse('Visit recorded'), '401': commonErrors['401'] },
      },
    },
  }

  return {
    openapi: '3.0.3',
    info: {
      title: 'JS Loop & Iteration Mastery API',
      version: '1.0.0',
      description:
        'OpenAPI 3.0.3 specification generated directly from Zod v4 schemas via z.toJSONSchema().',
    },
    servers: [{ url: 'http://localhost:3001', description: 'Local development server' }],
    tags: [
      { name: 'System', description: 'Health checks and runtime metrics' },
      { name: 'Auth', description: 'Owner session cookie authentication' },
      { name: 'Tracker', description: 'Device pairing endpoints' },
      { name: 'Problems', description: 'Problem catalog, patterns, playbooks, and evaluation' },
      { name: 'Admin', description: 'Administrative problem management endpoints' },
      { name: 'Progress', description: 'Solved state, streaks, review queue, and backups' },
      { name: 'Submissions', description: 'Code submissions, percentiles, reflection, complexity' },
      { name: 'Telemetry', description: 'Coding session telemetry and analytics' },
      { name: 'Mock Sessions', description: 'Timed mock interviews and online assessments' },
      { name: 'Study Plans', description: 'Custom target study plans and rebalancing' },
      { name: 'Behavioral Stories', description: 'STAR story bank and spaced recall' },
      { name: 'AI', description: 'Socratic mentor, pitch grader, and code review' },
      { name: 'Notes', description: 'Per-problem personal notes' },
      { name: 'Study Lists', description: 'Custom study lists and bookmarks' },
      { name: 'Articles', description: 'Engineering articles, notes, and quizzes' },
      { name: 'Daily', description: 'Daily challenge and retention queue' },
      { name: 'Visits', description: 'Problem visit tracking' },
    ],
    paths,
    components: {
      securitySchemes: {
        ownerCookie: {
          type: 'apiKey',
          in: 'cookie',
          name: 'yeetcode_session',
          description: 'Signed HttpOnly owner session cookie issued by POST /api/owner-session',
        },
        adminBearer: {
          type: 'http',
          scheme: 'bearer',
          description: 'Admin bearer token configured via ADMIN_TOKEN',
        },
      },
      schemas,
    },
  }
}
