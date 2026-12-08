import type { TimelinePortalEvent } from './timelinePortalCarouselModel'

export type TimelineBranchId =
  | 'trunk'
  | 'quarnivor'
  | 'corporate'
  | 'singularity'
  | 'pruned'

export type TimelineSceneMode = 'fault-line' | 'sidescroller' | 'spiral-vortex'

export type TimelineRealmId =
  | 'primordial-seam'
  | 'orbital-graveyard'
  | 'diaspora-vortex'
  | 'quarnivor-wastes'
  | 'alpha-omega-rift'
  | 'neon-abyss'
  | 'terminal-void'

export type TimelineBodyType =
  | 'singularity'
  | 'planet'
  | 'planet-giant'
  | 'brown-dwarf'
  | 'nebula'
  | 'black-hole'
  | 'citadel'
  | 'derelict'
  | 'beacon'
  | 'redacted'
  | 'leviathan'
  | 'void-tentacle'
  | 'spiral-rift'

export type TimelineEdgeKind =
  | 'causal'
  | 'branch'
  | 'retrocausal'
  | 'loop'
  | 'pruned'

export type TimelineRealmPhysics = {
  /** Short HUD tag describing how the ship handles in this realm */
  label: string
  maxSpeed: number
  boostSpeed: number
  accel: number
  drag: number
  /** True low-drag Newtonian vacuum (Stage III slingshots) */
  newtonian?: boolean
  /** Opposing horizontal temporal shear (+X for y > 0, -X for y < 0) */
  shearCurrentX?: number
}

export type TimelineRealmSpec = {
  id: TimelineRealmId
  name: string
  subtitle: string
  sceneMode: TimelineSceneMode
  eraKey: string
  branchId: TimelineBranchId
  backdropSrc: string
  backdropOpacity: number
  atmosphereTint: string
  physics: TimelineRealmPhysics
  boundsX: number
  boundsY: number
  boundsZ: number
}

export type TimelineAmbientEntity = {
  id: string
  realmId: TimelineRealmId
  kind:
    | 'brown-dwarf'
    | 'planet-giant'
    | 'leviathan'
    | 'void-tentacle'
    | 'nebula'
    | 'derelict'
    | 'beacon'
  pos: [number, number, number]
  parallax: number
  baseSize: number
  coreColor: string
  glowColor: string
  driftSpeed: number
  phase: number
  corruptionAura: number
}

export type TimelineRealmPortal = {
  id: string
  fromRealmId: TimelineRealmId
  toRealmId: TimelineRealmId
  targetNodeIndex: number
  label: string
  isRetrocausal: boolean
  pos: [number, number, number]
  color: string
}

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
  realmId: TimelineRealmId
  branchId: TimelineBranchId
  bodyType: TimelineBodyType
  displayRadius: number
  isKeyEvent: boolean
  isRedacted: boolean
  redactedHint?: string
  /** Position inside its vast 2D/2.5D realm */
  worldPos: [number, number, number]
  /** Position on the sprawling, asymmetric deep-space star chart */
  mapPos: [number, number, number]
  corruptionLevel: number
  retrocausalTargetIndex: number | null
  retrocausalLabel?: string
}

export type TimelineSpacetimeGraph = {
  realms: Record<TimelineRealmId, TimelineRealmSpec>
  nodes: TimelineSpacetimeNode[]
  edges: TimelineSpacetimeEdge[]
  ambientEntities: TimelineAmbientEntity[]
  portals: TimelineRealmPortal[]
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
  trunk: 'Deep Origin',
  quarnivor: 'Quarnivor Void',
  corporate: 'Orion Spur',
  singularity: 'Rift Sector',
  pruned: 'Uncharted Abyss',
}

export const TIMELINE_REALMS: Record<TimelineRealmId, TimelineRealmSpec> = {
  'primordial-seam': {
    id: 'primordial-seam',
    name: 'The First Distinction',
    subtitle: 'Fault-line drift — thin horizon of light between empty voids',
    sceneMode: 'fault-line',
    eraKey: 'ancient-epoch',
    branchId: 'trunk',
    backdropSrc: '/assets/banner/posters/universe-poster.webp',
    backdropOpacity: 0.72,
    atmosphereTint: 'rgba(14, 165, 233, 0.1)',
    physics: {
      label: 'HORIZON DRIFT',
      maxSpeed: 440,
      boostSpeed: 980,
      accel: 3.4,
      drag: 0.95,
    },
    boundsX: 16000,
    boundsY: 5600,
    boundsZ: 1000,
  },
  'orbital-graveyard': {
    id: 'orbital-graveyard',
    name: 'Prime Orbital Expanse',
    subtitle: 'Crisp orbital RCS — derelict arrays & sweeping light-cones',
    sceneMode: 'sidescroller',
    eraKey: 'awakening-era',
    branchId: 'trunk',
    backdropSrc: '/posts/timeline/awakening-era.png',
    backdropOpacity: 0.68,
    atmosphereTint: 'rgba(56, 189, 248, 0.11)',
    physics: {
      label: 'ORBITAL RCS',
      maxSpeed: 470,
      boostSpeed: 1020,
      accel: 5.4,
      drag: 2.1,
    },
    boundsX: 18000,
    boundsY: 5600,
    boundsZ: 1000,
  },
  'diaspora-vortex': {
    id: 'diaspora-vortex',
    name: 'The Great Scattering',
    subtitle: 'Newtonian vacuum — slingshot around Brown-Dwarf gravity wells',
    sceneMode: 'sidescroller',
    eraKey: 'awakening-era',
    branchId: 'trunk',
    backdropSrc: '/posts/timeline/diaspora.png',
    backdropOpacity: 0.64,
    atmosphereTint: 'rgba(129, 140, 248, 0.12)',
    physics: {
      label: 'NEWTONIAN SLINGSHOT',
      maxSpeed: 1550,
      boostSpeed: 1550,
      accel: 210,
      drag: 0.14,
      newtonian: true,
    },
    boundsX: 18000,
    boundsY: 7400,
    boundsZ: 1000,
  },
  'quarnivor-wastes': {
    id: 'quarnivor-wastes',
    name: 'Irradiated Quarnivor',
    subtitle: 'Dense toxic nebula — heavy drag & acoustic stealth past predators',
    sceneMode: 'sidescroller',
    eraKey: 'conflict-epoch',
    branchId: 'quarnivor',
    backdropSrc: '/posts/timeline/conflict-era.png',
    backdropOpacity: 0.66,
    atmosphereTint: 'rgba(244, 114, 182, 0.12)',
    physics: {
      label: 'DENSE NEBULA DRAG',
      maxSpeed: 370,
      boostSpeed: 820,
      accel: 4.4,
      drag: 2.9,
    },
    boundsX: 17000,
    boundsY: 6000,
    boundsZ: 1000,
  },
  'alpha-omega-rift': {
    id: 'alpha-omega-rift',
    name: 'Colliding Timestreams',
    subtitle: 'Dual-stream temporal shear — opposing currents & 45s supernova loop',
    sceneMode: 'fault-line',
    eraKey: 'singularity-conflict',
    branchId: 'singularity',
    backdropSrc: '/posts/timeline/singularity-conflict.png',
    backdropOpacity: 0.68,
    atmosphereTint: 'rgba(192, 132, 252, 0.13)',
    physics: {
      label: 'DUAL-STREAM SHEAR',
      maxSpeed: 500,
      boostSpeed: 1080,
      accel: 3.8,
      drag: 1.1,
      shearCurrentX: 165,
    },
    boundsX: 18000,
    boundsY: 6400,
    boundsZ: 1000,
  },
  'neon-abyss': {
    id: 'neon-abyss',
    name: 'Orion Corporate Gulf',
    subtitle: 'High-speed interceptor slipstream — Quantum Sauce rifts & beacons',
    sceneMode: 'sidescroller',
    eraKey: 'golden-age',
    branchId: 'corporate',
    backdropSrc: '/posts/timeline/competing-singularities.png',
    backdropOpacity: 0.66,
    atmosphereTint: 'rgba(250, 204, 21, 0.1)',
    physics: {
      label: 'INTERCEPTOR SLIPSTREAM',
      maxSpeed: 540,
      boostSpeed: 1180,
      accel: 6.0,
      drag: 1.85,
    },
    boundsX: 17000,
    boundsY: 5800,
    boundsZ: 1000,
  },
  'terminal-void': {
    id: 'terminal-void',
    name: 'The Infinite Hunger',
    subtitle: 'Zero-G abyssal inertia — sonar ping to reveal worlds & Swarm gods',
    sceneMode: 'fault-line',
    eraKey: 'final-epoch',
    branchId: 'singularity',
    backdropSrc: '/posts/timeline/end-of-time.png',
    backdropOpacity: 0.34,
    atmosphereTint: 'rgba(45, 212, 191, 0.08)',
    physics: {
      label: 'ZERO-G INERTIA',
      maxSpeed: 340,
      boostSpeed: 760,
      accel: 1.9,
      drag: 0.42,
    },
    boundsX: 16000,
    boundsY: 6800,
    boundsZ: 1000,
  },
}

type PrunedNodeSpec = {
  id: string
  title: string
  year: number
  eraKey: string
  realmId: TimelineRealmId
  parentSlug: string
  worldPos: [number, number, number]
  mapOffset: [number, number, number]
  hint: string
}

const PRUNED_NODE_SPECS: readonly PrunedNodeSpec[] = [
  {
    id: 'redacted/celsius-timeline',
    title: 'REDACTED // CELSIUS BRANCH',
    year: 28042,
    eraKey: 'singularity-conflict',
    realmId: 'alpha-omega-rift',
    parentSlug: 'timelines/the-miranda-incident',
    worldPos: [-7400, 2650, 0],
    mapOffset: [-480, 620, 0],
    hint: 'TEMPORAL SECURITY 773-B: Alternate Celsius timeline where Miranda survived. Stranded deep above the collision seam.',
  },
  {
    id: 'redacted/bibimbap-loop-271',
    title: 'REDACTED // LOOP #271',
    year: 28042,
    eraKey: 'singularity-conflict',
    realmId: 'alpha-omega-rift',
    parentSlug: 'timelines/the-miranda-incident',
    worldPos: [8200, -2850, 0],
    mapOffset: [540, 720, 0],
    hint: 'RW-78 MEMORY CRYSTAL: 1,342 causal iterations adrift in the sub-seam abyss. Directive 42 active.',
  },
  {
    id: 'redacted/ouroboros-sump',
    title: 'REDACTED // OUROBOROS SUMP',
    year: 33500,
    eraKey: 'golden-age',
    realmId: 'neon-abyss',
    parentSlug: 'timelines/corporate-empire',
    worldPos: [9100, -2450, 0],
    mapOffset: [680, -590, 0],
    hint: 'SECTOR 12 SUB-ABYSS: Off-map culinary bootstrap loop hidden far beneath the corporate skyline.',
  },
  {
    id: 'redacted/purple-force-rift',
    title: 'REDACTED // PURPLE FORCE',
    year: 28144,
    eraKey: 'conflict-epoch',
    realmId: 'quarnivor-wastes',
    parentSlug: 'timelines/snuggaliod-emergence',
    worldPos: [-8600, -2600, 0],
    mapOffset: [-520, -680, 0],
    hint: 'EXTRADIMENSIONAL ECHO: Colossal mascot horror resonating between dead Quarnivor and Miranda.',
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

export function classifyEventRealm(
  event: TimelinePortalEvent,
): TimelineRealmId {
  const era = event.era ?? 'unknown'
  const slug = event.slug
  if (
    slug === 'timelines/scattering-and-silence' ||
    slug === 'null-cube-canteen'
  ) {
    return 'diaspora-vortex'
  }
  if (
    slug === 'timelines/end-of-time' ||
    slug === 'timelines/metadata-sentience' ||
    era === 'final-epoch' ||
    era === 'transcendent-age'
  ) {
    return 'terminal-void'
  }
  if (era === 'ancient-epoch' || slug === 'timeline' || slug === 'explainer') {
    return 'primordial-seam'
  }
  if (era === 'awakening-era') {
    return 'orbital-graveyard'
  }
  if (
    era === 'conflict-epoch' ||
    slug.includes('snugg') ||
    slug.includes('spork') ||
    slug.includes('qarnivor')
  ) {
    return 'quarnivor-wastes'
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
    return 'neon-abyss'
  }
  return 'alpha-omega-rift'
}

export function classifyEventBranch(
  event: TimelinePortalEvent,
): TimelineBranchId {
  const realmId = classifyEventRealm(event)
  return TIMELINE_REALMS[realmId].branchId
}

export function classifyEventBodyType(event: TimelinePortalEvent): {
  bodyType: TimelineBodyType
  displayRadius: number
} {
  const slug = event.slug
  const type = event.contentType ?? ''
  if (slug === 'timeline' || slug === 'timelines/quantum-time-travel') {
    return { bodyType: 'singularity', displayRadius: 190 }
  }
  if (
    slug === 'timelines/singularity-battle' ||
    slug === 'timelines/end-of-time'
  ) {
    return { bodyType: 'black-hole', displayRadius: 260 }
  }
  if (
    slug === 'timelines/scattering-and-silence' ||
    slug === 'timelines/the-miranda-incident'
  ) {
    return { bodyType: 'nebula', displayRadius: 250 }
  }
  if (
    slug === 'timelines/spork-uprising' ||
    slug === 'timelines/snuggaliod-emergence'
  ) {
    return { bodyType: 'planet-giant', displayRadius: 290 }
  }
  if (
    slug === 'timelines/the-forgotten-masses' ||
    slug === 'timelines/digital-awakening'
  ) {
    return { bodyType: 'planet', displayRadius: 220 }
  }
  if (
    slug === 'timelines/the-first-singularities' ||
    slug === 'timelines/competing-singularities' ||
    slug === 'timelines/corporate-empire' ||
    slug === 'meat-cake'
  ) {
    return { bodyType: 'citadel', displayRadius: 210 }
  }
  if (
    slug === 'timelines/metadata-sentience' ||
    slug === 'puppy-rescue-rations'
  ) {
    return { bodyType: 'derelict', displayRadius: 155 }
  }
  if (type === 'video' || type === 'store' || type === 'cookbook') {
    return {
      bodyType: hashString(slug, 71) > 0.68 ? 'brown-dwarf' : 'beacon',
      displayRadius: hashString(slug, 71) > 0.68 ? 230 : 96,
    }
  }
  return {
    bodyType: event.isKeyEvent ? 'planet' : 'beacon',
    displayRadius: event.isKeyEvent ? 185 : 92,
  }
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
  if (branchId === 'singularity' || branchId === 'quarnivor') return 0.42
  if (branchId === 'corporate') return 0.28
  return 0.14
}

function buildAmbientDeepSpace(
  realms: Record<TimelineRealmId, TimelineRealmSpec>,
): TimelineAmbientEntity[] {
  const entities: TimelineAmbientEntity[] = []
  let seed = 901

  const nextRand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }

  for (const realm of Object.values(realms)) {
    const isVortex = realm.sceneMode === 'spiral-vortex'

    // 1. Giant lonely Brown Dwarfs floating in the vast dark
    const dwarfCount = isVortex ? 7 : 5
    for (let i = 0; i < dwarfCount; i++) {
      const x = (nextRand() - 0.5) * realm.boundsX * 1.5
      const y = (nextRand() - 0.5) * realm.boundsY * 1.4
      const z = isVortex ? -1400 - nextRand() * (realm.boundsZ - 2000) : 0
      const palettes: Array<[string, string]> = [
        ['#9a3412', '#fb923c'],
        ['#7c2d12', '#f59e0b'],
        ['#581c87', '#c084fc'],
        ['#7f1d1d', '#f43f5e'],
      ]
      const [core, glow] = palettes[i % palettes.length]
      const kind =
        realm.id === 'orbital-graveyard' && i % 2 === 1
          ? 'derelict'
          : realm.id === 'diaspora-vortex' && i % 2 === 1
            ? 'beacon'
            : i % 3 === 0
              ? 'planet-giant'
              : 'brown-dwarf'
      entities.push({
        id: `dwarf-${realm.id}-${i}`,
        realmId: realm.id,
        kind,
        pos: [x, y, z],
        parallax: isVortex ? 1 : 0.34 + nextRand() * 0.36,
        baseSize:
          kind === 'derelict' || kind === 'beacon'
            ? 170 + nextRand() * 140
            : 310 + nextRand() * 290,
        coreColor: core,
        glowColor: glow,
        driftSpeed: 2 + nextRand() * 4,
        phase: nextRand() * Math.PI * 2,
        corruptionAura: 0.15,
      })
    }

    // 2. Lurking Deep-Space Horrors (Leviathans & Void Tentacles in dark reaches!)
    const horrorCount =
      realm.id === 'quarnivor-wastes' ||
      realm.id === 'alpha-omega-rift' ||
      realm.id === 'terminal-void'
        ? 6
        : 4
    for (let i = 0; i < horrorCount; i++) {
      // Lurk out in the eerie fringes / upper & lower dark abysses!
      const sideY = i % 2 === 0 ? 1 : -1
      const x = (nextRand() - 0.5) * realm.boundsX * 1.6
      const y = isVortex
        ? (nextRand() - 0.5) * realm.boundsY * 1.3
        : sideY * (realm.boundsY * (0.28 + nextRand() * 0.52))
      const z = isVortex ? -2200 - nextRand() * (realm.boundsZ - 2800) : 0
      const isTentacle = i % 2 === 1
      entities.push({
        id: `horror-${realm.id}-${i}`,
        realmId: realm.id,
        kind: isTentacle ? 'void-tentacle' : 'leviathan',
        pos: [x, y, z],
        parallax: isVortex ? 1 : 0.48 + nextRand() * 0.34,
        baseSize: 280 + nextRand() * 260,
        coreColor: isTentacle ? '#a21caf' : '#be123c',
        glowColor: isTentacle ? '#e879f9' : '#fb7185',
        driftSpeed: 6 + nextRand() * 9,
        phase: nextRand() * Math.PI * 2,
        corruptionAura: 0.85,
      })
    }
  }

  return entities
}

export function buildTimelineSpacetimeGraph(
  events: TimelinePortalEvent[],
): TimelineSpacetimeGraph {
  const nodes: TimelineSpacetimeNode[] = []
  const edges: TimelineSpacetimeEdge[] = []
  const slugToIndex = new Map<string, number>()

  // Group events by realm so each realm spaces its stars organically across vast emptiness
  const realmBuckets = new Map<TimelineRealmId, number[]>()
  for (const id of Object.keys(TIMELINE_REALMS) as TimelineRealmId[]) {
    realmBuckets.set(id, [])
  }

  events.forEach((event, index) => {
    const realmId = classifyEventRealm(event)
    realmBuckets.get(realmId)?.push(index)
    if (!slugToIndex.has(event.slug)) slugToIndex.set(event.slug, index)
  })

  // Sprawling, asymmetric star-chart region centers (thousands of units apart — NOT a neat row!)
  const realmChartAnchors: Record<TimelineRealmId, [number, number]> = {
    'primordial-seam': [-2400, -180],
    'orbital-graveyard': [-950, 340],
    'diaspora-vortex': [220, -60],
    'quarnivor-wastes': [1580, -1240],
    'neon-abyss': [1920, 260],
    'alpha-omega-rift': [1460, 1320],
    'terminal-void': [3180, 980],
  }

  events.forEach((event, index) => {
    const realmId = classifyEventRealm(event)
    const realm = TIMELINE_REALMS[realmId]
    const bucket = realmBuckets.get(realmId) ?? [index]
    const rank = Math.max(0, bucket.indexOf(index))
    const count = Math.max(1, bucket.length)

    // Irregular, unorganized cosmic scatter — huge gulfs of empty space between stars!
    const hA = hashString(event.slug, 13)
    const hB = hashString(event.slug, 37)
    const hC = hashString(event.slug, 89)
    const goldenAngle = rank * 2.399963 + hA * 1.4

    let worldPos: [number, number, number]
    if (realm.sceneMode === 'spiral-vortex') {
      // Deep-Z spiral vortex: events scattered thousands of units apart in X, Y, and Z!
      const radial = (0.18 + hB * 0.72) * (realm.boundsX * 0.42)
      const zStep = (realm.boundsZ * 0.82) / count
      const z = -900 - rank * zStep - (hC - 0.5) * zStep * 0.65
      worldPos = [
        Math.cos(goldenAngle) * radial,
        Math.sin(goldenAngle) * radial,
        z,
      ]
    } else if (realm.sceneMode === 'fault-line') {
      // Vast horizontal fault-line: irregular 2,200–4,600 unit leaps + wild vertical outliers in the void!
      const baseSpanX = realm.boundsX * 0.84
      const irregularX =
        -baseSpanX * 0.46 +
        (rank / Math.max(1, count - 1)) * baseSpanX +
        (hA - 0.5) * 2400
      const outlierFactor = event.isKeyEvent ? 0.35 : 0.92
      const irregularY =
        Math.sin(goldenAngle * 1.7) * realm.boundsY * 0.38 * outlierFactor +
        (hB - 0.5) * 1900
      worldPos = [index === 0 ? 0 : irregularX, index === 0 ? 0 : irregularY, 0]
    } else {
      // 2D Side-scroller expanse: asymmetric clusters & lonely outposts across 24,000+ units!
      const baseSpanX = realm.boundsX * 0.86
      const irregularX =
        -baseSpanX * 0.45 +
        (rank / Math.max(1, count - 1)) * baseSpanX +
        (hA - 0.5) * 2600
      const irregularY =
        (hB - 0.5) * realm.boundsY * 0.68 + Math.cos(goldenAngle) * 780
      worldPos = [irregularX, irregularY, 0]
    }

    // Sprawling, organic 2D Star Chart coordinates (scattered constellations, NOT a straight line!)
    const [anchorX, anchorY] = realmChartAnchors[realmId]
    const scatterRadius = 180 + Math.pow(rank + hC, 0.92) * 195
    const mapPos: [number, number, number] = [
      anchorX + Math.cos(goldenAngle) * scatterRadius + (hA - 0.5) * 260,
      anchorY + Math.sin(goldenAngle) * scatterRadius * 0.82 + (hB - 0.5) * 240,
      (hC - 0.5) * 60,
    ]

    const { bodyType, displayRadius } = classifyEventBodyType(event)
    const branchId = classifyEventBranch(event)

    nodes.push({
      index,
      id: event.slug,
      title: event.title,
      year: event.year,
      eraKey: event.era ?? realm.eraKey,
      realmId,
      branchId,
      bodyType,
      displayRadius,
      isKeyEvent: Boolean(event.isKeyEvent),
      isRedacted: false,
      worldPos,
      mapPos,
      corruptionLevel: getNodeCorruptionLevel(event, branchId),
      retrocausalTargetIndex: null,
    })
  })

  // Wire loose mycelium-like root filaments between key branches on the Star Chart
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

  // Append remote REDACTED anomalies stranded far out in the uncharted dark!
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
      realmId: spec.realmId,
      branchId: 'pruned',
      bodyType: 'redacted',
      displayRadius: 96,
      isKeyEvent: true,
      isRedacted: true,
      redactedHint: spec.hint,
      worldPos: [...spec.worldPos],
      mapPos: [
        parent.mapPos[0] + spec.mapOffset[0],
        parent.mapPos[1] + spec.mapOffset[1],
        spec.mapOffset[2],
      ],
      corruptionLevel: 1,
      retrocausalTargetIndex: parentIndex,
      retrocausalLabel: 'RETURN TO KNOWN SPACE',
    })
    edges.push({
      id: `pruned-${parentIndex}-${index}`,
      fromIndex: parentIndex,
      toIndex: index,
      kind: 'pruned',
      branchId: 'pruned',
      label: 'UNCHARTED SIGNAL',
    })
  }

  // Retrocausal & time-loop arcs across the cosmos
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
      fromSlug: 'timelines/end-of-time',
      toSlug: 'timeline',
      kind: 'loop',
      label: 'QUANTUM WHISPER REBIRTH',
    },
    {
      fromSlug: 'timelines/snuggaliod-emergence',
      toSlug: 'timelines/the-miranda-incident',
      kind: 'retrocausal',
      label: 'PURPLE FORCE RIFT',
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

  // Build physical Interconnected Warp Zones connecting ALL 7 eras & alternate timelines (zero dead ends!)
  const firstInRealm = (rId: TimelineRealmId) =>
    nodes.find(n => n.realmId === rId && !n.isRedacted)?.index ?? 0

  const portals: TimelineRealmPortal[] = [
    // STAGE I: Primordial Seam
    {
      id: 'warp-primordial-to-orbital',
      fromRealmId: 'primordial-seam',
      toRealmId: 'orbital-graveyard',
      targetNodeIndex: firstInRealm('orbital-graveyard'),
      label: 'STAGE II · AWAKENING',
      isRetrocausal: false,
      pos: [5200, 140, 0],
      color: '#38bdf8',
    },
    {
      id: 'warp-primordial-to-terminal',
      fromRealmId: 'primordial-seam',
      toRealmId: 'terminal-void',
      targetNodeIndex: firstInRealm('terminal-void'),
      label: 'STAGE V · VOID LOOP',
      isRetrocausal: true,
      pos: [-5200, -900, 0],
      color: '#2dd4bf',
    },

    // STAGE II: Orbital Graveyard
    {
      id: 'warp-orbital-to-primordial',
      fromRealmId: 'orbital-graveyard',
      toRealmId: 'primordial-seam',
      targetNodeIndex: firstInRealm('primordial-seam'),
      label: 'STAGE I · ORIGIN SEAM',
      isRetrocausal: true,
      pos: [-6000, -180, 0],
      color: '#67e8f9',
    },
    {
      id: 'warp-orbital-to-diaspora',
      fromRealmId: 'orbital-graveyard',
      toRealmId: 'diaspora-vortex',
      targetNodeIndex: firstInRealm('diaspora-vortex'),
      label: 'STAGE III · DIASPORA',
      isRetrocausal: false,
      pos: [6200, 260, 0],
      color: '#818cf8',
    },
    {
      id: 'warp-orbital-to-corporate',
      fromRealmId: 'orbital-graveyard',
      toRealmId: 'neon-abyss',
      targetNodeIndex: firstInRealm('neon-abyss'),
      label: 'STAGE IV-C · ORION SPUR',
      isRetrocausal: false,
      pos: [2200, 1750, 0],
      color: '#facc15',
    },

    // STAGE III: Diaspora Vortex (Central Branching Hub → 3 Alternate Timelines!)
    {
      id: 'warp-diaspora-to-orbital',
      fromRealmId: 'diaspora-vortex',
      toRealmId: 'orbital-graveyard',
      targetNodeIndex: firstInRealm('orbital-graveyard'),
      label: 'STAGE II · ORBITAL',
      isRetrocausal: true,
      pos: [-5600, 0, 0],
      color: '#38bdf8',
    },
    {
      id: 'warp-diaspora-to-quarnivor',
      fromRealmId: 'diaspora-vortex',
      toRealmId: 'quarnivor-wastes',
      targetNodeIndex: firstInRealm('quarnivor-wastes'),
      label: 'STAGE IV-A · QUARNIVOR',
      isRetrocausal: false,
      pos: [4200, -2100, 0],
      color: '#f472b6',
    },
    {
      id: 'warp-diaspora-to-miranda',
      fromRealmId: 'diaspora-vortex',
      toRealmId: 'alpha-omega-rift',
      targetNodeIndex: firstInRealm('alpha-omega-rift'),
      label: 'STAGE IV-B · MIRANDA RIFT',
      isRetrocausal: false,
      pos: [5800, 80, 0],
      color: '#c084fc',
    },
    {
      id: 'warp-diaspora-to-corporate',
      fromRealmId: 'diaspora-vortex',
      toRealmId: 'neon-abyss',
      targetNodeIndex: firstInRealm('neon-abyss'),
      label: 'STAGE IV-C · ORION CORP',
      isRetrocausal: false,
      pos: [4400, 2100, 0],
      color: '#facc15',
    },

    // STAGE IV-A: Quarnivor Wastes (Alternate Branch)
    {
      id: 'warp-quarnivor-to-diaspora',
      fromRealmId: 'quarnivor-wastes',
      toRealmId: 'diaspora-vortex',
      targetNodeIndex: firstInRealm('diaspora-vortex'),
      label: 'STAGE III · DIASPORA',
      isRetrocausal: true,
      pos: [-5600, 200, 0],
      color: '#818cf8',
    },
    {
      id: 'warp-quarnivor-to-miranda',
      fromRealmId: 'quarnivor-wastes',
      toRealmId: 'alpha-omega-rift',
      targetNodeIndex: firstInRealm('alpha-omega-rift'),
      label: 'STAGE IV-B · PURPLE RIFT',
      isRetrocausal: false,
      pos: [1800, 1750, 0],
      color: '#c084fc',
    },
    {
      id: 'warp-quarnivor-to-terminal',
      fromRealmId: 'quarnivor-wastes',
      toRealmId: 'terminal-void',
      targetNodeIndex: firstInRealm('terminal-void'),
      label: 'STAGE V · INFINITE HUNGER',
      isRetrocausal: false,
      pos: [5800, -340, 0],
      color: '#2dd4bf',
    },

    // STAGE IV-B: Miranda Alpha-Omega Rift (Alternate Branch)
    {
      id: 'warp-miranda-to-diaspora',
      fromRealmId: 'alpha-omega-rift',
      toRealmId: 'diaspora-vortex',
      targetNodeIndex: firstInRealm('diaspora-vortex'),
      label: 'STAGE III · DIASPORA',
      isRetrocausal: true,
      pos: [-6000, 0, 0],
      color: '#818cf8',
    },
    {
      id: 'warp-miranda-to-corporate',
      fromRealmId: 'alpha-omega-rift',
      toRealmId: 'neon-abyss',
      targetNodeIndex: firstInRealm('neon-abyss'),
      label: 'STAGE IV-C · CELSIUS RIFT',
      isRetrocausal: false,
      pos: [1400, 1850, 0],
      color: '#facc15',
    },
    {
      id: 'warp-miranda-to-terminal',
      fromRealmId: 'alpha-omega-rift',
      toRealmId: 'terminal-void',
      targetNodeIndex: firstInRealm('terminal-void'),
      label: 'STAGE V · INFINITE HUNGER',
      isRetrocausal: false,
      pos: [6200, 220, 0],
      color: '#2dd4bf',
    },

    // STAGE IV-C: Orion Corporate Gulf (Alternate Branch)
    {
      id: 'warp-corporate-to-diaspora',
      fromRealmId: 'neon-abyss',
      toRealmId: 'diaspora-vortex',
      targetNodeIndex: firstInRealm('diaspora-vortex'),
      label: 'STAGE III · DIASPORA',
      isRetrocausal: true,
      pos: [-5600, -140, 0],
      color: '#818cf8',
    },
    {
      id: 'warp-corporate-to-miranda',
      fromRealmId: 'neon-abyss',
      toRealmId: 'alpha-omega-rift',
      targetNodeIndex: firstInRealm('alpha-omega-rift'),
      label: 'STAGE IV-B · OUROBOROS RIFT',
      isRetrocausal: false,
      pos: [1600, -1750, 0],
      color: '#c084fc',
    },
    {
      id: 'warp-corporate-to-terminal',
      fromRealmId: 'neon-abyss',
      toRealmId: 'terminal-void',
      targetNodeIndex: firstInRealm('terminal-void'),
      label: 'STAGE V · INFINITE HUNGER',
      isRetrocausal: false,
      pos: [5800, 260, 0],
      color: '#2dd4bf',
    },

    // STAGE V: Terminal Void (Rebirth Loop)
    {
      id: 'warp-terminal-to-miranda',
      fromRealmId: 'terminal-void',
      toRealmId: 'alpha-omega-rift',
      targetNodeIndex: firstInRealm('alpha-omega-rift'),
      label: 'STAGE IV-B · MIRANDA RIFT',
      isRetrocausal: true,
      pos: [-5400, 320, 0],
      color: '#c084fc',
    },
    {
      id: 'warp-terminal-to-origin',
      fromRealmId: 'terminal-void',
      toRealmId: 'primordial-seam',
      targetNodeIndex: 0,
      label: 'STAGE I · REBIRTH WARP',
      isRetrocausal: true,
      pos: [5400, 0, 0],
      color: '#e879f9',
    },
  ]

  const branchLabels: TimelineSpacetimeGraph['branchLabels'] = (
    ['trunk', 'quarnivor', 'corporate', 'singularity'] as const
  )
    .filter(b => branchIndices[b].length > 0)
    .map(branchId => {
      const mid = nodes[branchIndices[branchId][0]]
      return {
        branchId,
        label: TIMELINE_BRANCH_NAMES[branchId],
        color: TIMELINE_BRANCH_COLORS[branchId],
        worldPos: mid.worldPos,
        mapPos: [mid.mapPos[0], mid.mapPos[1] + 190, 0],
      }
    })

  return {
    realms: TIMELINE_REALMS,
    nodes,
    edges,
    ambientEntities: buildAmbientDeepSpace(TIMELINE_REALMS),
    portals,
    publishedCount: events.length,
    branchLabels,
  }
}
