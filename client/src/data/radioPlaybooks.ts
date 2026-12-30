import type { RadioPlaybook } from '@/types/systemDesign'

export const RADIO_STAGE_META = [
  { key: 'R', label: 'Requirements', subtitle: 'Scope, Users & Constraints', color: '#4f8dff' },
  { key: 'A', label: 'Architecture', subtitle: 'Components & Rendering', color: '#9b7bff' },
  { key: 'D', label: 'Data Model', subtitle: 'Normalized Store & Cache', color: '#2dd4a0' },
  { key: 'I', label: 'Interface', subtitle: 'APIs, Events & Contracts', color: '#ffb347' },
  { key: 'O', label: 'Optimizations', subtitle: 'Perf, A11y & Resilience', color: '#38bdf8' },
] as const

export const RADIO_PLAYBOOKS: readonly RadioPlaybook[] = [
  {
    id: 'radio-news-feed',
    title: 'News Feed',
    subtitle: 'Infinite-scrolling social timeline with optimistic interactions',
    difficulty: 'Advanced',
    estimatedMinutes: 45,
    companies: ['meta', 'google', 'netflix'],
    tags: ['Cursor Pagination', 'Virtualization', 'Optimistic UI', 'Normalized Store'],
    summary:
      'Design a high-throughput News Feed (Facebook / X / LinkedIn) supporting mixed media posts, real-time reactions, cursor-based infinite scroll, and silky 60fps scrolling across thousands of items.',
    accentColor: '#4f8dff',
    relatedUiProblemId: 'ui-virtualized-list',
    radio: {
      requirements: {
        summary:
          'Clarify feed ranking, post types, interaction latency targets, and device constraints before drawing boxes.',
        functional: [
          'Browse an infinite-scrolling feed of text, image, video, and link-preview posts.',
          'Create new posts with text + media upload and prepend optimistically.',
          'Like, bookmark, and comment on posts with instant UI feedback and rollback on failure.',
          'Load newer posts banner ("3 new posts") without jarring scroll-jump.',
        ],
        nonFunctional: [
          'First Contentful Paint (FCP) < 1.2s; Time to Interactive < 2.5s on mid-tier mobile.',
          'Maintain 60fps scroll performance even after 500+ posts are loaded.',
          'Full keyboard navigation and screen-reader announcements for feed updates (`role="feed"`).',
          'Graceful degradation on flaky 3G networks and offline reading of cached feed items.',
        ],
        outOfScope: [
          'ML ranking / recommendation backend pipeline internals.',
          'Live video transcoding and DRM streaming infrastructure.',
        ],
        clarifyingQuestions: [
          'Is the feed strictly chronological or algorithmically ranked (affects cursor stability)?',
          'Do we need real-time reaction counts or eventual consistency on scroll/refresh?',
          'Must we support variable-height posts with embedded videos and carousels?',
        ],
      },
      architecture: {
        summary:
          'Separate Server State (normalized entity cache + cursor list) from View State (composer draft, active modal, scroll position) using SSR + hydration for initial above-the-fold posts.',
        diagramAscii: `[SSR Shell + First Page] ──▶ [FeedContainer (Virtualized Window)]
                                    │
         ┌──────────────────────────┼──────────────────────────┐
         ▼                          ▼                          ▼
  [PostComposer]            [PostCard List]            [FeedSentinel]
  (Optimistic Queue)     (Media + ReactionBar)      (IntersectionObserver)
         │                          │                          │
         └──────────────────────────┴──────────────────────────┘
                                    ▼
                     [Normalized Entity Store / Cache]
                      (postsById, usersById, feedIds)
                                    │
                        [GraphQL / REST + Retry Queue]`,
        components: [
          {
            name: 'FeedContainer',
            responsibility: 'Coordinates virtualized windowing, scroll restoration, and pagination triggers.',
            layer: 'UI',
          },
          {
            name: 'PostCard & MediaRenderer',
            responsibility: 'Renders memoized post layout with aspect-ratio placeholders to prevent CLS.',
            layer: 'UI',
          },
          {
            name: 'NormalizedEntityStore',
            responsibility: 'Stores posts/users by ID so updating a user avatar or like count updates every reference once.',
            layer: 'State',
          },
          {
            name: 'FeedNetworkClient',
            responsibility: 'Handles cursor pagination, request deduplication, optimistic rollback, and background polling.',
            layer: 'Network',
          },
        ],
        keyDecisions: [
          {
            decision: 'Pagination Strategy',
            choice: 'Opaque Cursor-based pagination',
            rationale: 'Prevents duplicate or skipped posts when new items are inserted at the top of the feed.',
            tradeoff: 'Cannot jump directly to arbitrary page numbers (acceptable for infinite feeds).',
          },
          {
            decision: 'Rendering Strategy',
            choice: 'SSR / Streaming HTML for first 5 posts + client hydration',
            rationale: 'Minimizes LCP and shows content immediately before JS bundle finishes parsing.',
            tradeoff: 'Requires careful hydration matching for relative timestamps ("2m ago").',
          },
          {
            decision: 'DOM Node Management',
            choice: 'Dynamic-height virtualization with measured row cache',
            rationale: 'Keeps DOM node count O(viewport) instead of growing linearly into memory bloat.',
            tradeoff: 'More complex than plain lists; requires ResizeObserver to handle expandable comments.',
          },
        ],
      },
      dataModel: {
        summary:
          'Normalize entities by ID to eliminate duplicated author objects and make optimistic mutations O(1).',
        entities: [
          {
            name: 'FeedPage',
            fields: ['ids: string[]', 'nextCursor: string | null', 'hasMore: boolean', 'fetchedAt: number'],
            source: 'Server',
          },
          {
            name: 'PostEntity',
            fields: ['id', 'authorId', 'body', 'media[]', 'likeCount', 'viewerHasLiked', 'commentCount', 'createdAt'],
            source: 'Server',
          },
          {
            name: 'UserEntity',
            fields: ['id', 'name', 'handle', 'avatarUrl', 'verified'],
            source: 'Server',
          },
          {
            name: 'ComposerDraft',
            fields: ['text', 'pendingAttachments[]', 'uploadProgress', 'status'],
            source: 'Client',
          },
        ],
        normalizedExample: `interface FeedStore {
  entities: {
    posts: Record<string, PostEntity>
    users: Record<string, UserEntity>
  }
  feedOrder: string[]           // Ordered post IDs
  pendingNewIds: string[]       // Buffered for "Show N new posts" pill
  pagination: {
    cursor: string | null
    isLoadingMore: boolean
  }
}`,
        cachingStrategy:
          'Stale-while-revalidate in memory + IndexedDB snapshot of the latest 20 posts for instant cold-start reloads and offline viewing.',
      },
      interface: {
        summary:
          'Keep payloads lean with field selection (GraphQL or sparse fieldsets) and idempotent mutation keys.',
        endpoints: [
          {
            protocol: 'GraphQL',
            name: 'query Feed($cursor: String, $limit: Int = 15)',
            request: '{ cursor, limit }',
            response: '{ edges: [{ node: Post, cursor }], pageInfo: { endCursor, hasNextPage } }',
            notes: 'Embeds author fields normalized on client; avoids over-fetching hidden comments.',
          },
          {
            protocol: 'REST',
            name: 'POST /api/posts/:id/reactions',
            request: '{ type: "like", idempotencyKey: "uuid" }',
            response: '{ postId, likeCount, viewerHasLiked }',
            notes: 'Applied optimistically in UI; rolled back with toast if request fails after retries.',
          },
          {
            protocol: 'SSE',
            name: 'GET /api/feed/stream',
            request: 'Header: Last-Event-ID',
            response: 'event: new_post_available { count, latestIds }',
            notes: 'Buffers incoming IDs into a non-disruptive pill instead of shifting scroll position.',
          },
        ],
        componentProps: `interface FeedListProps {
  initialPosts: PostEntity[]
  initialCursor: string | null
  onReachEnd: (cursor: string) => Promise<void>
  onToggleLike: (postId: string) => void
  overscanCount?: number
}`,
      },
      optimizations: {
        summary:
          'Focus on Zero-CLS media loading, viewport-bounded DOM size, and perceived instantness.',
        items: [
          {
            category: 'Performance',
            title: 'Dynamic-Height Virtualization + Content-Visibility',
            technique: 'Mount only visible posts + overscan buffer; reserve explicit aspect-ratio boxes for images.',
            impact: 'Cuts DOM nodes by >90% on deep scrolls and keeps CLS near 0.00.',
          },
          {
            category: 'Network',
            title: 'Predictive Prefetching & Responsive Media',
            technique: 'Trigger next cursor fetch at 70% scroll depth via IntersectionObserver; serve AVIF/WebP via srcset.',
            impact: 'Eliminates loading spinners during normal scrolling and trims image bytes by 40–60%.',
          },
          {
            category: 'UX & Resilience',
            title: 'Optimistic Mutations with Rollback Queue',
            technique: 'Update like/comment state immediately, queue offline retries, and reconcile with server response.',
            impact: '0ms perceived interaction latency even on high-latency cellular connections.',
          },
          {
            category: 'Accessibility',
            title: 'WAI-ARIA Feed Pattern & Focus Preservation',
            technique: 'Use role="feed", aria-posinset, aria-setsize, and preserve focus when new posts load.',
            impact: 'Enables smooth keyboard and screen-reader traversal across infinite timelines.',
          },
        ],
      },
    },
    checklist: [
      { id: 'nf-r1', stage: 'R', prompt: 'Clarified chronological vs ranked feed and media types (images, video, polls).' },
      { id: 'nf-a1', stage: 'A', prompt: 'Justified SSR + hydration for first paint and virtualization for deep scroll.' },
      { id: 'nf-d1', stage: 'D', prompt: 'Normalized posts and users by ID to avoid stale duplicate author records.' },
      { id: 'nf-i1', stage: 'I', prompt: 'Chose opaque cursor pagination over offset pagination to prevent duplicates.' },
      { id: 'nf-o1', stage: 'O', prompt: 'Addressed CLS via aspect-ratio placeholders and optimistic like rollback.' },
    ],
    tradeoffQuiz: [
      {
        id: 'nf-q1',
        stage: 'I',
        question: 'Why is cursor-based pagination preferred over offset-based pagination (`?page=2&limit=20`) for a live News Feed?',
        options: [
          'Offset pagination cannot be cached in HTTP CDNs.',
          'When new posts arrive at the top, offset shifts cause duplicate or skipped posts across pages.',
          'Cursor pagination always returns smaller JSON payloads.',
          'Browsers natively optimize cursor query strings.',
        ],
        correctIndex: 1,
        explanation:
          'When new posts are inserted at index 0, `OFFSET 20` shifts and re-returns posts the user already saw on page 1. An opaque cursor anchors the next slice cleanly.',
      },
      {
        id: 'nf-q2',
        stage: 'O',
        question: 'What is the best UX pattern when 5 new posts arrive via SSE while the user is scrolled halfway down the feed?',
        options: [
          'Immediately prepend them to the top and force-scroll the user to y = 0.',
          'Buffer them in pending state and show a floating "5 new posts" pill that prepends on click.',
          'Reload the entire page automatically.',
          'Discard them until the user closes and reopens the tab.',
        ],
        correctIndex: 1,
        explanation:
          'Auto-prepending shifts content unexpectedly and breaks reading flow. Buffering into a pill gives the user control without layout jump.',
      },
    ],
  },
  {
    id: 'radio-autocomplete',
    title: 'Autocomplete / Typeahead',
    subtitle: 'Low-latency search suggestions with race-condition & cache control',
    difficulty: 'Intermediate',
    estimatedMinutes: 35,
    companies: ['google', 'amazon', 'airbnb', 'meta'],
    tags: ['Debounce', 'AbortController', 'Prefix Cache', 'ARIA Combobox'],
    summary:
      'Architect a reusable Autocomplete / Typeahead widget powering Google Search or Airbnb destination lookup — covering debouncing, out-of-order response handling, client prefix caching, and WAI-ARIA combobox accessibility.',
    accentColor: '#2dd4a0',
    relatedUiProblemId: 'ui-autocomplete',
    radio: {
      requirements: {
        summary:
          'Define whether suggestions are local or remote, result customization (icons/subtitles), and latency budgets.',
        functional: [
          'Show ranked suggestions as the user types with matched substring highlighting.',
          'Support keyboard navigation (`ArrowDown`, `ArrowUp`, `Enter`, `Escape`) and mouse/touch selection.',
          'Support recent searches when focused with an empty query.',
          'Handle loading, empty ("No results"), and network error states gracefully.',
        ],
        nonFunctional: [
          'Keystroke-to-suggestion latency < 100ms for cached prefixes, < 250ms for network hits.',
          'Zero stale overwrites when an earlier slow request resolves after a newer fast request.',
          'Full WAI-ARIA 1.2 Combobox compliance (`aria-activedescendant`, `aria-expanded`, `aria-controls`).',
          'Reusable headless hook/controller API so product teams can customize item templates.',
        ],
        outOfScope: [
          'Backend inverted-index / Trie sharding and personalization ML.',
          'Voice-to-text speech recognition.',
        ],
        clarifyingQuestions: [
          'Should this be a reusable design-system component or a single-purpose search bar?',
          'How large is the dataset — can we ship a small dictionary to the client or must every query hit an API?',
          'Do we need multi-select tokens (like Gmail recipients) or single selection?',
        ],
      },
      architecture: {
        summary:
          'Decouple the headless state machine (input value, open state, activeIndex, request lifecycle) from presentational rendering so the same engine powers text, user-mention, and product pickers.',
        diagramAscii: `[SearchInput (role="combobox")] ──▶ [Debounce (150-250ms)]
               │                             │
               ▼                             ▼
      [Headless Combobox FSM] ◀──▶ [LRU Prefix Cache (Map)]
       (open, activeIndex)                   │ (cache miss)
               │                             ▼
               ▼                  [Fetcher + AbortController]
      [SuggestionList (Portal)]    (monotonic requestId guard)`,
        components: [
          {
            name: 'useAutocomplete (Headless FSM)',
            responsibility: 'Manages query, activeIndex, open/close transitions, and ARIA prop getters.',
            layer: 'State',
          },
          {
            name: 'PrefixCache (LRU + TTL)',
            responsibility: 'Caches query → suggestions with bounded memory (e.g. 100 entries) and 5-minute TTL.',
            layer: 'Storage',
          },
          {
            name: 'RequestCoordinator',
            responsibility: 'Debounces input, aborts superseded in-flight fetches, and guards against race conditions.',
            layer: 'Network',
          },
          {
            name: 'PopoverListbox',
            responsibility: 'Renders suggestion rows in a positioned portal with highlight matching and scroll-into-view.',
            layer: 'UI',
          },
        ],
        keyDecisions: [
          {
            decision: 'Race Condition Prevention',
            choice: 'AbortController + Monotonic Request Sequence ID',
            rationale: 'Aborting saves bandwidth; sequence ID guards against cached/non-abortable promises resolving out of order.',
            tradeoff: 'Requires passing AbortSignal through custom fetcher functions.',
          },
          {
            decision: 'Focus Management',
            choice: 'Keep DOM focus on `<input>` and use `aria-activedescendant`',
            rationale: 'Allows users to keep typing seamlessly while arrowing through suggestions.',
            tradeoff: 'Must manually sync option DOM IDs and call `scrollIntoView({ block: "nearest" })`.',
          },
          {
            decision: 'Caching Granularity',
            choice: 'Normalized lowercase trimmed query key in bounded LRU Map',
            rationale: 'Backspacing ("react" → "reac") hits cache in 0ms without another network round-trip.',
            tradeoff: 'Cache must be invalidated or scoped per user/locale if personalized.',
          },
        ],
      },
      dataModel: {
        summary:
          'Separate transient UI interaction state from cached server suggestions.',
        entities: [
          {
            name: 'SuggestionItem',
            fields: ['id', 'label', 'subtitle?', 'iconUrl?', 'category?', 'score'],
            source: 'Server',
          },
          {
            name: 'CacheEntry',
            fields: ['queryKey', 'items: SuggestionItem[]', 'expiresAt: number'],
            source: 'Client',
          },
          {
            name: 'ComboboxState',
            fields: ['query', 'isOpen', 'activeIndex', 'status: idle|loading|error', 'selectedItem'],
            source: 'Client',
          },
        ],
        normalizedExample: `interface AutocompleteCache {
  maxEntries: number
  ttlMs: number
  entries: Map<string, { items: SuggestionItem[]; expiresAt: number }>
}

// Lookup order:
// 1. Exact key hit in LRU Map (not expired) -> instant render
// 2. Optional: filter previous prefix results optimistically while fetching`,
        cachingStrategy:
          'In-memory LRU Map (max 100 queries, 5 min TTL) + localStorage for last 5 recent searches.',
      },
      interface: {
        summary:
          'Expose a composable headless API alongside a clean backend suggestion endpoint.',
        endpoints: [
          {
            protocol: 'REST',
            name: 'GET /api/suggest?q={query}&limit=8',
            request: 'q (trimmed), limit, locale, AbortSignal',
            response: '{ query: string, suggestions: SuggestionItem[], ttlSeconds: number }',
            notes: 'Echoing `query` in response helps verify freshness alongside sequence IDs.',
          },
          {
            protocol: 'Client API',
            name: 'AutocompleteProps<T>',
            request: 'fetchSuggestions(q, signal), renderItem(item, isActive), debounceMs, minChars',
            response: 'onSelect(item), onQueryChange(q)',
            notes: 'Generic `<T>` keeps component decoupled from domain models.',
          },
        ],
        componentProps: `interface AutocompleteProps<T> {
  fetchSuggestions: (query: string, signal: AbortSignal) => Promise<T[]>
  getItemLabel: (item: T) => string
  renderOption?: (item: T, meta: { active: boolean; query: string }) => React.ReactNode
  onSelect: (item: T) => void
  debounceMs?: number
  minChars?: number
}`,
      },
      optimizations: {
        summary:
          'Eliminate unnecessary network traffic while making keyboard & screen-reader usage effortless.',
        items: [
          {
            category: 'Network',
            title: 'Debounce + AbortController + Empty-Prefix Short-Circuit',
            technique: 'Wait 150–250ms, abort stale fetches, and skip network calls if a shorter prefix already returned 0 results.',
            impact: 'Reduces backend QPS by 70–85% during fast typing.',
          },
          {
            category: 'Performance',
            title: 'Safe Highlighting Without innerHTML',
            technique: 'Split label by matched substring and render `<mark>` React/DOM text nodes instead of injecting raw HTML.',
            impact: 'Prevents XSS vulnerabilities and avoids expensive HTML parsing.',
          },
          {
            category: 'Accessibility',
            title: 'ARIA Live Region for Result Counts',
            technique: 'Announce "6 suggestions available" in a polite `aria-live` region when results update.',
            impact: 'Screen-reader users immediately know how many options appeared without leaving the input.',
          },
          {
            category: 'UX & Resilience',
            title: 'Prevent Blur-Before-Click Race',
            technique: 'Call `e.preventDefault()` on option `mousedown` so clicking a suggestion fires before input `blur` closes the list.',
            impact: 'Fixes one of the most notorious real-world autocomplete bugs.',
          },
        ],
      },
    },
    checklist: [
      { id: 'ac-r1', stage: 'R', prompt: 'Scoped reusable headless API vs single search box and latency targets.' },
      { id: 'ac-a1', stage: 'A', prompt: 'Designed debounce + AbortController + monotonic requestId race-condition guard.' },
      { id: 'ac-d1', stage: 'D', prompt: 'Added bounded LRU prefix cache with TTL for instant backspace hits.' },
      { id: 'ac-i1', stage: 'I', prompt: 'Defined generic `<T>` component contract and `GET /api/suggest` response.' },
      { id: 'ac-o1', stage: 'O', prompt: 'Covered `aria-activedescendant`, `mousedown` blur race, and XSS-safe highlighting.' },
    ],
    tradeoffQuiz: [
      {
        id: 'ac-q1',
        stage: 'A',
        question: 'User types "a" (takes 400ms) then "ab" (takes 50ms). Without protection, what happens?',
        options: [
          'The browser automatically cancels the first fetch.',
          'The slower "a" response resolves last and overwrites the newer "ab" suggestions.',
          'The second fetch is queued until the first finishes.',
          'Both responses are merged alphabetically.',
        ],
        correctIndex: 1,
        explanation:
          'Network responses can resolve out of order. Combining `AbortController` with a monotonic `requestId` guarantees stale responses are ignored.',
      },
      {
        id: 'ac-q2',
        stage: 'O',
        question: 'Why should an Autocomplete widget keep DOM focus on `<input>` and use `aria-activedescendant` instead of calling `.focus()` on each `<li>`?',
        options: [
          '`<li>` elements cannot be styled when focused.',
          'Users can continue typing or backspacing immediately while arrowing through options.',
          'It reduces bundle size by 50%.',
          'Screen readers ignore `role="option"` if focused.',
        ],
        correctIndex: 1,
        explanation:
          'Keeping real focus in the text input lets users refine their query at any moment while still exposing the highlighted option to assistive tech via `aria-activedescendant`.',
      },
    ],
  },
  {
    id: 'radio-code-editor',
    title: 'Collaborative Code Editor',
    subtitle: 'Browser IDE with syntax highlighting, undo/redo, and CRDT/OT sync',
    difficulty: 'Advanced',
    estimatedMinutes: 50,
    companies: ['google', 'microsoft', 'meta'],
    tags: ['Piece Table', 'CRDT / OT', 'Web Workers', 'Virtual Viewport'],
    summary:
      'Design a browser-based collaborative code editor (VS Code Web / Monaco / CodeSandbox) handling 100k-line files, off-main-thread syntax tokenization, multi-cursor presence, and conflict-free real-time collaboration.',
    accentColor: '#9b7bff',
    relatedUiProblemId: 'ui-undo-redo',
    radio: {
      requirements: {
        summary:
          'Clarify max file size, single-user vs real-time multiplayer editing, language intelligence (LSP), and latency budget.',
        functional: [
          'Edit large source files (50k+ lines) with syntax highlighting, line numbers, and bracket matching.',
          'Full Undo/Redo history with grouped typing coalescing.',
          'Real-time collaborative editing with remote cursors and selection highlights.',
          'Find & Replace, code folding, and basic autocomplete suggestions.',
        ],
        nonFunctional: [
          'Input-to-paint keystroke latency < 16ms (single frame at 60fps).',
          'Never block the main thread during syntax tokenization, linting, or diffing.',
          'Conflict-free convergence when multiple collaborators edit offline and reconnect.',
          'Keyboard-first accessibility including screen-reader accessible textarea bridge.',
        ],
        outOfScope: [
          'Containerized cloud runtime / remote terminal execution backend.',
          'Git merge conflict UI and full CI/CD pipelines.',
        ],
        clarifyingQuestions: [
          'Do we need offline-first P2P collaboration (favors CRDTs like Yjs) or central-server mediation (OT)?',
          'Should syntax highlighting use incremental tree-sitter/TextMate grammars or regex tokenizers?',
          'Are we targeting desktop-only or also mobile touch selection?',
        ],
      },
      architecture: {
        summary:
          'Keep the Main Thread strictly for input capture and virtualized viewport painting; push tokenization, LSP diagnostics, and search into Web Workers.',
        diagramAscii: `[Hidden Textarea / Input Layer] ──▶ [Editor Controller & Command Stack]
                                              │
            ┌─────────────────────────────────┼─────────────────────────────────┐
            ▼                                 ▼                                 ▼
   [Document Buffer]                 [Web Worker Pool]                [Collab Sync Engine]
   (Piece Table / Rope)            (Tokenizer, Search, LSP)            (Yjs CRDT + WS)
            │                                 │                                 │
            └─────────────────────────────────┴─────────────────────────────────┘
                                              ▼
                               [Virtualized Line Viewport]
                              (Only visible ~50 DOM lines)`,
        components: [
          {
            name: 'TextBuffer (Piece Table)',
            responsibility: 'Represents huge text files with O(log n) edits and line-offset lookups without copying megabyte strings.',
            layer: 'State',
          },
          {
            name: 'VirtualizedViewport',
            responsibility: 'Renders only visible lines + minimap + cursor/selection overlay layers.',
            layer: 'UI',
          },
          {
            name: 'LanguageWorker',
            responsibility: 'Runs incremental tokenization, diagnostics, and autocomplete off the main thread.',
            layer: 'State',
          },
          {
            name: 'CollabTransport',
            responsibility: 'Broadcasts CRDT deltas and ephemeral cursor awareness over WebSockets.',
            layer: 'Network',
          },
        ],
        keyDecisions: [
          {
            decision: 'Text Data Structure',
            choice: 'Piece Table (Red-Black Tree of pieces) over flat string / array of lines',
            rationale: 'Opening a 10MB file is O(1) memory copy, and inserts/deletes avoid reallocating the whole string.',
            tradeoff: 'Higher implementation complexity than `string[]`, especially for line-wrap calculations.',
          },
          {
            decision: 'Collaboration Algorithm',
            choice: 'CRDT (Yjs / Automerge) over Operational Transformation (OT)',
            rationale: 'Strong eventual consistency, works offline/P2P without a single central sequencing bottleneck.',
            tradeoff: 'Slightly higher memory metadata overhead per character (mitigated via run-length encoding).',
          },
          {
            decision: 'Rendering Engine',
            choice: 'Virtualized DOM lines over pure `<canvas>`',
            rationale: 'Retains native font subpixel rendering, IME composition, and accessibility hooks.',
            tradeoff: 'Must minimize DOM churn by recycling line elements and using CSS `contain: strict`.',
          },
        ],
      },
      dataModel: {
        summary:
          'Separate the immutable original file buffer + append-only add buffer from ephemeral selection/cursor awareness.',
        entities: [
          {
            name: 'PieceNode',
            fields: ['buffer: "original" | "add"', 'start: number', 'length: number', 'lineFeeds: number'],
            source: 'Client',
          },
          {
            name: 'EditCommand',
            fields: ['range', 'insertedText', 'deletedText', 'timestamp', 'groupId'],
            source: 'Client',
          },
          {
            name: 'PeerAwareness',
            fields: ['clientId', 'userName', 'color', 'cursorPos', 'selectionRange'],
            source: 'Server',
          },
        ],
        normalizedExample: `interface EditorDocumentState {
  docId: string
  version: number
  pieceTable: PieceTable         // Fast O(log n) text buffer
  undoStack: EditCommandGroup[]  // Coalesced by 500ms pause or word boundary
  redoStack: EditCommandGroup[]
  tokenCache: Map<number, Token[]> // Line number -> syntax tokens from Worker
  peers: Map<string, PeerAwareness>
}`,
        cachingStrategy:
          'IndexedDB persists local CRDT state vectors for instant offline reload; token cache invalidates only from the edited line downward until parser state converges.',
      },
      interface: {
        summary:
          'Split persistent document sync messages from high-frequency ephemeral awareness messages.',
        endpoints: [
          {
            protocol: 'WebSocket',
            name: 'ws://collab/doc/:docId (Sync Channel)',
            request: 'Binary CRDT update frame (Uint8Array) + stateVector',
            response: 'Broadcasted binary deltas from peers',
            notes: 'Binary framing keeps payload compact (bytes instead of verbose JSON).',
          },
          {
            protocol: 'WebSocket',
            name: 'awareness_update (Throttled 50ms)',
            request: '{ clientId, cursor: { line, col }, selection }',
            response: 'Peer awareness map',
            notes: 'Ephemeral — never persisted to DB and automatically evicted on disconnect.',
          },
          {
            protocol: 'Client API',
            name: 'Worker RPC (postMessage)',
            request: '{ type: "tokenize", version, startLine, endLine, edits }',
            response: '{ version, lineTokens }',
            notes: 'Discard worker responses whose `version` is older than current document version.',
          },
        ],
        componentProps: `interface CodeEditorShellProps {
  docId: string
  language: 'typescript' | 'javascript' | 'html' | 'css'
  readOnly?: boolean
  onDiagnosticsChange?: (markers: DiagnosticMarker[]) => void
}`,
      },
      optimizations: {
        summary:
          'Protect the 16ms frame budget at all costs by keeping heavy parsing off the main thread.',
        items: [
          {
            category: 'Performance',
            title: 'Incremental Tokenization in Web Worker',
            technique: 'Only re-tokenize from the edited line forward and stop once end-of-line lexer state matches the previous cache.',
            impact: 'Keeps keystroke latency under 5ms even on 100,000-line files.',
          },
          {
            category: 'Performance',
            title: 'Viewport-Only Line Virtualization',
            technique: 'Mount only ~40–60 visible line nodes and translate container via GPU `transform: translate3d()`.',
            impact: 'Constant memory and instant scroll regardless of file size.',
          },
          {
            category: 'UX & Resilience',
            title: 'Smart Undo Coalescing & Local-Only Undo',
            technique: 'Group rapid consecutive keystrokes into one undo step and scope Undo to the current user’s own edits in multiplayer mode.',
            impact: 'Prevents Ctrl+Z from accidentally reverting a teammate’s code.',
          },
          {
            category: 'Accessibility',
            title: 'Hidden Synchronized Textarea for IME & Screen Readers',
            technique: 'Mirror active line/selection in an off-screen textarea so CJK IME composition and VoiceOver work natively.',
            impact: 'Supports international input methods and assistive technologies.',
          },
        ],
      },
    },
    checklist: [
      { id: 'ce-r1', stage: 'R', prompt: 'Defined 16ms keystroke latency budget and max file size target.' },
      { id: 'ce-a1', stage: 'A', prompt: 'Offloaded syntax highlighting and search to Web Workers.' },
      { id: 'ce-d1', stage: 'D', prompt: 'Explained Piece Table / Rope vs flat string for large-file editing.' },
      { id: 'ce-i1', stage: 'I', prompt: 'Separated persistent binary CRDT sync from ephemeral throttled cursor awareness.' },
      { id: 'ce-o1', stage: 'O', prompt: 'Addressed per-user Undo in collaborative sessions and IME support.' },
    ],
    tradeoffQuiz: [
      {
        id: 'ce-q1',
        stage: 'D',
        question: 'Why does VS Code / Monaco use a Piece Table instead of a plain JavaScript string for storing large files?',
        options: [
          'JavaScript strings cannot hold more than 10,000 characters.',
          'Strings are immutable, so every keystroke in a 10MB file would allocate and copy a new 10MB string.',
          'Piece Tables automatically encrypt source code.',
          'Piece Tables eliminate the need for WebSockets.',
        ],
        correctIndex: 1,
        explanation:
          'Immutable string concatenation copies the entire buffer on every edit. A Piece Table appends only newly typed characters to an add-buffer and updates tree pointers in O(log n).',
      },
      {
        id: 'ce-q2',
        stage: 'O',
        question: 'In a collaborative editor, what should pressing `Cmd+Z` (Undo) revert?',
        options: [
          'The globally most recent edit made by any collaborator.',
          'Only the local user’s own most recent edit group, transformed against teammates’ concurrent edits.',
          'The entire file back to the last git commit.',
          'Nothing — Undo must be disabled in multiplayer mode.',
        ],
        correctIndex: 1,
        explanation:
          'Global undo would unexpectedly wipe out teammates’ work. Local-scoped undo (e.g. Y.UndoManager) tracks only the local client’s operations.',
      },
    ],
  },
  {
    id: 'radio-chat-app',
    title: 'Real-Time Chat App',
    subtitle: 'Messaging client with WebSockets, offline outbox, and unread sync',
    difficulty: 'Intermediate',
    estimatedMinutes: 40,
    companies: ['meta', 'google', 'uber', 'microsoft'],
    tags: ['WebSockets', 'Offline Outbox', 'Optimistic Send', 'Presence'],
    summary:
      'Architect a Slack / WhatsApp / Messenger web client with instant optimistic message sending, bi-directional history pagination, offline outbox retry queue, read receipts, and presence indicators.',
    accentColor: '#ffb347',
    relatedUiProblemId: 'ui-debounced-search',
    radio: {
      requirements: {
        summary:
          'Clarify 1:1 vs group channels, message delivery guarantees, media attachments, and multi-tab sync.',
        functional: [
          'Channel / DM sidebar sorted by latest message with unread badges.',
          'Real-time message delivery, typing indicators, and online/away presence.',
          'Optimistic message sending with client states: `sending` → `sent` → `delivered` → `failed (retry)`.',
          'Scroll up to load older history without losing current scroll position.',
        ],
        nonFunctional: [
          'Sub-100ms message send feedback; automatic WebSocket reconnect with exponential backoff + jitter.',
          'Multi-tab efficiency: share a single WebSocket connection across browser tabs via SharedWorker / BroadcastChannel.',
          'Zero duplicate messages on retry (client-generated `clientMessageId` idempotency).',
          'Accessible live announcements (`aria-live="polite"`) for incoming messages in the active channel.',
        ],
        outOfScope: [
          'End-to-end encryption key exchange protocol (Signal Double Ratchet).',
          'WebRTC voice/video calling media servers.',
        ],
        clarifyingQuestions: [
          'Should messages persist offline so users can read history and queue sends without internet?',
          'How many concurrent channels can a user belong to (50 vs 5,000)?',
          'Do we need message editing, threads, and emoji reactions?',
        ],
      },
      architecture: {
        summary:
          'Use a persistent WebSocket transport backed by an IndexedDB offline outbox and a BroadcastChannel so multiple open tabs stay synchronized over one socket.',
        diagramAscii: `[ChannelList]   [MessageTimeline (Inverted Virtual List)]   [MessageComposer]
      │                           │                                 │
      └───────────────────────────┴─────────────────────────────────┘
                                  ▼
                 [Normalized Chat Store + Outbox Queue]
                      (channelsById, messagesById)
                                  │
                  ┌───────────────┴───────────────┐
                  ▼                               ▼
          [IndexedDB Cache]             [SharedWorker / WS Manager]
          (Offline History)             (Heartbeat + Backoff + HTTP Catch-up)`,
        components: [
          {
            name: 'SocketManager',
            responsibility: 'Maintains WebSocket lifecycle, heartbeat pings, exponential backoff reconnect, and gap catch-up.',
            layer: 'Network',
          },
          {
            name: 'OutboxQueue',
            responsibility: 'Persists unsent messages with `clientMessageId` and flushes them in FIFO order on reconnect.',
            layer: 'Storage',
          },
          {
            name: 'MessageTimeline',
            responsibility: 'Bottom-anchored virtualized list preserving scroll offset when prepending older pages.',
            layer: 'UI',
          },
          {
            name: 'PresenceController',
            responsibility: 'Debounces outbound typing events (every 3s) and auto-expires remote typing after 5s.',
            layer: 'State',
          },
        ],
        keyDecisions: [
          {
            decision: 'Real-time Transport',
            choice: 'WebSockets for live events + REST for history pagination & gap catch-up',
            rationale: 'WS gives low-latency bidirectional push; REST leverages HTTP caching and clean pagination for history.',
            tradeoff: 'Must reconcile sequence numbers on reconnect so no messages are missed during brief drops.',
          },
          {
            decision: 'Optimistic Deduplication',
            choice: 'Client-generated UUID (`clientMessageId`) echoed back by server',
            rationale: 'Allows instant optimistic bubble rendering and clean replacement when the authoritative server ACK arrives.',
            tradeoff: 'Server must store/deduplicate `clientMessageId` within a sliding window.',
          },
          {
            decision: 'Multi-tab Sync',
            choice: 'BroadcastChannel (or SharedWorker where supported) with leader election',
            rationale: 'Prevents 10 open tabs from opening 10 redundant WebSockets and keeps unread counts synced.',
            tradeoff: 'Needs clean leader failover when the leader tab is closed.',
          },
        ],
      },
      dataModel: {
        summary:
          'Index messages by `channelId` sorted by server `seq` while tracking optimistic pending messages by `clientMessageId`.',
        entities: [
          {
            name: 'Channel',
            fields: ['id', 'name', 'lastMessageId', 'lastReadSeq', 'unreadCount', 'muted'],
            source: 'Server',
          },
          {
            name: 'Message',
            fields: ['id', 'clientMessageId', 'channelId', 'senderId', 'body', 'seq', 'status', 'createdAt'],
            source: 'Server',
          },
          {
            name: 'OutboxItem',
            fields: ['clientMessageId', 'channelId', 'body', 'retryCount', 'nextRetryAt'],
            source: 'Client',
          },
        ],
        normalizedExample: `interface ChatStore {
  channels: Record<string, Channel>
  messagesById: Record<string, Message>
  channelMessageIds: Record<string, string[]>  // Ordered by seq
  typingByChannel: Record<string, Record<string, number>> // userId -> expiresAt
  connectionState: 'connected' | 'reconnecting' | 'offline'
}`,
        cachingStrategy:
          'IndexedDB stores the last 100 messages per active channel + pending outbox queue; on WS reconnect, fetch `GET /messages?afterSeq={lastSeq}` to heal any missed gap.',
      },
      interface: {
        summary:
          'Pair idempotent WebSocket frames with REST endpoints for history and read-receipt batching.',
        endpoints: [
          {
            protocol: 'WebSocket',
            name: 'send_message → message_ack',
            request: '{ type: "send_message", clientMessageId, channelId, body }',
            response: '{ type: "message_ack", clientMessageId, serverId, seq, createdAt }',
            notes: 'Replaces optimistic message status from `sending` to `sent` and locks canonical `seq`.',
          },
          {
            protocol: 'REST',
            name: 'GET /api/channels/:id/messages?beforeSeq={seq}&limit=50',
            request: 'beforeSeq or afterSeq, limit',
            response: '{ messages: Message[], hasMore: boolean }',
            notes: 'Supports both upward history pagination and reconnect gap catch-up.',
          },
          {
            protocol: 'REST',
            name: 'POST /api/channels/:id/read',
            request: '{ lastReadSeq: number }',
            response: '{ unreadCount: 0 }',
            notes: 'Throttled (e.g. once per 2s or on visibilitychange) to avoid spamming on fast scroll.',
          },
        ],
        componentProps: `interface MessageTimelineProps {
  channelId: string
  messages: Message[]
  onLoadOlder: () => Promise<void>
  onRetryMessage: (clientMessageId: string) => void
  onMarkRead: (seq: number) => void
}`,
      },
      optimizations: {
        summary:
          'Maintain scroll stability, prevent reconnect storms, and keep unread state accurate.',
        items: [
          {
            category: 'UX & Resilience',
            title: 'Scroll Anchor Preservation on Prepend',
            technique: 'Measure `scrollHeight` before prepending older messages and adjust `scrollTop += newScrollHeight - oldScrollHeight` inside `useLayoutEffect`.',
            impact: 'Eliminates visual jump when loading earlier chat history.',
          },
          {
            category: 'Network',
            title: 'Exponential Backoff with Full Jitter',
            technique: 'Reconnect after `random(0, min(30s, base * 2^attempt))` + immediately trigger on `window.online` event.',
            impact: 'Prevents thundering-herd reconnect storms when a server restarts.',
          },
          {
            category: 'Performance',
            title: 'Throttled Typing & Batched Read Receipts',
            technique: 'Emit typing events at most once every 3s; batch read receipts per channel rather than per message.',
            impact: 'Cuts non-essential socket traffic by >80% in active group channels.',
          },
          {
            category: 'Accessibility',
            title: 'Smart Auto-Scroll & Screen-Reader Announcements',
            technique: 'Only auto-scroll to bottom when the user is already near the bottom; announce new messages politely via `aria-live`.',
            impact: 'Never yanks a user reading older history while keeping live updates accessible.',
          },
        ],
      },
    },
    checklist: [
      { id: 'ch-r1', stage: 'R', prompt: 'Covered optimistic states (sending/sent/failed) and multi-tab constraints.' },
      { id: 'ch-a1', stage: 'A', prompt: 'Combined WebSocket live events with REST history pagination & reconnect catch-up.' },
      { id: 'ch-d1', stage: 'D', prompt: 'Used `clientMessageId` for idempotent deduplication and IndexedDB outbox.' },
      { id: 'ch-i1', stage: 'I', prompt: 'Throttled typing indicators and batched read receipts.' },
      { id: 'ch-o1', stage: 'O', prompt: 'Preserved scroll anchor on prepend and added jittered reconnect backoff.' },
    ],
    tradeoffQuiz: [
      {
        id: 'ch-q1',
        stage: 'D',
        question: 'Why does the client generate a `clientMessageId` (UUID) before sending a chat message?',
        options: [
          'To replace server-side authentication tokens.',
          'To render the message optimistically and deduplicate retries so the same message is never shown or stored twice.',
          'To compress WebSocket payloads.',
          'Because servers cannot generate IDs.',
        ],
        correctIndex: 1,
        explanation:
          'If a network drop occurs before the ACK returns, retrying with the same `clientMessageId` lets the server and client reconcile the exact optimistic bubble without duplicates.',
      },
      {
        id: 'ch-q2',
        stage: 'O',
        question: 'Why add random jitter to WebSocket exponential backoff?',
        options: [
          'To make animations feel smoother.',
          'To prevent thousands of disconnected clients from reconnecting at the exact same millisecond (thundering herd).',
          'To bypass browser CORS restrictions.',
          'To guarantee FIFO ordering across all users.',
        ],
        correctIndex: 1,
        explanation:
          'Without jitter, synchronized reconnect waves hammer the backend simultaneously and can trigger cascading outages.',
      },
    ],
  },
  {
    id: 'radio-ecommerce-catalog',
    title: 'E-Commerce Storefront & Checkout',
    subtitle: 'Faceted search, URL-synced filters, and idempotent checkout flow',
    difficulty: 'Intermediate',
    estimatedMinutes: 40,
    companies: ['amazon', 'stripe', 'airbnb'],
    tags: ['SSR & SEO', 'URL State', 'Idempotent Checkout', 'Core Web Vitals'],
    summary:
      'Design a high-conversion E-Commerce product catalog, cart, and checkout experience (Amazon / Shopify / Stripe) optimizing LCP/INP for SEO, shareable URL-synced faceted filters, and bulletproof idempotent payments.',
    accentColor: '#38bdf8',
    relatedUiProblemId: 'ui-star-rating',
    radio: {
      requirements: {
        summary:
          'Align on SEO requirements, inventory freshness, guest vs authenticated cart merging, and payment safety.',
        functional: [
          'Product listing grid with multi-facet filtering (price, rating, brand), sorting, and pagination.',
          'Shareable, back-button-friendly URL state for all active filters.',
          'Persistent shopping cart synced across tabs/devices with optimistic quantity updates.',
          'Multi-step checkout with address validation, promo codes, and idempotent payment submission.',
        ],
        nonFunctional: [
          'SEO-crawlable product and category pages with strong Core Web Vitals (LCP < 2.0s, CLS < 0.05).',
          'Zero double-charges even if the user double-clicks "Pay" or refreshes mid-request.',
          'Strict PCI scope isolation (payment inputs hosted in sandboxed provider iframes).',
          'Full keyboard & screen-reader support across filter drawers, modals, and form errors.',
        ],
        outOfScope: [
          'Warehouse logistics, tax calculation engine internals, and fraud ML scoring.',
        ],
        clarifyingQuestions: [
          'How volatile is inventory — do we reserve stock in cart or validate at checkout?',
          'Are we supporting international currencies and locales?',
          'Do we need SSR/ISR for category & product pages for organic search traffic?',
        ],
      },
      architecture: {
        summary:
          'Use SSR/ISR for crawlable catalog & PDP pages, URL query params as the single source of truth for filters, and isolated payment iframes for PCI compliance.',
        diagramAscii: `[URL SearchParams] ──▶ [CatalogPage (SSR + Hydration)]
                              │
         ┌────────────────────┼────────────────────┐
         ▼                    ▼                    ▼
  [FacetFilterBar]     [ProductGrid]         [CartDrawer]
  (URL-synced)      (Prefetch PDP on hover) (Optimistic + Sync)
                              │                    │
                              └─────────┬──────────┘
                                        ▼
                      [Checkout Flow + Idempotency Key]
                     (Sandboxed Payment Element Iframe)`,
        components: [
          {
            name: 'FilterStateRouter',
            responsibility: 'Serializes/parses active facets & sort order into URL query params for shareability.',
            layer: 'State',
          },
          {
            name: 'ProductGrid & Card',
            responsibility: 'Renders responsive srcset images with priority preload on above-the-fold hero cards.',
            layer: 'UI',
          },
          {
            name: 'CartStore',
            responsibility: 'Handles optimistic add/update/remove, server price/stock reconciliation, and cross-tab sync.',
            layer: 'State',
          },
          {
            name: 'CheckoutOrchestrator',
            responsibility: 'Generates per-attempt idempotency key, locks submit button, and coordinates payment iframe.',
            layer: 'Network',
          },
        ],
        keyDecisions: [
          {
            decision: 'Filter State Location',
            choice: 'URL Query String as single source of truth',
            rationale: 'Makes filtered views bookmarkable, shareable, SSR-friendly, and native to browser Back/Forward.',
            tradeoff: 'Requires debouncing range sliders before calling `history.replaceState` to avoid history spam.',
          },
          {
            decision: 'Payment Card Handling',
            choice: 'Hosted Payment Element inside cross-origin iframe',
            rationale: 'Raw PAN/CVV never touches app JS memory, drastically reducing PCI-DSS compliance scope.',
            tradeoff: 'Styling customization is limited to provider-approved theme tokens.',
          },
        ],
      },
      dataModel: {
        summary:
          'Treat server pricing and inventory as authoritative at checkout while keeping cart edits snappy on the client.',
        entities: [
          {
            name: 'ProductSummary',
            fields: ['id', 'slug', 'title', 'priceCents', 'currency', 'rating', 'reviewCount', 'imageUrl', 'inStock'],
            source: 'Server',
          },
          {
            name: 'CartState',
            fields: ['cartId', 'items: [{ productId, qty, unitPriceCents }]', 'subtotalCents', 'version'],
            source: 'Server',
          },
          {
            name: 'CheckoutIntent',
            fields: ['idempotencyKey', 'shippingAddress', 'paymentIntentId', 'status'],
            source: 'Client',
          },
        ],
        normalizedExample: `// Always store money in integer minor units (cents) — never floats!
interface CartItem {
  productId: string
  quantity: number
  unitPriceCents: number
  currency: 'USD' | 'EUR' | 'INR'
}`,
        cachingStrategy:
          'CDN/ISR cache for product descriptions & images (stale-while-revalidate), but bypass cache for live inventory & checkout totals.',
      },
      interface: {
        summary:
          'Use idempotency headers on checkout and optimistic concurrency versions on cart mutations.',
        endpoints: [
          {
            protocol: 'REST',
            name: 'GET /api/products?category=audio&minRating=4&sort=price_asc&page=1',
            request: 'URL-encoded facet params',
            response: '{ items: ProductSummary[], facets: FacetCounts, total: number }',
            notes: 'Returns facet counts alongside items so disabled/zero-result filters are immediately visible.',
          },
          {
            protocol: 'REST',
            name: 'POST /api/checkout/confirm',
            request: 'Header: Idempotency-Key: <uuid>, Body: { cartId, paymentMethodId }',
            response: '{ orderId, status: "paid" | "requires_action" }',
            notes: 'Server deduplicates identical keys so network retries never double-charge.',
          },
        ],
        componentProps: `interface FacetFilterBarProps {
  facets: FacetGroup[]
  activeFilters: Record<string, string[]>
  onChange: (next: Record<string, string[]>) => void
}`,
      },
      optimizations: {
        summary:
          'Directly tie frontend performance optimizations to conversion rate and payment reliability.',
        items: [
          {
            category: 'Performance',
            title: 'LCP Priority Hints & Image Preloading',
            technique: 'Add `fetchpriority="high"` to the hero / first-row product images and `loading="lazy"` below the fold.',
            impact: 'Improves LCP by 300–600ms and directly lifts organic search rankings.',
          },
          {
            category: 'UX & Resilience',
            title: 'Idempotent Submit + Price-Change Reconciliation',
            technique: 'Disable button while submitting, attach `Idempotency-Key`, and clearly highlight if an item’s price/stock changed before final capture.',
            impact: 'Eliminates duplicate charges and builds checkout trust.',
          },
          {
            category: 'Accessibility',
            title: 'Accessible Form Validation & Error Summary',
            technique: 'Link field errors via `aria-describedby`, set `aria-invalid="true"`, and focus the first invalid field on submit.',
            impact: 'Reduces checkout drop-off for keyboard and assistive-tech shoppers.',
          },
        ],
      },
    },
    checklist: [
      { id: 'ec-r1', stage: 'R', prompt: 'Addressed SEO/SSR requirements and Core Web Vitals targets.' },
      { id: 'ec-a1', stage: 'A', prompt: 'Used URL query params as single source of truth for faceted filters.' },
      { id: 'ec-d1', stage: 'D', prompt: 'Stored prices in integer cents and treated server totals as authoritative.' },
      { id: 'ec-i1', stage: 'I', prompt: 'Included `Idempotency-Key` header on checkout confirmation.' },
      { id: 'ec-o1', stage: 'O', prompt: 'Isolated PCI card inputs in a hosted iframe and prioritized LCP images.' },
    ],
    tradeoffQuiz: [
      {
        id: 'ec-q1',
        stage: 'I',
        question: 'A shopper clicks "Pay Now", the network times out, and they click "Pay Now" again. How do you prevent a double charge?',
        options: [
          'Only disable the button in CSS.',
          'Generate a unique `Idempotency-Key` per checkout attempt and send it in the header so the server deduplicates retries.',
          'Store a boolean in `window.paid = true`.',
          'Ask the user to check their bank statement before retrying.',
        ],
        correctIndex: 1,
        explanation:
          'Client-only button disabling breaks on page refresh or network timeout. Server-enforced idempotency keys guarantee at-most-once payment capture.',
      },
      {
        id: 'ec-q2',
        stage: 'D',
        question: 'Why should monetary values be represented as integer minor units (e.g. `1999` cents) instead of floating-point dollars (`19.99`)?',
        options: [
          'JSON does not support decimal numbers.',
          'IEEE-754 floating-point arithmetic introduces rounding errors (e.g. `0.1 + 0.2 === 0.30000000000000004`).',
          'Integers automatically convert between currencies.',
          'Browsers render integers faster than floats.',
        ],
        correctIndex: 1,
        explanation:
          'Binary floating-point cannot represent many base-10 decimals exactly, causing penny discrepancies in cart totals and tax calculations.',
      },
    ],
  },
]
