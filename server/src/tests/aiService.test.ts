import { describe, it, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import {
  askSocraticCoach,
  getAiStatus,
  gradeApproachPitch,
  reviewAcceptedCode,
  sanitizeSocraticOutput,
} from '../services/aiService'
import {
  AiProviderSchema,
  CodeReviewRequestSchema,
  PitchGradeRequestSchema,
  SocraticRequestSchema,
} from '../types/schemas/aiSchemas'
import { Owner, invalidateOwnerSessionKeyCache } from '../models/Owner'

const ENV_KEYS = [
  'OLLAMA_BASE_URL',
  'OLLAMA_MODEL',
  'GEMINI_API_KEY',
  'GEMINI_MODEL',
  'AI_TIMEOUT_MS',
] as const

const makeJsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })

describe('AI Service & Socratic Guardrails', () => {
  const originalFetch = globalThis.fetch
  const savedEnv: Record<string, string | undefined> = {}

  beforeEach(() => {
    for (const key of ENV_KEYS) {
      savedEnv[key] = process.env[key]
      delete process.env[key]
    }
    process.env.OLLAMA_BASE_URL = 'http://192.168.0.34:11434'
    process.env.OLLAMA_MODEL = 'qwen2.5-coder:7b'
    process.env.AI_TIMEOUT_MS = '2000'
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
    for (const key of ENV_KEYS) {
      if (savedEnv[key] === undefined) delete process.env[key]
      else process.env[key] = savedEnv[key]
    }
  })

  it('blocks fenced full-solution code dumps and replaces with Socratic nudges', async () => {
    const codeDump = [
      'Here is the complete solution:',
      '```javascript',
      'function twoSum(nums, target) {',
      '  const seen = new Map();',
      '  for (let i = 0; i < nums.length; i++) {',
      '    const need = target - nums[i];',
      '    if (seen.has(need)) return [seen.get(need), i];',
      '    seen.set(nums[i], i);',
      '  }',
      '  return [];',
      '}',
      '```',
    ].join('\n')

    globalThis.fetch = async () =>
      makeJsonResponse({ message: { content: codeDump } })

    const res = await askSocraticCoach({
      problemId: 'two-sum',
      problemTitle: 'Two Sum',
      patternTag: 'Hash Map',
      userMessage: 'Just give me the answer',
      history: [],
      hintLevel: 2,
      provider: 'ollama',
    })

    assert.equal(res.provider, 'ollama')
    assert.equal(res.fallback, false)
    assert.equal(res.guardrailTriggered, true)
    assert.equal(res.reply.includes('function twoSum'), false)
    assert.equal(res.reply.includes('```'), false)
    assert.ok(res.followUpQuestion.includes('?'))
  })

  it('blocks unfenced multi-line function dumps in sanitizeSocraticOutput', () => {
    const unfenced = [
      'const solve = (nums) => {',
      '  let total = 0;',
      '  for (let i = 0; i < nums.length; i++) {',
      '    total += nums[i];',
      '  }',
      '  return total;',
      '};',
    ].join('\n')

    const sanitized = sanitizeSocraticOutput(unfenced, 1, 'Accumulator')
    assert.equal(sanitized.guardrailTriggered, true)
    assert.equal(sanitized.reply.includes('for (let i'), false)
    assert.ok(sanitized.followUpQuestion.endsWith('?'))
  })

  it('preserves pure Socratic prose without triggering the guardrail', () => {
    const pure =
      'Think about what value you need to find for the current element as you scan left to right. Could storing past values help answer that in O(1)?'
    const sanitized = sanitizeSocraticOutput(pure, 1, 'Hash Map')
    assert.equal(sanitized.guardrailTriggered, false)
    assert.equal(sanitized.reply, pure)
    assert.ok(sanitized.followUpQuestion.endsWith('?'))
  })

  it('grades an approach pitch with structured JSON from Ollama', async () => {
    const llmPayload = {
      clarityScore: 8,
      summary: 'Strong O(n) single-pass plan with clear lookup invariant.',
      strengths: ['Names Hash Map lookup clearly', 'States time and space complexity'],
      potentialFlaws: ['Does not mention duplicate value behavior'],
      clarifyingQuestion: 'What happens if the same element appears twice and sums to target?',
      suggestedNextStep: 'Walk through [3, 3] with target 6 before coding.',
    }

    globalThis.fetch = async (input) => {
      assert.ok(String(input).endsWith('/api/chat'))
      return makeJsonResponse({ message: { content: JSON.stringify(llmPayload) } })
    }

    const res = await gradeApproachPitch({
      problemId: 'two-sum',
      problemTitle: 'Two Sum',
      optimalTimeComplexity: 'O(n)',
      pitch: 'I will scan once with a Map storing value to index, checking target - num in O(1).',
      provider: 'ollama',
    })

    assert.equal(res.provider, 'ollama')
    assert.equal(res.model, 'qwen2.5-coder:7b')
    assert.equal(res.fallback, false)
    assert.equal(res.clarityScore, 8)
    assert.deepEqual(res.strengths, llmPayload.strengths)
    assert.deepEqual(res.potentialFlaws, llmPayload.potentialFlaws)
    assert.equal(res.clarifyingQuestion, llmPayload.clarifyingQuestion)
  })

  it('handles malformed and schema-invalid LLM JSON gracefully during pitch grading', async () => {
    globalThis.fetch = async () =>
      makeJsonResponse({ message: { content: 'Not JSON at all {broken' } })

    const malformed = await gradeApproachPitch({
      problemId: 'two-sum',
      pitch: 'I will use a Map to track seen values in O(n) time and return matching indices.',
      provider: 'ollama',
    })

    assert.equal(malformed.provider, 'fallback')
    assert.equal(malformed.fallback, true)
    assert.ok(malformed.clarityScore >= 1 && malformed.clarityScore <= 10)
    assert.ok(malformed.fallbackReason?.toLowerCase().includes('malformed'))

    globalThis.fetch = async () =>
      makeJsonResponse({ message: { content: JSON.stringify({ clarityScore: 99, strengths: [] }) } })

    const invalidShape = await gradeApproachPitch({
      problemId: 'two-sum',
      pitch: 'I will use two pointers on a sorted array and check empty input edge cases.',
      provider: 'ollama',
    })

    assert.equal(invalidShape.provider, 'fallback')
    assert.equal(invalidShape.fallback, true)
    assert.ok(invalidShape.strengths.length >= 1)
  })

  it('returns structured post-solve code review from Gemini and routes API key via header', async () => {
    process.env.GEMINI_API_KEY = 'super-secret-gemini-key-123'
    process.env.GEMINI_MODEL = 'gemini-2.5-flash'

    const reviewPayload = {
      overallSummary: 'Clean linear solution using a Map with solid readability.',
      readabilityScore: 9,
      readabilityNotes: ['Clear control flow with early return on match.'],
      variableNaming: ['`seen` and `complement` clearly communicate intent.'],
      missedEdgeCases: ['Confirm behavior when no pair exists.'],
      bigOTradeoffs: {
        estimatedTime: 'O(n)',
        estimatedSpace: 'O(n)',
        assessment: 'Matches optimal linear time using linear auxiliary space.',
      },
      concreteImprovements: ['Add a brief guard if input validation is required by caller.'],
    }

    let capturedUrl = ''
    let capturedKeyHeader: string | null = null

    globalThis.fetch = async (input, init) => {
      capturedUrl = String(input)
      const headers = new Headers(init?.headers)
      capturedKeyHeader = headers.get('x-goog-api-key')
      return makeJsonResponse({
        candidates: [
          {
            content: {
              parts: [{ text: JSON.stringify(reviewPayload) }],
            },
          },
        ],
      })
    }

    const res = await reviewAcceptedCode({
      problemId: 'two-sum',
      problemTitle: 'Two Sum',
      code: 'function twoSum(nums, target) { return []; }',
      accepted: true,
      executionTimeMs: 1.4,
      memoryUsageMb: 42.1,
      provider: 'gemini',
    })

    assert.equal(capturedUrl.includes('super-secret-gemini-key-123'), false)
    assert.equal(capturedKeyHeader, 'super-secret-gemini-key-123')
    assert.equal(res.provider, 'gemini')
    assert.equal(res.model, 'gemini-2.5-flash')
    assert.equal(res.fallback, false)
    assert.equal(res.readabilityScore, 9)
    assert.equal(res.bigOTradeoffs.estimatedTime, 'O(n)')
  })

  it('auto-routes Ollama -> Gemini failover, and falls back deterministically when offline or timed out', async () => {
    process.env.GEMINI_API_KEY = 'fallback-gemini-key'
    const calls: string[] = []

    globalThis.fetch = async (input) => {
      const url = String(input)
      calls.push(url)
      if (url.includes('192.168.0.34:11434')) {
        throw new Error('ECONNREFUSED')
      }
      return makeJsonResponse({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: 'What invariant stays true before each loop iteration? Can you trace it on [1, 2]?',
                },
              ],
            },
          },
        ],
      })
    }

    const failoverRes = await askSocraticCoach({
      problemId: 'valid-anagram',
      userMessage: 'How should I start?',
      history: [],
      hintLevel: 1,
      provider: 'auto',
    })

    assert.equal(calls.length, 2)
    assert.ok(calls[0]?.includes('192.168.0.34:11434'))
    assert.ok(calls[1]?.includes('generativelanguage.googleapis.com'))
    assert.equal(failoverRes.provider, 'gemini')
    assert.equal(failoverRes.fallback, false)

    // Now test timeout + no Gemini key => deterministic fallback
    delete process.env.GEMINI_API_KEY
    process.env.AI_TIMEOUT_MS = '250'
    globalThis.fetch = async (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          const err = new Error('aborted')
          err.name = 'AbortError'
          reject(err)
        })
      })

    const timeoutReview = await reviewAcceptedCode({
      problemId: 'pair-sum',
      code: 'function pair(a) { var x = 1; for (let i = 0; i < a.length; i++) { for (let j = 0; j < a.length; j++) { if (a[i] == a[j]) return x; } } }',
      accepted: true,
      optimalTimeComplexity: 'O(n)',
      provider: 'auto',
    })

    assert.equal(timeoutReview.provider, 'fallback')
    assert.equal(timeoutReview.fallback, true)
    assert.equal(timeoutReview.model, null)
    assert.ok(timeoutReview.bigOTradeoffs.estimatedTime.includes('O(n²)'))
    assert.ok(timeoutReview.readabilityNotes.some((n) => n.includes('var')))
    assert.ok(timeoutReview.variableNaming.some((n) => n.includes('x')))
  })

  it('does not leak GEMINI_API_KEY in getAiStatus and checks provider reachability', async () => {
    process.env.GEMINI_API_KEY = 'do-not-expose-me'
    globalThis.fetch = async () => makeJsonResponse({ models: [] }, 200)

    const status = await getAiStatus()
    assert.equal(status.defaultProvider, 'ollama')
    assert.equal(status.providers.ollama.reachable, true)
    assert.equal(status.providers.gemini.configured, true)
    assert.equal(status.socraticGuardrailsEnabled, true)
    assert.equal(JSON.stringify(status).includes('do-not-expose-me'), false)

    globalThis.fetch = async () => {
      throw new Error('offline')
    }
    delete process.env.GEMINI_API_KEY
    const offlineStatus = await getAiStatus()
    assert.equal(offlineStatus.defaultProvider, 'fallback')
    assert.equal(offlineStatus.providers.ollama.reachable, false)
    assert.equal(offlineStatus.providers.gemini.configured, false)
  })

  it('enforces Zod schema validation edge cases', () => {
    assert.equal(AiProviderSchema.safeParse('auto').success, true)
    assert.equal(AiProviderSchema.safeParse('ollama').success, true)
    assert.equal(AiProviderSchema.safeParse('gemini').success, true)
    assert.equal(AiProviderSchema.safeParse('fallback').success, true)
    assert.equal(AiProviderSchema.safeParse('openai').success, false)

    assert.equal(
      SocraticRequestSchema.safeParse({
        problemId: 'two-sum',
        userMessage: '   ',
      }).success,
      false,
    )
    assert.equal(
      SocraticRequestSchema.safeParse({
        problemId: 'two-sum',
        userMessage: 'Hint please',
        hintLevel: 5,
      }).success,
      false,
    )
    assert.equal(
      SocraticRequestSchema.safeParse({
        problemId: 'two-sum',
        userMessage: 'Hint please',
        unexpectedField: true,
      }).success,
      false,
    )

    assert.equal(
      PitchGradeRequestSchema.safeParse({
        problemId: 'two-sum',
        pitch: 'short',
      }).success,
      false,
    )

    assert.equal(
      CodeReviewRequestSchema.safeParse({
        problemId: 'two-sum',
        code: '',
      }).success,
      false,
    )
    const validReview = CodeReviewRequestSchema.safeParse({
      problemId: 'two-sum',
      code: 'function f() { return 1 }',
    })
    assert.equal(validReview.success, true)
    if (validReview.success) {
      assert.equal(validReview.data.provider, 'auto')
      assert.equal(validReview.data.accepted, true)
    }
  })

  it('gates /api/ai/status behind ownerAuth', async (t) => {
    const prevUri = process.env.MONGODB_URI
    process.env.MONGODB_URI = prevUri || 'mongodb://127.0.0.1:27017/yeetcode_test'
    invalidateOwnerSessionKeyCache()

    const ownerMock = t.mock.method(Owner, 'findById', () => ({
      select: () => ({ lean: async () => ({ sessionKey: 'test-ai-owner-key' }) }),
    }) as unknown as ReturnType<typeof Owner.findById>)

    t.after(() => {
      if (prevUri === undefined) delete process.env.MONGODB_URI
      else process.env.MONGODB_URI = prevUri
      invalidateOwnerSessionKeyCache()
      ownerMock.mock.restore()
    })

    const { app } = await import('../app')
    const server = app.listen(0, '127.0.0.1')
    await once(server, 'listening')
    t.after(() => server.close())
    const port = (server.address() as AddressInfo).port

    const unauthStatus = await fetch(`http://127.0.0.1:${port}/api/ai/status`)
    assert.equal(unauthStatus.status, 401)

    const unauthSocratic = await fetch(`http://127.0.0.1:${port}/api/ai/socratic`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ problemId: 'two-sum', userMessage: 'help' }),
    })
    assert.equal(unauthSocratic.status, 401)
  })
})
