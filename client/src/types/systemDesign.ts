export type RadioStageKey = 'R' | 'A' | 'D' | 'I' | 'O'

export interface RadioComponentNode {
  readonly name: string
  readonly responsibility: string
  readonly layer: 'UI' | 'State' | 'Network' | 'Storage'
}

export interface RadioArchitectureDecision {
  readonly decision: string
  readonly choice: string
  readonly rationale: string
  readonly tradeoff: string
}

export interface RadioDataEntity {
  readonly name: string
  readonly fields: readonly string[]
  readonly source: 'Server' | 'Client' | 'Derived'
}

export interface RadioInterfaceEndpoint {
  readonly protocol: 'REST' | 'GraphQL' | 'WebSocket' | 'SSE' | 'Client API'
  readonly name: string
  readonly request: string
  readonly response: string
  readonly notes: string
}

export interface RadioOptimizationItem {
  readonly category: 'Performance' | 'Accessibility' | 'Network' | 'UX & Resilience'
  readonly title: string
  readonly technique: string
  readonly impact: string
}

export interface RadioChecklistItem {
  readonly id: string
  readonly stage: RadioStageKey
  readonly prompt: string
}

export interface RadioTradeoffQuestion {
  readonly id: string
  readonly stage: RadioStageKey
  readonly question: string
  readonly options: readonly string[]
  readonly correctIndex: number
  readonly explanation: string
}

export interface RadioPlaybook {
  readonly id: string
  readonly title: string
  readonly subtitle: string
  readonly difficulty: 'Intermediate' | 'Advanced'
  readonly estimatedMinutes: number
  readonly companies: readonly string[]
  readonly tags: readonly string[]
  readonly summary: string
  readonly accentColor: string
  readonly relatedUiProblemId?: string
  readonly radio: {
    readonly requirements: {
      readonly summary: string
      readonly functional: readonly string[]
      readonly nonFunctional: readonly string[]
      readonly outOfScope: readonly string[]
      readonly clarifyingQuestions: readonly string[]
    }
    readonly architecture: {
      readonly summary: string
      readonly diagramAscii: string
      readonly components: readonly RadioComponentNode[]
      readonly keyDecisions: readonly RadioArchitectureDecision[]
    }
    readonly dataModel: {
      readonly summary: string
      readonly entities: readonly RadioDataEntity[]
      readonly normalizedExample: string
      readonly cachingStrategy: string
    }
    readonly interface: {
      readonly summary: string
      readonly endpoints: readonly RadioInterfaceEndpoint[]
      readonly componentProps: string
    }
    readonly optimizations: {
      readonly summary: string
      readonly items: readonly RadioOptimizationItem[]
    }
  }
  readonly checklist: readonly RadioChecklistItem[]
  readonly tradeoffQuiz: readonly RadioTradeoffQuestion[]
}
