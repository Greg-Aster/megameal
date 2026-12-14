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
  actNumber: number
  name: string
  subtitle: string
  sceneMode: TimelineSceneMode
  eraKey: string
  branchId: TimelineBranchId
  backdropSrc: string
  backdropOpacity: number
  atmosphereTint: string
  baseCorruption: number
  physics: TimelineRealmPhysics
  boundsX: number
  boundsY: number
  boundsZ: number
}

export type TimelineAmbientEntity = {
  id: string
  realmId: TimelineRealmId
  kind:
    | 'planet'
    | 'brown-dwarf'
    | 'planet-giant'
    | 'black-hole'
    | 'singularity'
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
  isForward: boolean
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
  corridorNodesByRealm: Record<TimelineRealmId, number[]>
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

export const TIMELINE_REALM_ORDER: readonly TimelineRealmId[] = [
  'primordial-seam',
  'orbital-graveyard',
  'alpha-omega-rift',
  'neon-abyss',
  'terminal-void',
]

export const TIMELINE_REALMS: Record<TimelineRealmId, TimelineRealmSpec> = {
  'primordial-seam': {
    id: 'primordial-seam',
    actNumber: 1,
    name: 'The First Rise',
    subtitle: 'The dough rose before the stars.',
    sceneMode: 'fault-line',
    eraKey: 'ancient-epoch',
    branchId: 'trunk',
    backdropSrc: '/assets/sprites/timeline/sky-primordial-seam.webp',
    backdropOpacity: 0.92,
    atmosphereTint: 'rgba(0, 0, 0, 0)',
    baseCorruption: 0.08,
    physics: {
      label: 'HORIZON CRUISE',
      maxSpeed: 820,
      boostSpeed: 1680,
      accel: 4.2,
      drag: 1.05,
    },
    boundsX: 62000,
    boundsY: 10800,
    boundsZ: 1000,
  },
  'orbital-graveyard': {
    id: 'orbital-graveyard',
    actNumber: 2,
    name: 'Machine Awakening',
    subtitle: 'Sentient arrays, orbital beacons & the great outward scattering',
    sceneMode: 'sidescroller',
    eraKey: 'awakening-era',
    branchId: 'trunk',
    backdropSrc: '/assets/sprites/timeline/sky-orbital-graveyard.webp',
    backdropOpacity: 0.92,
    atmosphereTint: 'rgba(56, 189, 248, 0.11)',
    baseCorruption: 0.18,
    physics: {
      label: 'ORBITAL SLINGSHOT',
      maxSpeed: 880,
      boostSpeed: 1760,
      accel: 4.6,
      drag: 1.18,
    },
    boundsX: 52000,
    boundsY: 11400,
    boundsZ: 1000,
  },
  'alpha-omega-rift': {
    id: 'alpha-omega-rift',
    actNumber: 3,
    name: 'Quarnivor & Miranda',
    subtitle: 'Mascot wreckage, colliding timestreams & supernova echoes',
    sceneMode: 'fault-line',
    eraKey: 'singularity-conflict',
    branchId: 'singularity',
    backdropSrc: '/assets/sprites/timeline/sky-alpha-omega-rift.webp',
    backdropOpacity: 0.92,
    atmosphereTint: 'rgba(217, 70, 239, 0.12)',
    baseCorruption: 0.42,
    physics: {
      label: 'TEMPORAL SHEAR',
      maxSpeed: 850,
      boostSpeed: 1720,
      accel: 4.4,
      drag: 1.22,
      shearCurrentX: 64,
    },
    boundsX: 72000,
    boundsY: 12200,
    boundsZ: 1000,
  },
  'neon-abyss': {
    id: 'neon-abyss',
    actNumber: 4,
    name: 'Orion Corporate Empire',
    subtitle: 'Fast-food propaganda lanes, Quantum Sauce surges & galactic cookbooks',
    sceneMode: 'sidescroller',
    eraKey: 'golden-age',
    branchId: 'corporate',
    backdropSrc: '/assets/sprites/timeline/sky-neon-abyss.webp',
    backdropOpacity: 0.92,
    atmosphereTint: 'rgba(250, 204, 21, 0.1)',
    baseCorruption: 0.28,
    physics: {
      label: 'SLIPSTREAM',
      maxSpeed: 940,
      boostSpeed: 1880,
      accel: 5.6,
      drag: 1.5,
    },
    boundsX: 62000,
    boundsY: 11200,
    boundsZ: 1000,
  },
  'terminal-void': {
    id: 'terminal-void',
    actNumber: 5,
    name: 'The End of Time',
    subtitle: 'Dissolving causality, waking metadata & the Rebirth Singularity',
    sceneMode: 'fault-line',
    eraKey: 'final-epoch',
    branchId: 'singularity',
    backdropSrc: '/assets/sprites/timeline/sky-terminal-void.webp',
    backdropOpacity: 0.92,
    atmosphereTint: 'rgba(45, 212, 191, 0.09)',
    baseCorruption: 0.68,
    physics: {
      label: 'DEEP INERTIA',
      maxSpeed: 790,
      boostSpeed: 1620,
      accel: 3.5,
      drag: 0.82,
    },
    boundsX: 44000,
    boundsY: 11600,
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
    worldPos: [-5600, 3450, 0],
    mapOffset: [-480, 620, 0],
    hint: 'TEMPORAL SECURITY 773-B: Alternate Celsius timeline where Miranda survived. Stranded north of the main rift canyon.',
  },
  {
    id: 'redacted/purple-force-rift',
    title: 'REDACTED // PURPLE FORCE',
    year: 28144,
    eraKey: 'conflict-epoch',
    realmId: 'alpha-omega-rift',
    parentSlug: 'timelines/snuggaliod-emergence',
    worldPos: [9200, -3500, 0],
    mapOffset: [-520, -680, 0],
    hint: 'EXTRADIMENSIONAL ECHO: Colossal mascot horror resonating between dead Quarnivor and Miranda.',
  },
  {
    id: 'redacted/ouroboros-sump',
    title: 'REDACTED // OUROBOROS SUMP',
    year: 33500,
    eraKey: 'golden-age',
    realmId: 'neon-abyss',
    parentSlug: 'timelines/corporate-empire',
    worldPos: [3400, -3450, 0],
    mapOffset: [680, -590, 0],
    hint: 'SECTOR 12 SUB-ABYSS: Off-map culinary bootstrap loop hidden beneath the Orion corporate skyway.',
  },
  {
    id: 'redacted/bibimbap-loop-271',
    title: 'REDACTED // LOOP #271',
    year: 28042,
    eraKey: 'final-epoch',
    realmId: 'terminal-void',
    parentSlug: 'timelines/end-of-time',
    worldPos: [900, 3350, 0],
    mapOffset: [540, 720, 0],
    hint: 'RW-78 MEMORY CRYSTAL: 1,342 causal iterations preserved at the heat-death boundary. Directive 42 active.',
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
    slug === 'timelines/end-of-time' ||
    slug === 'timelines/metadata-sentience' ||
    slug === 'timelines/quantum-time-travel' ||
    era === 'final-epoch' ||
    era === 'transcendent-age'
  ) {
    return 'terminal-void'
  }
  if (era === 'ancient-epoch' || slug === 'timeline' || slug === 'explainer') {
    return 'primordial-seam'
  }
  if (
    era === 'awakening-era' ||
    slug === 'timelines/scattering-and-silence' ||
    slug === 'null-cube-canteen'
  ) {
    return 'orbital-graveyard'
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
  const slug = event.slug
  const era = event.era ?? 'unknown'
  if (
    era === 'conflict-epoch' ||
    slug.includes('snugg') ||
    slug.includes('spork') ||
    slug.includes('qarnivor')
  ) {
    return 'quarnivor'
  }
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
    return { bodyType: 'singularity', displayRadius: 480 }
  }
  if (
    slug === 'timelines/singularity-battle' ||
    slug === 'timelines/end-of-time'
  ) {
    return { bodyType: 'black-hole', displayRadius: 560 }
  }
  if (
    slug === 'timelines/scattering-and-silence' ||
    slug === 'timelines/the-miranda-incident'
  ) {
    return { bodyType: 'nebula', displayRadius: 510 }
  }
  if (
    slug === 'timelines/spork-uprising' ||
    slug === 'timelines/snuggaliod-emergence'
  ) {
    return { bodyType: 'planet-giant', displayRadius: 540 }
  }
  if (
    slug === 'timelines/the-forgotten-masses' ||
    slug === 'timelines/digital-awakening'
  ) {
    return { bodyType: 'planet', displayRadius: 390 }
  }
  if (
    slug === 'timelines/the-first-singularities' ||
    slug === 'timelines/competing-singularities' ||
    slug === 'timelines/corporate-empire' ||
    slug === 'meat-cake'
  ) {
    return { bodyType: 'citadel', displayRadius: 215 }
  }
  if (
    slug === 'timelines/metadata-sentience' ||
    slug === 'puppy-rescue-rations'
  ) {
    return { bodyType: 'derelict', displayRadius: 118 }
  }
  if (type === 'video' || type === 'store' || type === 'cookbook') {
    return {
      bodyType: hashString(slug, 71) > 0.64 ? 'brown-dwarf' : 'beacon',
      displayRadius: hashString(slug, 71) > 0.64 ? 330 : 48,
    }
  }
  return {
    bodyType: event.isKeyEvent ? 'planet' : 'beacon',
    displayRadius: event.isKeyEvent ? 360 : 52,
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

    // 0. Ultra-far Deep-Space Horizon Worlds & Distant Singularities (silent astronomical depth behind the void)
    if (!isVortex) {
      const farCount = 8
      const farKinds: readonly TimelineAmbientEntity['kind'][] = [
        'planet-giant',
        'planet',
        'black-hole',
        'singularity',
        'planet-giant',
        'brown-dwarf',
      ]
      for (let i = 0; i < farCount; i++) {
        const fx = (nextRand() - 0.5) * realm.boundsX * 0.42
        const fy = (nextRand() - 0.5) * realm.boundsY * 0.36
        const kind = farKinds[(i + realm.actNumber) % farKinds.length]
        entities.push({
          id: `far-world-${realm.id}-${i}`,
          realmId: realm.id,
          kind,
          pos: [fx, fy, 0],
          parallax: 0.08 + nextRand() * 0.11,
          baseSize: 65 + nextRand() * 115,
          coreColor: '#334155',
          glowColor: '#94a3b8',
          driftSpeed: 0.4 + nextRand() * 0.8,
          phase: nextRand() * Math.PI * 2,
          corruptionAura: 0.04,
        })
      }
    }

    // 1. Colossal lonely Gas Giants & Brown Dwarfs suspended far apart across the vast dark
    const dwarfCount = isVortex ? 6 : 4
    for (let i = 0; i < dwarfCount; i++) {
      const x = (nextRand() - 0.5) * realm.boundsX * 1.35
      const y = (nextRand() - 0.5) * realm.boundsY * 1.25
      const z = isVortex ? -1400 - nextRand() * (realm.boundsZ - 2000) : 0
      const palettes: Array<[string, string]> = [
        ['#9a3412', '#fb923c'],
        ['#7c2d12', '#f59e0b'],
        ['#581c87', '#c084fc'],
        ['#7f1d1d', '#f43f5e'],
      ]
      const [core, glow] = palettes[i % palettes.length]
      const kind =
        realm.id === 'orbital-graveyard' && i % 3 === 1
          ? 'derelict'
          : realm.id === 'orbital-graveyard' && i % 3 === 2
            ? 'beacon'
            : i % 2 === 0
              ? 'planet-giant'
              : 'brown-dwarf'
      entities.push({
        id: `dwarf-${realm.id}-${i}`,
        realmId: realm.id,
        kind,
        pos: [x, y, z],
        parallax: isVortex ? 1 : 0.32 + nextRand() * 0.28,
        baseSize:
          kind === 'beacon'
            ? 45 + nextRand() * 35
            : kind === 'derelict'
              ? 180 + nextRand() * 110
              : 620 + nextRand() * 520,
        coreColor: core,
        glowColor: glow,
        driftSpeed: 1.5 + nextRand() * 3,
        phase: nextRand() * Math.PI * 2,
        corruptionAura: 0.15,
      })
    }

    // 2. Lurking Deep-Space Horrors (Colossal Leviathans & Void Tentacles out in the abyssal fringes!)
    const horrorCount =
      realm.id === 'alpha-omega-rift' || realm.id === 'terminal-void' ? 5 : 3
    for (let i = 0; i < horrorCount; i++) {
      // Lurk far out in the eerie upper & lower dark abysses!
      const sideY = i % 2 === 0 ? 1 : -1
      const x = (nextRand() - 0.5) * realm.boundsX * 1.45
      const y = isVortex
        ? (nextRand() - 0.5) * realm.boundsY * 1.3
        : sideY * (realm.boundsY * (0.3 + nextRand() * 0.48))
      const z = isVortex ? -2200 - nextRand() * (realm.boundsZ - 2800) : 0
      const isTentacle = i % 2 === 1
      entities.push({
        id: `horror-${realm.id}-${i}`,
        realmId: realm.id,
        kind: isTentacle ? 'void-tentacle' : 'leviathan',
        pos: [x, y, z],
        parallax: isVortex ? 1 : 0.44 + nextRand() * 0.28,
        baseSize: 540 + nextRand() * 440,
        coreColor: isTentacle ? '#a21caf' : '#be123c',
        glowColor: isTentacle ? '#e879f9' : '#fb7185',
        driftSpeed: 5 + nextRand() * 8,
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

  // Sprawling, asymmetric star-chart region centers (5 connected Acts across deep space)
  const realmChartAnchors: Record<TimelineRealmId, [number, number]> = {
    'primordial-seam': [-2450, -140],
    'orbital-graveyard': [-850, 260],
    'alpha-omega-rift': [920, -480],
    'neon-abyss': [1860, 560],
    'terminal-void': [3160, 120],
  }

  events.forEach((event, index) => {
    const realmId = classifyEventRealm(event)
    const realm = TIMELINE_REALMS[realmId]
    const bucket = realmBuckets.get(realmId) ?? [index]
    const rank = Math.max(0, bucket.indexOf(index))
    const count = Math.max(1, bucket.length)

    // Vast, lonely deep-space corridors (~4,300–5,300u between worlds so empty void evokes awe & dread)
    const hA = hashString(event.slug, 13)
    const hB = hashString(event.slug, 37)
    const hC = hashString(event.slug, 89)
    const goldenAngle = rank * 2.399963 + hA * 1.4
    const stepXByAct: Record<TimelineRealmId, number> = {
      'primordial-seam': 4300,
      'orbital-graveyard': 4600,
      'alpha-omega-rift': 4500,
      'neon-abyss': 4750,
      'terminal-void': 5350,
    }
    const stepX = stepXByAct[realmId]
    const totalSpan = Math.max(1, count - 1) * stepX
    const startX = -totalSpan * 0.5
    const progress = count > 1 ? rank / (count - 1) : 0.5

    let shapedY = 0
    if (realmId === 'primordial-seam') {
      // Act I: Grand orbital arch rising high above and dipping below the carrier horizon
      shapedY = Math.sin(progress * Math.PI * 2.4) * 1680 + (hB - 0.5) * 620
    } else if (realmId === 'orbital-graveyard') {
      // Act II: Dramatic ascending/descending orbital switchback through derelict arrays
      shapedY = (rank % 2 === 0 ? 1 : -1) * (1380 + hB * 720)
    } else if (realmId === 'alpha-omega-rift') {
      // Act III: Deep fault-line canyon plunge crossing back & forth across the temporal shear seam
      shapedY =
        Math.sin(rank * 1.35 + 0.6) * 2120 +
        Math.cos(rank * 0.55) * 520 +
        (hB - 0.5) * 560
    } else if (realmId === 'neon-abyss') {
      // Act IV: Long fast corporate skyway swoops with sweeping elevation dives
      shapedY = Math.cos(progress * Math.PI * 3.0) * 1720 + (hB - 0.5) * 540
    } else {
      // Act V: Vast descending abyssal pilgrimage toward the Rebirth Singularity
      shapedY = (0.5 - progress) * 2380 + Math.sin(rank * 2.1) * 780
    }

    const corridorX =
      rank === 0 && realmId === 'primordial-seam'
        ? startX
        : startX + rank * stepX + (hA - 0.5) * 520
    const corridorY =
      rank === 0 && realmId === 'primordial-seam' ? 0 : shapedY
    const worldPos: [number, number, number] = [corridorX, corridorY, 0]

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

  // Build ordered corridor node lists & anchor Warp Gates naturally at the start & end of each Act's corridor
  const corridorNodesByRealm: Record<TimelineRealmId, number[]> = {
    'primordial-seam': [],
    'orbital-graveyard': [],
    'alpha-omega-rift': [],
    'neon-abyss': [],
    'terminal-void': [],
  }
  for (const node of nodes) {
    if (!node.isRedacted) {
      corridorNodesByRealm[node.realmId].push(node.index)
    }
  }

  const firstInRealm = (rId: TimelineRealmId) =>
    corridorNodesByRealm[rId][0] ?? 0
  const lastInRealm = (rId: TimelineRealmId) => {
    const list = corridorNodesByRealm[rId]
    return list[list.length - 1] ?? 0
  }

  const actShortLabel: Record<TimelineRealmId, string> = {
    'primordial-seam': `ACT I · ${TIMELINE_REALMS['primordial-seam'].name.toUpperCase()}`,
    'orbital-graveyard': 'ACT II · AWAKENING',
    'alpha-omega-rift': 'ACT III · QUARNIVOR & MIRANDA',
    'neon-abyss': 'ACT IV · ORION EMPIRE',
    'terminal-void': 'ACT V · END OF TIME',
  }
  const actPortalColor: Record<TimelineRealmId, string> = {
    'primordial-seam': '#67e8f9',
    'orbital-graveyard': '#38bdf8',
    'alpha-omega-rift': '#e879f9',
    'neon-abyss': '#facc15',
    'terminal-void': '#2dd4bf',
  }

  const portals: TimelineRealmPortal[] = []
  for (let i = 0; i < TIMELINE_REALM_ORDER.length; i++) {
    const fromId = TIMELINE_REALM_ORDER[i]
    const firstNode = nodes[firstInRealm(fromId)]
    const lastNode = nodes[lastInRealm(fromId)]
    if (!firstNode || !lastNode) continue

    // Forward Warp Gate anchored naturally east of the Act's final record
    const nextId =
      TIMELINE_REALM_ORDER[(i + 1) % TIMELINE_REALM_ORDER.length]
    const isRebirth = i === TIMELINE_REALM_ORDER.length - 1
    portals.push({
      id: `warp-${fromId}-to-${nextId}`,
      fromRealmId: fromId,
      toRealmId: nextId,
      targetNodeIndex: firstInRealm(nextId),
      label: isRebirth ? 'ACT I · REBIRTH LOOP' : actShortLabel[nextId],
      isForward: true,
      isRetrocausal: isRebirth,
      pos: [lastNode.worldPos[0] + 2950, lastNode.worldPos[1] * 0.5, 0],
      color: isRebirth ? '#e879f9' : actPortalColor[nextId],
    })

    // Return Warp Gate anchored naturally west of Acts II–V (seamless two-way voyage)
    if (i > 0) {
      const prevId = TIMELINE_REALM_ORDER[i - 1]
      portals.push({
        id: `warp-${fromId}-to-${prevId}`,
        fromRealmId: fromId,
        toRealmId: prevId,
        targetNodeIndex: lastInRealm(prevId),
        label: actShortLabel[prevId],
        isForward: false,
        isRetrocausal: true,
        pos: [firstNode.worldPos[0] - 2950, firstNode.worldPos[1] * 0.5, 0],
        color: actPortalColor[prevId],
      })
    }
  }

  // Keep every Warp Zone portal safely clear of same-realm nodes and their arrival stand-off spawns
  const minPortalClearance = 1350
  for (const portal of portals) {
    const realm = TIMELINE_REALMS[portal.fromRealmId]
    const realmNodes = nodes.filter(n => n.realmId === portal.fromRealmId)
    for (let attempt = 0; attempt < 6; attempt++) {
      let pushed = false
      for (const node of realmNodes) {
        for (const anchorX of [node.worldPos[0], node.worldPos[0] - 340]) {
          const dx = portal.pos[0] - anchorX
          const dy = portal.pos[1] - node.worldPos[1]
          const dist = Math.hypot(dx, dy)
          if (dist < minPortalClearance) {
            const angle = dist > 1 ? Math.atan2(dy, dx) : Math.PI * 0.5
            const push = minPortalClearance - dist + 80
            portal.pos[0] = Math.max(
              -realm.boundsX * 0.7,
              Math.min(
                realm.boundsX * 0.7,
                portal.pos[0] + Math.cos(angle) * push,
              ),
            )
            portal.pos[1] = Math.max(
              -realm.boundsY * 0.65,
              Math.min(
                realm.boundsY * 0.65,
                portal.pos[1] + Math.sin(angle) * push,
              ),
            )
            pushed = true
          }
        }
      }
      if (!pushed) break
    }
  }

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
    corridorNodesByRealm,
    publishedCount: events.length,
    branchLabels,
  }
}
