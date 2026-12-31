import React, { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  ArrowRight,
  Brain,
  CheckCircle2,
  ChevronRight,
  Flame,
  Layers,
  Lock,
  Sparkles,
  Unlock,
  Zap,
} from 'lucide-react'
import type {
  PatternFsrsHealth,
  PatternNodeId,
  PatternRoadmapData,
  PatternRoadmapNode,
} from '@/types/patternRoadmap'

interface PatternRoadmapDagProps {
  readonly roadmap: PatternRoadmapData
  readonly onStartDrill: (patternId?: PatternNodeId) => void
}

const NODE_WIDTH = 200
const NODE_HEIGHT = 114
const COL_CENTERS = [116, 338, 560] as const
const TIER_Y = [78, 232, 386, 540, 694, 848] as const
const CANVAS_WIDTH = 676
const CANVAS_HEIGHT = 932

const getNodeCoords = (node: PatternRoadmapNode): { cx: number; cy: number } => ({
  cx: COL_CENTERS[node.column] ?? COL_CENTERS[1],
  cy: TIER_Y[node.tier] ?? TIER_Y[0],
})

const getHealthMeta = (health: PatternFsrsHealth) => {
  switch (health.status) {
    case 'critical':
      return {
        label: health.averageRetrievability !== null ? `${health.averageRetrievability}% Recall` : 'Critical',
        badgeClass: 'border-accent-red/40 bg-accent-red/12 text-accent-red',
        dotClass: 'bg-accent-red',
      }
    case 'needs-review':
      return {
        label: health.averageRetrievability !== null ? `${health.averageRetrievability}% Recall` : 'Review Due',
        badgeClass: 'border-accent-amber/40 bg-accent-amber/12 text-accent-amber',
        dotClass: 'bg-accent-amber',
      }
    case 'healthy':
      return {
        label: health.averageRetrievability !== null ? `${health.averageRetrievability}% Recall` : 'Healthy',
        badgeClass: 'border-accent-green/40 bg-accent-green/12 text-accent-green',
        dotClass: 'bg-accent-green',
      }
    default:
      return {
        label: 'Unstarted',
        badgeClass: 'border-line bg-surface-muted/70 text-foreground-muted',
        dotClass: 'bg-foreground-muted/50',
      }
  }
}

const getDifficultyTone = (difficulty: string): string => {
  switch (difficulty) {
    case 'Beginner':
    case 'Easy':
      return 'text-accent-green border-accent-green/30 bg-accent-green/10'
    case 'Medium':
      return 'text-accent-amber border-accent-amber/30 bg-accent-amber/10'
    case 'Hard':
      return 'text-accent-red border-accent-red/30 bg-accent-red/10'
    default:
      return 'text-foreground-muted border-line bg-surface-muted/60'
  }
}

export const PatternRoadmapDag = ({
  roadmap,
  onStartDrill,
}: PatternRoadmapDagProps): React.JSX.Element => {
  const [selectedId, setSelectedId] = useState<PatternNodeId>('arrays-hashing')
  const [hoveredId, setHoveredId] = useState<PatternNodeId | null>(null)
  const inspectorRef = useRef<HTMLElement | null>(null)

  const scrollToInspector = () => {
    inspectorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const nodeById = useMemo(
    () => new Map(roadmap.nodes.map((n) => [n.id, n])),
    [roadmap.nodes],
  )

  const activeNode = nodeById.get(selectedId) ?? roadmap.nodes[0]
  const focusId = hoveredId ?? selectedId

  const connectedNodeIds = useMemo(() => {
    const set = new Set<PatternNodeId>([focusId])
    for (const edge of roadmap.edges) {
      if (edge.from === focusId || edge.to === focusId) {
        set.add(edge.from)
        set.add(edge.to)
      }
    }
    return set
  }, [focusId, roadmap.edges])

  const activeHealthMeta = activeNode ? getHealthMeta(activeNode.fsrsHealth) : null

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_370px] gap-6 items-start">
      {/* Interactive Visual DAG Canvas */}
      <div className="glass-card rounded-3xl p-4 sm:p-5 relative overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-3 border-b border-line">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-accent/15 border border-accent/30 flex items-center justify-center text-accent">
              <Layers size={16} />
            </div>
            <div>
              <h2 className="font-display text-sm sm:text-base font-bold text-foreground">
                FAANG Pattern Dependency Graph
              </h2>
              <p className="text-[11px] text-foreground-muted">
                Reach {roadmap.summary.unlockThresholdPct}% mastery in prerequisites to unlock the next tier
              </p>
            </div>
          </div>

          {/* Legend */}
          <div className="flex flex-wrap items-center gap-3 text-[10px] font-geist uppercase tracking-wider text-foreground-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-accent-green" />
              Mastered ({roadmap.summary.masteryThresholdPct}%+)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-accent" />
              Unlocked
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-white/25" />
              Locked
            </span>
          </div>
        </div>

        {/* Mobile Scroll Hint */}
        <div className="flex xl:hidden items-center justify-between text-[11px] font-geist text-foreground-muted mb-2 px-1">
          <span>Tap a node to inspect</span>
          <span className="text-accent font-semibold">Swipe to explore roadmap →</span>
        </div>

        {/* Scrollable Graph Viewport for smaller screens */}
        <div className="overflow-x-auto custom-scrollbar pb-2">
          <div
            className="relative mx-auto bg-surface/50 rounded-2xl border border-line/70"
            style={{ width: CANVAS_WIDTH, height: CANVAS_HEIGHT }}
          >
            {/* Tier Labels on Left Margin */}
            {(['T0 · Core', 'T1 · Linear', 'T2 · Search/Ptr', 'T3 · Trees', 'T4 · Graph/Heap', 'T5 · Boss'] as const).map(
              (label, idx) => (
                <div
                  key={label}
                  className="pointer-events-none absolute left-4 -translate-y-1/2 font-geist text-[10px] font-bold uppercase tracking-[0.16em] text-foreground-muted/80"
                  style={{ top: TIER_Y[idx] - NODE_HEIGHT / 2 - 11 }}
                >
                  {label}
                </div>
              ),
            )}

            {/* SVG Edges Layer */}
            <svg
              width={CANVAS_WIDTH}
              height={CANVAS_HEIGHT}
              viewBox={`0 0 ${CANVAS_WIDTH} ${CANVAS_HEIGHT}`}
              className="pointer-events-none absolute inset-0"
              aria-hidden="true"
            >
              <defs>
                <marker
                  id="dag-arrow-unlocked"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#4f8dff" />
                </marker>
                <marker
                  id="dag-arrow-locked"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="rgba(255,255,255,0.22)" />
                </marker>
              </defs>

              {roadmap.edges.map((edge) => {
                const fromNode = nodeById.get(edge.from)
                const toNode = nodeById.get(edge.to)
                if (!fromNode || !toNode) return null

                const start = getNodeCoords(fromNode)
                const end = getNodeCoords(toNode)
                const x1 = start.cx
                const y1 = start.cy + NODE_HEIGHT / 2 + 2
                const x2 = end.cx
                const y2 = end.cy - NODE_HEIGHT / 2 - 4
                const midY = (y1 + y2) / 2
                const d = `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`

                const isHighlighted = edge.from === focusId || edge.to === focusId
                const strokeColor = edge.unlocked
                  ? isHighlighted
                    ? fromNode.accentColor
                    : 'rgba(79, 141, 255, 0.55)'
                  : isHighlighted
                    ? 'rgba(255, 255, 255, 0.42)'
                    : 'rgba(255, 255, 255, 0.14)'

                return (
                  <g key={`${edge.from}->${edge.to}`}>
                    {edge.unlocked && isHighlighted && (
                      <path
                        d={d}
                        fill="none"
                        stroke={fromNode.accentColor}
                        strokeOpacity={0.22}
                        strokeWidth={7}
                      />
                    )}
                    <path
                      d={d}
                      fill="none"
                      stroke={strokeColor}
                      strokeWidth={isHighlighted ? 2.5 : 1.75}
                      strokeDasharray={edge.unlocked ? undefined : '5 5'}
                      markerEnd={
                        edge.unlocked ? 'url(#dag-arrow-unlocked)' : 'url(#dag-arrow-locked)'
                      }
                      className="transition-all duration-300"
                    />
                  </g>
                )
              })}
            </svg>

            {/* Interactive Nodes Layer */}
            {roadmap.nodes.map((node) => {
              const { cx, cy } = getNodeCoords(node)
              const isSelected = node.id === selectedId
              const isConnected = connectedNodeIds.has(node.id)
              const isLocked = node.unlockState === 'locked'
              const isMastered = node.unlockState === 'mastered'
              const healthMeta = getHealthMeta(node.fsrsHealth)

              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => setSelectedId(node.id)}
                  onMouseEnter={() => setHoveredId(node.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  style={{
                    left: cx - NODE_WIDTH / 2,
                    top: cy - NODE_HEIGHT / 2,
                    width: NODE_WIDTH,
                    height: NODE_HEIGHT,
                    borderColor: isSelected
                      ? node.accentColor
                      : isMastered
                        ? 'rgba(45, 212, 160, 0.45)'
                        : isLocked
                          ? 'rgba(255, 255, 255, 0.08)'
                          : 'rgba(255, 255, 255, 0.16)',
                    boxShadow: isSelected
                      ? `0 0 0 1px ${node.accentColor}55, 0 12px 32px -12px ${node.accentColor}66`
                      : undefined,
                  }}
                  className={[
                    'absolute rounded-2xl border p-3 text-left transition-all duration-200 cursor-pointer flex flex-col justify-between backdrop-blur-md',
                    isLocked
                      ? 'bg-surface-muted/80 hover:bg-surface-elevated/80'
                      : 'bg-surface-elevated/92 hover:-translate-y-0.5',
                    !isConnected && hoveredId ? 'opacity-50' : 'opacity-100',
                  ].join(' ')}
                >
                  {/* Top Row: Title + Lock/Mastered icon */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{
                            backgroundColor: isLocked ? 'rgba(255,255,255,0.22)' : node.accentColor,
                          }}
                        />
                        <span className="font-display text-[13px] font-bold text-foreground truncate">
                          {node.shortTitle}
                        </span>
                      </div>
                      <p className="text-[10px] text-foreground-muted/80 truncate mt-0.5 font-geist">
                        {node.dataStructure}
                      </p>
                    </div>

                    <span
                      className={[
                        'shrink-0 w-6 h-6 rounded-lg flex items-center justify-center border',
                        isMastered
                          ? 'border-accent-green/40 bg-accent-green/15 text-accent-green'
                          : isLocked
                            ? 'border-line bg-surface-muted text-foreground-muted/60'
                            : 'border-accent/35 bg-accent/10 text-accent',
                      ].join(' ')}
                      title={
                        isMastered ? 'Mastered' : isLocked ? 'Locked — complete prerequisites' : 'Unlocked'
                      }
                    >
                      {isMastered ? (
                        <CheckCircle2 size={13} />
                      ) : isLocked ? (
                        <Lock size={12} />
                      ) : (
                        <Unlock size={12} />
                      )}
                    </span>
                  </div>

                  {/* Middle Row: Mastery Bar */}
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between text-[10px] font-geist tnum">
                      <span className="text-foreground-muted">
                        {node.solvedProblems}/{node.totalProblems} solved
                      </span>
                      <span
                        className="font-bold"
                        style={{ color: isMastered ? '#2dd4a0' : isLocked ? '#a1a8ba' : node.accentColor }}
                      >
                        {node.masteryPct}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-white/8 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${node.masteryPct}%`,
                          backgroundColor: isMastered ? '#2dd4a0' : node.accentColor,
                        }}
                      />
                    </div>
                  </div>

                  {/* Bottom Row: Review Health */}
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9px] font-bold font-geist uppercase tracking-wider ${healthMeta.badgeClass}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${healthMeta.dotClass}`} />
                      {healthMeta.label}
                    </span>

                    {node.fsrsHealth.dueForReviewCount > 0 && (
                      <span className="text-[9px] font-geist font-bold text-accent-amber tnum">
                        {node.fsrsHealth.dueForReviewCount} due
                      </span>
                    )}
                  </div>
                </button>
              )
            })}
          </div>
        </div>
        {/* Mobile Sticky Selected-Node Bar */}
        {activeNode && (
          <div className="xl:hidden sticky bottom-2 z-20 mt-3 rounded-2xl border border-line-strong bg-surface-elevated/95 backdrop-blur-md px-3.5 py-2.5 flex items-center justify-between gap-3 shadow-lg">
            <div className="min-w-0 flex items-center gap-2">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: activeNode.accentColor }}
              />
              <div className="min-w-0">
                <div className="text-xs font-bold text-foreground truncate">{activeNode.shortTitle}</div>
                <div className="text-[10px] font-geist text-foreground-muted tnum">
                  {activeNode.masteryPct}% mastery · {activeNode.solvedProblems}/{activeNode.totalProblems} solved
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={scrollToInspector}
              className="inline-flex items-center justify-center rounded-xl bg-accent min-h-11 px-3.5 text-xs font-bold text-accent-foreground hover:bg-accent-strong transition-colors cursor-pointer shrink-0 active-press"
            >
              View Details ↓
            </button>
          </div>
        )}
      </div>

      {/* Selected Pattern Node Inspector */}
      {activeNode && activeHealthMeta && (
        <aside ref={inspectorRef} className="glass-card rounded-3xl p-4 sm:p-5 flex flex-col gap-5 xl:sticky xl:top-[calc(var(--app-header-height)+1rem)] scroll-mt-20">
          {/* Header */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span
                className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider font-geist"
                style={{
                  color: activeNode.accentColor,
                  borderColor: `${activeNode.accentColor}45`,
                  backgroundColor: `${activeNode.accentColor}15`,
                }}
              >
                {activeNode.unlockState === 'mastered' ? (
                  <Sparkles size={11} />
                ) : activeNode.unlockState === 'locked' ? (
                  <Lock size={11} />
                ) : (
                  <Unlock size={11} />
                )}
                Tier {activeNode.tier} · {activeNode.unlockState}
              </span>

              <span className="font-geist text-xs font-bold text-foreground tnum">
                {activeNode.masteryPct}% Mastery
              </span>
            </div>

            <h3 className="font-display text-xl font-bold text-foreground">
              {activeNode.title}
            </h3>
            <p className="text-xs text-foreground-muted leading-relaxed">
              {activeNode.description}
            </p>
          </div>

          {/* Primary Data Structure + Quick Drill Action */}
          <div className="rounded-2xl border border-line bg-surface-muted/60 p-3.5 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-geist font-bold uppercase tracking-wider text-foreground-muted">
                Core Data Structure
              </span>
              <span className="text-xs font-semibold text-foreground">
                {activeNode.dataStructure}
              </span>
            </div>

            <button
              type="button"
              onClick={() => onStartDrill(activeNode.id)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-accent px-3.5 py-2.5 text-xs font-bold text-accent-foreground hover:bg-accent-strong transition-colors cursor-pointer active-press"
            >
              <Zap size={14} />
              60s Flash Drill: {activeNode.shortTitle}
            </button>
          </div>

          {/* Missing Prerequisites Warning (if locked) */}
          {activeNode.missingPrerequisites.length > 0 && (
            <div className="rounded-2xl border border-accent-amber/30 bg-accent-amber/8 p-3.5 flex flex-col gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-accent-amber font-geist uppercase tracking-wider">
                <Lock size={12} />
                Unlock Requirements
              </div>
              <div className="flex flex-col gap-2">
                {activeNode.missingPrerequisites.map((req) => (
                  <button
                    key={req.id}
                    type="button"
                    onClick={() => setSelectedId(req.id)}
                    className="flex items-center justify-between min-h-11 sm:min-h-0 py-1 text-xs text-foreground hover:text-accent transition-colors cursor-pointer"
                  >
                    <span className="truncate">{req.title}</span>
                    <span className="font-geist text-[11px] text-accent-amber tnum shrink-0">
                      {req.masteryPct}% / {req.neededPct}%
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Review Health Panel */}
          <div className="rounded-2xl border border-line bg-surface-muted/50 p-3.5 flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-geist font-bold uppercase tracking-wider text-foreground-muted">
                <Brain size={12} className="text-accent-purple" />
                Review Health
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-geist font-bold ${activeHealthMeta.badgeClass}`}
              >
                {activeHealthMeta.label}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-center">
              {[
                { label: 'Fresh', val: activeNode.fsrsHealth.breakdown.fresh, tone: 'text-accent-green' },
                { label: 'Fading', val: activeNode.fsrsHealth.breakdown.fading, tone: 'text-accent' },
                { label: 'Optimal', val: activeNode.fsrsHealth.breakdown.optimalWindow, tone: 'text-accent-amber' },
                { label: 'Critical', val: activeNode.fsrsHealth.breakdown.critical, tone: 'text-accent-red' },
              ].map((bucket) => (
                <div
                  key={bucket.label}
                  className="rounded-xl border border-line/70 bg-surface/60 py-2 px-1"
                >
                  <div className={`font-geist text-sm font-bold tnum ${bucket.tone}`}>
                    {bucket.val}
                  </div>
                  <div className="text-[9px] font-geist uppercase tracking-wider text-foreground-muted">
                    {bucket.label}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Interview Recognition Signals */}
          <div className="flex flex-col gap-2">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-geist font-bold uppercase tracking-wider text-foreground-muted">
              <Flame size={12} className="text-accent-amber" />
              Spot It In Interviews When You See
            </span>
            <ul className="flex flex-col gap-1.5">
              {activeNode.signals.map((signal) => (
                <li
                  key={signal}
                  className="flex items-center gap-2 text-xs text-foreground/90"
                >
                  <ChevronRight size={12} className="text-accent shrink-0" />
                  <span>{signal}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Recommended Problems in this Pattern */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-geist font-bold uppercase tracking-wider text-foreground-muted">
                <Activity size={12} className="text-accent" />
                Key Problems ({activeNode.solvedProblems}/{activeNode.totalProblems})
              </span>
              {activeNode.topPatternTags[0] && (
                <Link
                  to={`/patterns/${encodeURIComponent(activeNode.topPatternTags[0])}`}
                  className="inline-flex items-center min-h-11 sm:min-h-0 px-1 text-[10px] font-geist font-bold uppercase tracking-wider text-accent hover:underline"
                >
                  View Tag →
                </Link>
              )}
            </div>

            {activeNode.sampleProblems.length === 0 ? (
              <p className="text-xs text-foreground-muted italic">
                No published problems added to this pattern yet.
              </p>
            ) : (
              <div className="flex flex-col gap-1.5">
                {activeNode.sampleProblems.map((problem) => (
                  <Link
                    key={problem.id}
                    to={`/problem/${encodeURIComponent(problem.id)}`}
                    className="group flex items-center justify-between gap-2 rounded-xl border border-line/80 bg-surface-muted/45 min-h-11 sm:min-h-0 px-3 py-2 hover:border-accent/40 hover:bg-surface-elevated/70 transition-all"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          problem.solved ? 'bg-accent-green' : 'bg-white/20'
                        }`}
                      />
                      <span className="text-xs font-medium text-foreground truncate group-hover:text-accent transition-colors">
                        {problem.title}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {problem.retrievability !== null && (
                        <span className="font-geist text-[10px] text-foreground-muted tnum">
                          {problem.retrievability}%
                        </span>
                      )}
                      <span
                        className={`rounded-md border px-1.5 py-0.5 text-[9px] font-geist font-bold uppercase ${getDifficultyTone(problem.difficulty)}`}
                      >
                        {problem.difficulty}
                      </span>
                      <ArrowRight
                        size={12}
                        className="text-foreground-muted/60 group-hover:text-accent group-hover:translate-x-0.5 transition-all"
                      />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </aside>
      )}
    </div>
  )
}
