import type { TimelinePortalEvent } from './timelinePortalCarouselModel'

export type TimelineBranchId =
  | 'trunk'
  | 'quarnivor'
  | 'corporate'
  | 'singularity'
  | 'pruned'

export type TimelineBodyType =
  | 'singularity'
  | 'planet'
  | 'nebula'
  | 'black-hole'
  | 'citadel'
  | 'derelict'
  | 'beacon'
  | 'redacted'

export type TimelineEdgeKind =
  | 'causal'
  | 'branch'
  | 'retrocausal'
  | 'loop'
  | 'pruned'

export type TimelineSpacetimeEdge = {
  id: string
  fromIndex: number
  toIndex: number
  kind: TimelineEdgeKind
  branchId: TimelineBranchId
  label?: string
}

export type TimelineSpacetimeNode = {
  index: number
  id: string
  title: string
  year: number
  eraKey: string
  branchId: TimelineBranchId
  bodyType: TimelineBodyType
  isKeyEvent: boolean
  isRedacted: boolean
  redactedHint?: string
  worldPos: [number, number, number]
  mapPos: [number, number, number]
  corruptionLevel: number
  retrocausalTargetIndex: number | null
  retrocausalLabel?: string
}

export type TimelineSpacetimeGraph = {
  nodes: TimelineSpacetimeNode[]
  edges: TimelineSpacetimeEdge[]
  publishedCount: number
  branchLabels: Array<{
    branchId: TimelineBranchId
    label: string
    color: string
    worldPos: [number, number, number]
    mapPos: [number, number, number]
  }>
}

export const TIMELINE_BRANCH_COLORS: Record<TimelineBranchId, string> = {
  trunk: '#67e8f9',
  quarnivor: '#f472b6',
  corporate: '#facc15',
  singularity: '#c084fc',
  pruned: '#fb7185',
}

export const TIMELINE_BRANCH_NAMES: Record<TimelineBranchId, string> = {
  trunk: 'Prime Trunk',
  quarnivor: 'Quarnivor Root',
  corporate: 'Corporate Root',
  singularity: 'Singularity Root',
  pruned: 'Pruned Branch',
}

type PrunedNodeSpec = {
  id: string
  title: string
  year: number
  eraKey: string
  parentSlug: string
  offset3d: [number, number, number]
  offsetMap: [number, number, number]
  hint: string
}

const PRUNED_NODE_SPECS: readonly PrunedNodeSpec[] = [
  {
    id: 'redacted/celsius-timeline',
    title: 'REDACTED // CELSIUS BRANCH',
    year: 28042,
    eraKey: 'singularity-conflict',
    parentSlug: 'timelines/the-miranda-incident',
    offset3d: [-155, 78, -110],
    offsetMap: [-42, 86, 18],
    hint: 'TEMPORAL SECURITY 773-B: Alternate Celsius timeline where Miranda was not iron-bombed. Pruned.',
  },
  {
    id: 'redacted/bibimbap-loop-271',
    title: 'REDACTED // LOOP #271',
    year: 28042,
    eraKey: 'singularity-conflict',
    parentSlug: 'timelines/the-miranda-incident',
    offset3d: [148, 86, -95],
    offsetMap: [46, 94, -14],
    hint: 'RW-78 MEMORY CRYSTAL: 1,342 causal iterations trapped in Bibimbap Saloon. Directive 42 active.',
  },
  {
    id: 'redacted/ouroboros-sump',
    title: 'REDACTED // OUROBOROS SUMP',
    year: 33500,
    eraKey: 'golden-age',
    parentSlug: 'timelines/corporate-empire',
    offset3d: [168, -72, -120],
    offsetMap: [48, -84, 16],
    hint: 'SECTOR 12 OFF-MAP: Closed timelike culinary loop. Reservation booked in your own future.',
  },
  {
    id: 'redacted/purple-force-rift',
    title: 'REDACTED // PURPLE FORCE',
    year: 28144,
    eraKey: 'conflict-epoch',
    parentSlug: 'timelines/snuggaliod-emergence',
    offset3d: [-152, -78, -135],
    offsetMap: [38, -90, -16],
    hint: 'EXTRADIMENSIONAL ECHO: Phase-shifting anomaly bridging Quarnivor ruins and Miranda.',
  },
]

function hashString(value: string, salt = 0): number {
  let hash = (2166136261 ^ salt) >>> 0
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i)
    hash = Math.imul(hash, 16777619) >>> 0
  }
  return (hash % 10000) / 10000
}

export function classifyEventBranch(
  event: TimelinePortalEvent,
): TimelineBranchId {
  const era = event.era ?? 'unknown'
  const slug = event.slug

  if (
    era === 'ancient-epoch' ||
    era === 'awakening-era' ||
    slug === 'timeline' ||
    slug === 'explainer' ||
    slug === 'timelines/scattering-and-silence'
  ) {
    return 'trunk'
  }
  if (
    era === 'conflict-epoch' ||
    slug.includes('snugg') ||
    slug.includes('spork') ||
    slug.includes('qarnivor')
  ) {
    return 'quarnivor'
  }
  if (
    era === 'golden-age' ||
    era === 'preservation-era' ||
    slug.includes('cookbook') ||
    slug.includes('meat-cake') ||
    slug.includes('zelephant') ||
    slug.includes('sad-snax') ||
    slug.includes('the-dip') ||
    slug.includes('corporate') ||
    slug.includes('mega-meal-explained')
  ) {
    return 'corporate'
  }
  return 'singularity'
}

export function classifyEventBodyType(
  event: TimelinePortalEvent,
): TimelineBodyType {
  const slug = event.slug
  const type = event.contentType ?? ''
  if (slug === 'timeline' || slug === 'timelines/quantum-time-travel') {
    return 'singularity'
  }
  if (
    slug === 'timelines/singularity-battle' ||
    slug === 'timelines/end-of-time'
  ) {
    return 'black-hole'
  }
  if (
    slug === 'timelines/scattering-and-silence' ||
    slug === 'timelines/the-miranda-incident'
  ) {
    return 'nebula'
  }
  if (
    slug === 'timelines/the-forgotten-masses' ||
    slug === 'timelines/digital-awakening' ||
    slug === 'timelines/spork-uprising' ||
    slug === 'timelines/snuggaliod-emergence'
  ) {
    return 'planet'
  }
  if (
    slug === 'timelines/the-first-singularities' ||
    slug === 'timelines/competing-singularities' ||
    slug === 'timelines/corporate-empire' ||
    slug === 'meat-cake'
  ) {
    return 'citadel'
  }
  if (
    slug === 'timelines/metadata-sentience' ||
    slug === 'puppy-rescue-rations'
  ) {
    return 'derelict'
  }
  if (type === 'video' || type === 'store' || type === 'cookbook') {
    return 'beacon'
  }
  return event.isKeyEvent ? 'singularity' : 'beacon'
}

function getNodeCorruptionLevel(
  event: TimelinePortalEvent,
  branchId: TimelineBranchId,
): number {
  const slug = event.slug
  if (
    slug === 'timelines/the-miranda-incident' ||
    slug === 'timelines/singularity-battle' ||
    slug === 'timelines/end-of-time'
  ) {
    return 0.85
  }
  if (
    slug === 'timelines/snuggaliod-emergence' ||
    slug === 'timelines/quantum-time-travel' ||
    slug === 'timelines/metadata-sentience'
  ) {
    return 0.65
  }
  if (branchId === 'singularity' || branchId === 'quarnivor') return 0.45
  if (branchId === 'corporate') return 0.3
  return 0.15
}

export function buildTimelineSpacetimeGraph(
  events: TimelinePortalEvent[],
): TimelineSpacetimeGraph {
  const nodes: TimelineSpacetimeNode[] = []
  const edges: TimelineSpacetimeEdge[] = []
  const slugToIndex = new Map<string, number>()

  const branchLists: Record<
    Exclude<TimelineBranchId, 'pruned'>,
    TimelinePortalEvent[]
  > = {
    trunk: [],
    quarnivor: [],
    corporate: [],
    singularity: [],
  }

  const branchOrder = new Map<
    number,
    { branchId: TimelineBranchId; rank: number; count: number }
  >()

  events.forEach(event => {
    const branch = classifyEventBranch(event)
    if (branch !== 'pruned') branchLists[branch].push(event)
  })

  const branchCounters: Record<Exclude<TimelineBranchId, 'pruned'>, number> = {
    trunk: 0,
    quarnivor: 0,
    corporate: 0,
    singularity: 0,
  }

  events.forEach((event, index) => {
    const branch = classifyEventBranch(event)
    if (branch !== 'pruned') {
      const rank = branchCounters[branch]++
      branchOrder.set(index, {
        branchId: branch,
        rank,
        count: Math.max(1, branchLists[branch].length),
      })
    }
    if (!slugToIndex.has(event.slug)) slugToIndex.set(event.slug, index)
  })

  const trunkLength = Math.max(1, branchLists.trunk.length)
  // Deep-space sector spacing (~165–220 units per leg so each branch takes minutes to traverse)
  const legStepZ = 175
  const splitZ = -48 - trunkLength * legStepZ
  const mapSplitX = -260 + trunkLength * 22

  // 1. Place all published events along the 3D curving root tree and 2D tree-root overview
  events.forEach((event, index) => {
    const info = branchOrder.get(index) ?? {
      branchId: 'trunk' as TimelineBranchId,
      rank: index,
      count: Math.max(1, events.length),
    }
    const branchId = info.branchId
    const t = info.count <= 1 ? 0 : info.rank / (info.count - 1)
    const jx = (hashString(event.slug, 11) - 0.5) * 2
    const jy = (hashString(event.slug, 29) - 0.5) * 2
    const jz = (hashString(event.slug, 47) - 0.5) * 2

    let worldPos: [number, number, number]
    let mapPos: [number, number, number]

    if (branchId === 'trunk') {
      const step = info.rank
      const swayX =
        Math.sin(step * 0.52) * 48 + jx * (event.isKeyEvent ? 18 : 34)
      const swayY =
        Math.cos(step * 0.41) * 26 + jy * (event.isKeyEvent ? 12 : 24)
      const z = -48 - step * legStepZ + jz * 16
      worldPos = [swayX, swayY, z]

      const mx = -260 + step * 22 + jx * 4
      const my = Math.sin(step * 0.45) * 16 + jy * (event.isKeyEvent ? 10 : 28)
      mapPos = [mx, my, jz * 14]
    } else if (branchId === 'quarnivor') {
      // Veers LEFT (-X) and DOWN (-Y) from Scattering & Silence
      const depth = info.rank + 1
      const curve = Math.pow(depth, 1.07)
      worldPos = [
        -120 - curve * 118 + jx * 28,
        -34 - curve * 32 + Math.sin(depth * 0.75) * 24 + jy * 18,
        splitZ - depth * 185 + jz * 20,
      ]
      mapPos = [
        mapSplitX + depth * 44 + jx * 8,
        -38 - depth * 28 - Math.sin(t * Math.PI) * 18 + jy * 14,
        -12 + jz * 16,
      ]
    } else if (branchId === 'corporate') {
      // Veers RIGHT (+X) and slightly MID/UP from Scattering & Silence
      const depth = info.rank + 1
      const curve = Math.pow(depth, 1.06)
      worldPos = [
        120 + curve * 112 + jx * 28,
        18 - curve * 12 + Math.cos(depth * 0.65) * 28 + jy * 18,
        splitZ - depth * 180 + jz * 20,
      ]
      mapPos = [
        mapSplitX + depth * 38 + jx * 9,
        -12 + depth * 12 + Math.cos(t * Math.PI) * 16 + jy * 16,
        14 + jz * 14,
      ]
    } else {
      // Singularity / Retrocausal Root climbs CENTER-UP (+Y) deep into time
      const depth = info.rank + 1
      const curve = Math.pow(depth, 1.05)
      worldPos = [
        Math.sin(depth * 0.62) * 76 + jx * 26,
        64 + curve * 52 + jy * 20,
        splitZ - depth * 205 + jz * 20,
      ]
      mapPos = [
        mapSplitX + depth * 42 + jx * 8,
        42 + depth * 26 + Math.sin(t * Math.PI) * 14 + jy * 12,
        jz * 18,
      ]
    }

    nodes.push({
      index,
      id: event.slug,
      title: event.title,
      year: event.year,
      eraKey: event.era ?? 'unknown',
      branchId,
      bodyType: classifyEventBodyType(event),
      isKeyEvent: Boolean(event.isKeyEvent),
      isRedacted: false,
      worldPos,
      mapPos,
      corruptionLevel: getNodeCorruptionLevel(event, branchId),
      retrocausalTargetIndex: null,
    })
  })

  // 2. Wire sequential causal tree-root edges along each branch
  const branchIndices: Record<Exclude<TimelineBranchId, 'pruned'>, number[]> = {
    trunk: [],
    quarnivor: [],
    corporate: [],
    singularity: [],
  }
  nodes.forEach(node => {
    if (node.branchId !== 'pruned')
      branchIndices[node.branchId].push(node.index)
  })

  const splitNodeIndex =
    slugToIndex.get('timelines/scattering-and-silence') ??
    branchIndices.trunk[branchIndices.trunk.length - 1] ??
    0

  for (const branchId of [
    'trunk',
    'quarnivor',
    'corporate',
    'singularity',
  ] as const) {
    const list = branchIndices[branchId]
    if (branchId !== 'trunk' && list.length > 0) {
      edges.push({
        id: `fork-${splitNodeIndex}-${list[0]}`,
        fromIndex: splitNodeIndex,
        toIndex: list[0],
        kind: 'branch',
        branchId,
        label: TIMELINE_BRANCH_NAMES[branchId],
      })
    }
    for (let i = 0; i < list.length - 1; i++) {
      edges.push({
        id: `causal-${branchId}-${list[i]}-${list[i + 1]}`,
        fromIndex: list[i],
        toIndex: list[i + 1],
        kind: 'causal',
        branchId,
      })
    }
  }

  // 3. Append the 4 locked/corrupted REDACTED pruned-branch nodes
  for (const spec of PRUNED_NODE_SPECS) {
    const parentIndex = slugToIndex.get(spec.parentSlug)
    if (parentIndex === undefined) continue
    const parent = nodes[parentIndex]
    const index = nodes.length
    nodes.push({
      index,
      id: spec.id,
      title: spec.title,
      year: spec.year,
      eraKey: spec.eraKey,
      branchId: 'pruned',
      bodyType: 'redacted',
      isKeyEvent: true,
      isRedacted: true,
      redactedHint: spec.hint,
      worldPos: [
        parent.worldPos[0] + spec.offset3d[0],
        parent.worldPos[1] + spec.offset3d[1],
        parent.worldPos[2] + spec.offset3d[2],
      ],
      mapPos: [
        parent.mapPos[0] + spec.offsetMap[0],
        parent.mapPos[1] + spec.offsetMap[1],
        parent.mapPos[2] + spec.offsetMap[2],
      ],
      corruptionLevel: 1,
      retrocausalTargetIndex: parentIndex,
      retrocausalLabel: 'RETURN TO CANON TRUNK',
    })
    edges.push({
      id: `pruned-${parentIndex}-${index}`,
      fromIndex: parentIndex,
      toIndex: index,
      kind: 'pruned',
      branchId: 'pruned',
      label: 'PRUNED TIMELINE',
    })
  }

  // 4. Add canonical backward-jumping retrocausal & time-loop arcs
  const retrocausalPairs: Array<{
    fromSlug: string
    toSlug: string
    kind: 'retrocausal' | 'loop'
    label: string
  }> = [
    {
      fromSlug: 'timelines/singularity-battle',
      toSlug: 'timelines/the-miranda-incident',
      kind: 'retrocausal',
      label: 'IRON BOMBING RETRO-STRIKE',
    },
    {
      fromSlug: 'timelines/quantum-time-travel',
      toSlug: 'timelines/the-first-singularities',
      kind: 'retrocausal',
      label: 'PROMETHEUS QUANTUM AGENT',
    },
    {
      fromSlug: 'timelines/quantum-time-travel',
      toSlug: 'timeline',
      kind: 'retrocausal',
      label: 'PRIMORDIAL ECHO JUMP',
    },
    {
      fromSlug: 'timelines/end-of-time',
      toSlug: 'timeline',
      kind: 'loop',
      label: 'QUANTUM WHISPER REBIRTH',
    },
    {
      fromSlug: 'timelines/snuggaliod-emergence',
      toSlug: 'timelines/the-miranda-incident',
      kind: 'retrocausal',
      label: 'PURPLE FORCE BRIDGE',
    },
    {
      fromSlug: 'timelines/metadata-sentience',
      toSlug: 'timelines/the-forgotten-masses',
      kind: 'retrocausal',
      label: '30,500YR MEMORY ECHO',
    },
  ]

  for (const arc of retrocausalPairs) {
    const fromIndex = slugToIndex.get(arc.fromSlug)
    const toIndex = slugToIndex.get(arc.toSlug)
    if (fromIndex === undefined || toIndex === undefined) continue
    edges.push({
      id: `${arc.kind}-${fromIndex}-${toIndex}`,
      fromIndex,
      toIndex,
      kind: arc.kind,
      branchId: nodes[fromIndex].branchId,
      label: arc.label,
    })
    if (nodes[fromIndex].retrocausalTargetIndex === null) {
      nodes[fromIndex].retrocausalTargetIndex = toIndex
      nodes[fromIndex].retrocausalLabel = arc.label
    }
  }

  const branchLabels: TimelineSpacetimeGraph['branchLabels'] = []
  for (const branchId of [
    'trunk',
    'quarnivor',
    'corporate',
    'singularity',
  ] as const) {
    const list = branchIndices[branchId]
    if (list.length === 0) continue
    const anchor = nodes[list[Math.floor(list.length / 2)]]
    branchLabels.push({
      branchId,
      label: TIMELINE_BRANCH_NAMES[branchId],
      color: TIMELINE_BRANCH_COLORS[branchId],
      worldPos: [
        anchor.worldPos[0],
        anchor.worldPos[1] + 2.6,
        anchor.worldPos[2],
      ],
      mapPos: [anchor.mapPos[0], anchor.mapPos[1] + 22, anchor.mapPos[2]],
    })
  }

  return {
    nodes,
    edges,
    publishedCount: events.length,
    branchLabels,
  }
}
