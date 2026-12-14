import { type TimelineShipState, placeShipAtNode } from './timelineShipFlight'
import {
  TIMELINE_BRANCH_COLORS,
  TIMELINE_REALMS,
  TIMELINE_REALM_ORDER,
  type TimelineRealmId,
  type TimelineSpacetimeGraph,
} from './timelineSpacetimeGraph'
import type { TimelineAnimatedSpriteId } from './timelineStarChr'

export type StageLightCone = {
  x: number
  y: number
  angle: number
  spinSpeed: number
  length: number
  halfSpread: number
}

export type StageGravityWell = {
  x: number
  y: number
  mass: number
  wellRadius: number
  coreRadius: number
}

export type StageTachyonShelter = {
  x: number
  y: number
  radius: number
}

export type StageSauceHazard = {
  x: number
  y: number
  radius: number
  isPurifier: boolean
  phase: number
}

export type StageCorridorShard = {
  id: string
  x: number
  y: number
  collected: boolean
  phase: number
  color: string
}

export type StageShardBurst = {
  x: number
  y: number
  age: number
  color: string
}

export type StageEncounterKind =
  | 'boost-ring'
  | 'relic-cache'
  | 'asteroid-cluster'
  | 'anomaly-well'
  | 'watcher-encounter'

export type StageClusterRock = {
  offsetX: number
  offsetY: number
  radius: number
  spriteId: TimelineAnimatedSpriteId
  driftX: number
  driftY: number
  phase: number
}

export type StageEnemyBolt = {
  id: number
  x: number
  y: number
  vx: number
  vy: number
  age: number
  maxAge: number
  color: string
}

export type StageVoidStalker = {
  active: boolean
  phase: 'idle' | 'breaching' | 'stalking' | 'retreating'
  phaseTimer: number
  spriteId: TimelineAnimatedSpriteId
  label: string
  x: number
  y: number
  vx: number
  vy: number
  breachX: number
  breachY: number
  attackCharge: number
  attackCooldown: number
  lungeWindup: number
  lungeTimer: number
  lungeCooldown: number
  lungeDirX: number
  lungeDirY: number
  stunTimer: number
  safeReturnTimer: number
  phaseSeed: number
}

export type StageAdventureEncounter = {
  id: string
  kind: StageEncounterKind
  x: number
  y: number
  /** World heading angle (rad) for boost rings or creature glide direction */
  angle: number
  radius: number
  color: string
  spriteId?: TimelineAnimatedSpriteId
  label: string
  loreLog: string
  discovered: boolean
  cooldown: number
  phase: number
  /** Monster telegraph (0..1) and stun timer after Pulse Shockwave */
  attackCharge?: number
  stunTimer?: number
  rocks?: StageClusterRock[]
}

export type TimelineStageRuntime = {
  stageBannerTitle: string
  stageBannerSubtitle: string
  stageBannerRule: string
  stageBannerTimer: number
  activeRealmId: TimelineRealmId | null

  // Unified Pulse Scan action across all 5 Acts
  pulseWaveOrigin: [number, number]
  pulseWaveRadius: number
  pulseWaveActive: boolean
  scanHighlightTimer: number
  lastActionPressed: boolean

  // Core expedition loop: signal tuning, shards, varied mid-leg encounters & Warp Gate charge
  unlockedRealms: Set<TimelineRealmId>
  revealedNodes: Set<number>
  tunedNodes: Set<number>
  discoveredEncounters: Set<string>
  lastTunedNodeIndex: number | null
  tuneBeamTimer: number
  tuneRingOrigin: [number, number]
  tuneRingRadius: number
  corridorShards: StageCorridorShard[]
  shardBursts: StageShardBurst[]
  encounters: StageAdventureEncounter[]
  enemyBolts: StageEnemyBolt[]
  nextBoltId: number
  shardStreak: number
  shardSurgeTimer: number

  // Ship Shields & Active Speed Power-Up
  shield: number
  maxShield: number
  shieldHitFlash: number
  shieldInvulnTimer: number
  shieldRechargeDelay: number
  speedBoostTimer: number
  speedMultiplier: number
  aiPulseRequested: boolean

  tunedInRealm: number
  totalInRealm: number
  relicsInRealm: number
  totalRelicsInRealm: number
  gateCharge: number

  // Act I (primordial-seam): Retrocausal horizon echo X
  echoWaveX: number

  // Act II (orbital-graveyard): Sweeping satellite scanner cones + gentle brown-dwarf gravity assists
  lightCones: StageLightCone[]
  gravityWells: StageGravityWell[]

  // Act III (alpha-omega-rift): Atmospheric Tachyon Shelters & periodic supernova light-wave
  mirandaTimer: number
  mirandaLoopCount: number
  supernovaWaveRadius: number
  supernovaActive: boolean
  inTachyonShelter: boolean
  shelters: StageTachyonShelter[]

  // Act IV (neon-abyss): Quantum Sauce speed surges & Clean Plate purifier beacons
  sauceHazards: StageSauceHazard[]

  // Act V (terminal-void): Deep-void illumination floor (brightens on Pulse Scan)
  sonarVisibility: number

  // Off-course Deep-Space Horror Stalker (breaches & attacks when straying far off the trail)
  offCourseDistance: number
  offCourseTimer: number
  nearestTrailPos: [number, number]
  voidStalker: StageVoidStalker
}

export const STAGE_ORDER: readonly TimelineRealmId[] = TIMELINE_REALM_ORDER

export const STAGE_METADATA: Record<
  TimelineRealmId,
  { code: string; title: string; rule: string; actionLabel: string }
> = {
  'primordial-seam': {
    code: 'ACT I',
    title: TIMELINE_REALMS['primordial-seam'].name.toUpperCase(),
    rule: 'Ride the rings, gather ingredients and tune signals to open the warp gate.',
    actionLabel: 'PULSE SCAN',
  },
  'orbital-graveyard': {
    code: 'ACT II',
    title: 'MACHINE AWAKENING',
    rule: 'Weave the derelict switchback past server hulks, asteroid belts & brown-dwarf slingshot wells.',
    actionLabel: 'PULSE SCAN',
  },
  'alpha-omega-rift': {
    code: 'ACT III',
    title: 'QUARNIVOR & MIRANDA',
    rule: 'Plunge across the temporal shear canyon amid cosmic watchers, Tachyon Shelters & fractured anomalies.',
    actionLabel: 'PULSE SCAN',
  },
  'neon-abyss': {
    code: 'ACT IV',
    title: 'ORION CORPORATE EMPIRE',
    rule: 'Tear down the corporate skyway through booster gates, roadside megastructures & Quantum Sauce surges.',
    actionLabel: 'PULSE SCAN',
  },
  'terminal-void': {
    code: 'ACT V',
    title: 'THE END OF TIME',
    rule: 'Voyage across dissolving reality, log deep-void watchers with Pulse Scan, and enter the Rebirth Singularity.',
    actionLabel: 'PULSE SCAN',
  },
}

const MIRANDA_CYCLE_SECONDS = 42

/**
 * Canonical survival & Void-Hunger balance table (single tuning surface for encounter/balance passes).
 */
export const TIMELINE_SURVIVAL_CONFIG = {
  baseRechargePerSec: 14,
  beaconShelterRadius: 680,
  beaconBonusRechargePerSec: 20,
  rechargeDelaySec: 3.2,
  hitInvulnSec: 0.95,
  overloadInvulnSec: 2.4,
  overloadRestoreShieldPct: 0.65,
  overloadSaucePenalty: 3,
  voidHungerThresholdPct: 58,
  voidHungerDrainStartPct: 74,
  voidHungerMaxRechargePenalty: 0.72,
  voidHungerAmbientDrainPerSec: 2.4,
  voidHungerCriticalFloor: 12,
} as const

const RELIC_CATALOG: Record<
  TimelineRealmId,
  Array<{ sprite: TimelineAnimatedSpriteId; label: string; log: string }>
> = {
  'primordial-seam': [
    {
      sprite: 'primordial-sauce',
      label: 'QUANTUM SAUCE',
      log: 'QUANTUM SAUCE · BOTH HERE AND TO GO',
    },
    {
      sprite: 'primordial-dough',
      label: 'DARK BATTER',
      log: 'DARK BATTER · PROOF OF EXPANSION',
    },
  ],
  'orbital-graveyard': [
    {
      sprite: 'derelict-cruiser',
      label: 'SERVER HULK',
      log: 'SALVAGED: BLACK-BOX AI AWAKENING PRAYER',
    },
    {
      sprite: 'derelict-gantry',
      label: 'DOCKING GANTRY',
      log: 'SALVAGED: FIRST CONTACT PROTOCOL FRAGMENT',
    },
    {
      sprite: 'derelict-fighter',
      label: 'SCOUT INTERCEPTOR',
      log: 'SALVAGED: DIASPORA JUMP-DRIVE TELEMETRY',
    },
  ],
  'alpha-omega-rift': [
    {
      sprite: 'landmark-diner',
      label: 'DRIFTING DINER',
      log: 'SALVAGED: RECALLED SNUGGLOID JINGLE CASSETTE',
    },
    {
      sprite: 'derelict-cruiser',
      label: 'MIRANDA ESCORT',
      log: 'SALVAGED: LOOP #1341 BLACK-BOX VOICE NOTE',
    },
    {
      sprite: 'landmark-ouroboros',
      label: 'TEMPORAL RING',
      log: 'SALVAGED: SPORK REBELLION FIELD MANIFESTO',
    },
    {
      sprite: 'derelict-fighter',
      label: 'RIFT COURIER',
      log: 'SALVAGED: UNOPENED PUPPY RESCUE RATION TIN',
    },
  ],
  'neon-abyss': [
    {
      sprite: 'landmark-burger-train',
      label: 'BURGER FREIGHT',
      log: 'SALVAGED: SECRET QUANTUM DIP BATCH #42',
    },
    {
      sprite: 'landmark-ecumenopolis',
      label: 'ORION BILLBOARD',
      log: 'SALVAGED: GOLDEN AGE FRANCHISE CHARTER',
    },
    {
      sprite: 'landmark-diner',
      label: 'DRIVE-THRU BUOY',
      log: 'SALVAGED: ZELEPHANT TRUFFLE MENU PROOF',
    },
    {
      sprite: 'derelict-freighter',
      label: 'SNACK HAULER',
      log: 'SALVAGED: SAD SNAX QUALITY ASSURANCE MEMO',
    },
  ],
  'terminal-void': [
    {
      sprite: 'landmark-ouroboros',
      label: 'ENTROPY ENGINE',
      log: 'SALVAGED: PRE-COLLAPSE METADATA SEED',
    },
    {
      sprite: 'derelict-gantry',
      label: 'LAST OBSERVATORY',
      log: 'SALVAGED: FINAL TIMESTAMP BEFORE REBIRTH',
    },
  ],
}

const WATCHER_CATALOG: Record<
  TimelineRealmId,
  Array<{ sprite: TimelineAnimatedSpriteId; label: string; log: string }>
> = {
  'primordial-seam': [
    {
      sprite: 'primordial-soup',
      label: 'PRIMORDIAL SOUP',
      log: 'PRIMORDIAL SOUP · STILL TOO HOT',
    },
  ],
  'orbital-graveyard': [
    {
      sprite: 'horror-nautilus',
      label: 'CHROME NAUTILUS',
      log: 'SIGHTING: SENTIENT ARCHIVE NAUTILUS MIGRATION',
    },
    {
      sprite: 'horror-manta',
      label: 'DATA RAY',
      log: 'SIGHTING: HARVEST RAY SWEEPING DERELICT LANE',
    },
  ],
  'alpha-omega-rift': [
    {
      sprite: 'horror-eye-ring',
      label: 'WATCHER RING',
      log: 'SIGHTING: TRANSTEMPORAL EYE-RING OBSERVING SHIP',
    },
    {
      sprite: 'horror-worm',
      label: 'RIFT LEVIATHAN',
      log: 'SIGHTING: QUARNIVOR COLOSSUS BREACHING SEAM',
    },
    {
      sprite: 'horror-dreadnought',
      label: 'MASCOT HULK',
      log: 'SIGHTING: SNUGGLOID DREADNOUGHT SHADOW DETECTED',
    },
  ],
  'neon-abyss': [
    {
      sprite: 'horror-jellyfish',
      label: 'NEON JELLY',
      log: 'SIGHTING: SAUCE-LUMINOUS MEDUSA SWARM',
    },
    {
      sprite: 'landmark-void-manta',
      label: 'SKYWAY MANTA',
      log: 'SIGHTING: CORPORATE SLIPSTREAM MANTA',
    },
  ],
  'terminal-void': [
    {
      sprite: 'horror-eye-ring',
      label: 'TERMINAL EYE',
      log: 'SIGHTING: TERMINAL SWARM OBSERVER AWAKENED',
    },
    {
      sprite: 'horror-dreadnought',
      label: 'HEAT-DEATH TITAN',
      log: 'SIGHTING: LAST LEVIATHAN AT THE EDGE OF TIME',
    },
  ],
}

const ASTEROID_SPRITES: readonly TimelineAnimatedSpriteId[] = [
  'asteroid-crater',
  'asteroid-crystal',
  'asteroid-comet',
  'asteroid-magma',
  'asteroid-shard',
  'asteroid-sponge',
]

const ANOMALY_SPRITES: readonly TimelineAnimatedSpriteId[] = [
  'singularity-tilted',
  'singularity-quasar',
  'singularity-binary',
]

const OFF_COURSE_STALKER_BY_REALM: Record<
  TimelineRealmId,
  { spriteId: TimelineAnimatedSpriteId; label: string }
> = {
  'primordial-seam': {
    spriteId: 'horror-worm',
    label: 'PRIMORDIAL LEVIATHAN',
  },
  'orbital-graveyard': {
    spriteId: 'horror-dreadnought',
    label: 'VOID DREADNOUGHT',
  },
  'alpha-omega-rift': {
    spriteId: 'horror-eye-ring',
    label: 'THE UNBLINKING MAW',
  },
  'neon-abyss': {
    spriteId: 'horror-manta',
    label: 'ABYSSAL VOID MANTA',
  },
  'terminal-void': {
    spriteId: 'horror-dreadnought',
    label: 'TERMINAL HORROR',
  },
}

function createIdleVoidStalker(): StageVoidStalker {
  return {
    active: false,
    phase: 'idle',
    phaseTimer: 0,
    spriteId: 'horror-worm',
    label: 'PRIMORDIAL LEVIATHAN',
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    breachX: 0,
    breachY: 0,
    attackCharge: 0,
    attackCooldown: 1.2,
    lungeWindup: 0,
    lungeTimer: 0,
    lungeCooldown: 2.5,
    lungeDirX: 1,
    lungeDirY: 0,
    stunTimer: 0,
    safeReturnTimer: 0,
    phaseSeed: 0,
  }
}

function resetVoidStalker(runtime: TimelineStageRuntime) {
  runtime.offCourseDistance = 0
  runtime.offCourseTimer = 0
  runtime.voidStalker = createIdleVoidStalker()
}

function computeDistanceToRealmTrail(
  ship: TimelineShipState,
  graph: TimelineSpacetimeGraph,
): { dist: number; nearestX: number; nearestY: number } {
  const realmId = ship.currentRealmId
  const corridor = graph.corridorNodesByRealm[realmId] ?? []
  const pts: Array<[number, number]> = []

  const returnPortal = graph.portals.find(
    p => p.fromRealmId === realmId && !p.isForward,
  )
  if (returnPortal) pts.push([returnPortal.pos[0], returnPortal.pos[1]])

  for (const idx of corridor) {
    const node = graph.nodes[idx]
    if (node) pts.push([node.worldPos[0], node.worldPos[1]])
  }

  const forwardPortal = graph.portals.find(
    p => p.fromRealmId === realmId && p.isForward,
  )
  if (forwardPortal) pts.push([forwardPortal.pos[0], forwardPortal.pos[1]])

  if (pts.length === 0) {
    return { dist: 0, nearestX: ship.pos[0], nearestY: ship.pos[1] }
  }
  if (pts.length === 1) {
    return {
      dist: Math.hypot(ship.pos[0] - pts[0][0], ship.pos[1] - pts[0][1]),
      nearestX: pts[0][0],
      nearestY: pts[0][1],
    }
  }

  const px = ship.pos[0]
  const py = ship.pos[1]
  let bestDistSq = Infinity
  let bestX = pts[0][0]
  let bestY = pts[0][1]

  for (let i = 0; i < pts.length - 1; i++) {
    const ax = pts[i][0]
    const ay = pts[i][1]
    const bx = pts[i + 1][0]
    const by = pts[i + 1][1]
    const abx = bx - ax
    const aby = by - ay
    const lenSq = abx * abx + aby * aby
    const t =
      lenSq > 0.001
        ? Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq))
        : 0
    const cx = ax + abx * t
    const cy = ay + aby * t
    const dSq = (px - cx) * (px - cx) + (py - cy) * (py - cy)
    if (dSq < bestDistSq) {
      bestDistSq = dSq
      bestX = cx
      bestY = cy
    }
  }

  return { dist: Math.sqrt(bestDistSq), nearestX: bestX, nearestY: bestY }
}

export function createTimelineStageRuntime(): TimelineStageRuntime {
  return {
    stageBannerTitle: '',
    stageBannerSubtitle: '',
    stageBannerRule: '',
    stageBannerTimer: 0,
    activeRealmId: null,
    pulseWaveOrigin: [0, 0],
    pulseWaveRadius: 0,
    pulseWaveActive: false,
    scanHighlightTimer: 0,
    lastActionPressed: false,
    unlockedRealms: new Set<TimelineRealmId>(['primordial-seam']),
    revealedNodes: new Set([0]),
    tunedNodes: new Set(),
    discoveredEncounters: new Set(),
    lastTunedNodeIndex: null,
    tuneBeamTimer: 0,
    tuneRingOrigin: [0, 0],
    tuneRingRadius: 0,
    corridorShards: [],
    shardBursts: [],
    encounters: [],
    enemyBolts: [],
    nextBoltId: 1,
    shardStreak: 0,
    shardSurgeTimer: 0,
    shield: 100,
    maxShield: 100,
    shieldHitFlash: 0,
    shieldInvulnTimer: 0,
    shieldRechargeDelay: 0,
    speedBoostTimer: 0,
    speedMultiplier: 1,
    aiPulseRequested: false,
    tunedInRealm: 0,
    totalInRealm: 0,
    relicsInRealm: 0,
    totalRelicsInRealm: 0,
    gateCharge: 0,
    echoWaveX: 11000,
    lightCones: [],
    gravityWells: [],
    mirandaTimer: MIRANDA_CYCLE_SECONDS,
    mirandaLoopCount: 1342,
    supernovaWaveRadius: 0,
    supernovaActive: false,
    inTachyonShelter: false,
    shelters: [],
    sauceHazards: [],
    sonarVisibility: 0.72,
    offCourseDistance: 0,
    offCourseTimer: 0,
    nearestTrailPos: [0, 0],
    voidStalker: createIdleVoidStalker(),
  }
}

export function requiredSignalsForRealm(corridorLength: number): number {
  return Math.max(1, Math.min(3, corridorLength))
}

function updateRealmProgress(
  runtime: TimelineStageRuntime,
  realmId: TimelineRealmId,
  graph: TimelineSpacetimeGraph,
) {
  const corridor = graph.corridorNodesByRealm[realmId] ?? []
  let tuned = 0
  for (const idx of corridor) {
    if (runtime.tunedNodes.has(idx)) tuned++
  }
  runtime.tunedInRealm = tuned
  runtime.totalInRealm = corridor.length

  let relicsFound = 0
  let totalRelics = 0
  for (const enc of runtime.encounters) {
    if (enc.kind === 'relic-cache' || enc.kind === 'watcher-encounter') {
      totalRelics++
      if (enc.discovered || runtime.discoveredEncounters.has(enc.id)) {
        enc.discovered = true
        relicsFound++
      }
    }
  }
  runtime.relicsInRealm = relicsFound
  runtime.totalRelicsInRealm = totalRelics

  const needed = requiredSignalsForRealm(corridor.length)
  runtime.gateCharge =
    corridor.length > 0
      ? Math.min(1, (tuned + relicsFound * 0.35) / needed)
      : 1

  if (runtime.gateCharge >= 1) {
    const forward = graph.portals.find(
      p => p.fromRealmId === realmId && p.isForward,
    )
    if (forward) runtime.unlockedRealms.add(forward.toRealmId)
  }
}

export function creditStageNodeDecoded(
  runtime: TimelineStageRuntime,
  nodeIndex: number,
  graph: TimelineSpacetimeGraph,
  activeRealmId: TimelineRealmId,
): boolean {
  const node = graph.nodes[nodeIndex]
  if (!node || node.isRedacted) return false
  const newlyTuned = !runtime.tunedNodes.has(nodeIndex)
  runtime.tunedNodes.add(nodeIndex)
  runtime.revealedNodes.add(nodeIndex)
  runtime.lastTunedNodeIndex = nodeIndex
  runtime.tuneBeamTimer = 1.15
  runtime.tuneRingOrigin = [node.worldPos[0], node.worldPos[1]]
  runtime.tuneRingRadius = 40
  updateRealmProgress(runtime, node.realmId, graph)
  if (activeRealmId !== node.realmId) {
    updateRealmProgress(runtime, activeRealmId, graph)
  }
  return newlyTuned
}

export function resetStageRuntimeForNewGame(runtime: TimelineStageRuntime) {
  runtime.unlockedRealms.clear()
  runtime.unlockedRealms.add('primordial-seam')
  runtime.revealedNodes.clear()
  runtime.revealedNodes.add(0)
  runtime.tunedNodes.clear()
  runtime.discoveredEncounters.clear()
  runtime.lastTunedNodeIndex = null
  runtime.tuneBeamTimer = 0
  runtime.enemyBolts = []
  runtime.shardBursts = []
  runtime.shardStreak = 0
  runtime.shardSurgeTimer = 0
  runtime.shield = runtime.maxShield
  runtime.shieldHitFlash = 0
  runtime.shieldInvulnTimer = 0
  runtime.speedBoostTimer = 0
  runtime.speedMultiplier = 1
  runtime.gateCharge = 0
  runtime.tunedInRealm = 0
  runtime.relicsInRealm = 0
  runtime.activeRealmId = null
  resetVoidStalker(runtime)
}

function lockSignalNode(
  runtime: TimelineStageRuntime,
  ship: TimelineShipState,
  graph: TimelineSpacetimeGraph,
  nodeIndex: number,
  announce = true,
) {
  const node = graph.nodes[nodeIndex]
  if (!node || node.isRedacted || runtime.tunedNodes.has(nodeIndex))
    return false
  runtime.tunedNodes.add(nodeIndex)
  runtime.revealedNodes.add(nodeIndex)
  runtime.lastTunedNodeIndex = nodeIndex
  runtime.tuneBeamTimer = 1.15
  runtime.tuneRingOrigin = [node.worldPos[0], node.worldPos[1]]
  runtime.tuneRingRadius = 28
  ship.horrorProximity = Math.max(0, ship.horrorProximity - 0.25)
  updateRealmProgress(runtime, ship.currentRealmId, graph)

  if (announce && runtime.totalInRealm > 0 && runtime.tunedInRealm >= runtime.totalInRealm) {
    ship.statusBanner = 'GATE CHARGED'
    ship.statusBannerTimer = 1.6
  }
  return true
}

function buildCorridorShardsAndEncounters(
  realmId: TimelineRealmId,
  graph: TimelineSpacetimeGraph,
  discoveredEncounters: Set<string>,
): {
  shards: StageCorridorShard[]
  encounters: StageAdventureEncounter[]
} {
  const shards: StageCorridorShard[] = []
  const encounters: StageAdventureEncounter[] = []
  const corridor = graph.corridorNodesByRealm[realmId] ?? []
  const forwardPortal = graph.portals.find(
    p => p.fromRealmId === realmId && p.isForward,
  )
  const waypoints: Array<[number, number]> = corridor
    .map(idx => graph.nodes[idx])
    .filter((n): n is NonNullable<typeof n> => Boolean(n))
    .map(n => [n.worldPos[0], n.worldPos[1]])
  if (forwardPortal) {
    waypoints.push([forwardPortal.pos[0], forwardPortal.pos[1]])
  }

  let seed = realmId.length * 13337 + TIMELINE_REALMS[realmId].actNumber * 997
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }

  // Act-tailored adventure encounter choreography so each leg feels distinct!
  const actPatterns: Record<TimelineRealmId, readonly StageEncounterKind[]> = {
    'primordial-seam': [
      'boost-ring',
      'relic-cache',
      'asteroid-cluster',
      'watcher-encounter',
      'boost-ring',
      'relic-cache',
      'anomaly-well',
      'asteroid-cluster',
      'boost-ring',
    ],
    'orbital-graveyard': [
      'asteroid-cluster',
      'relic-cache',
      'anomaly-well',
      'boost-ring',
      'watcher-encounter',
      'relic-cache',
    ],
    'alpha-omega-rift': [
      'watcher-encounter',
      'relic-cache',
      'anomaly-well',
      'asteroid-cluster',
      'boost-ring',
      'watcher-encounter',
      'relic-cache',
      'asteroid-cluster',
      'anomaly-well',
      'relic-cache',
      'boost-ring',
    ],
    'neon-abyss': [
      'boost-ring',
      'relic-cache',
      'boost-ring',
      'asteroid-cluster',
      'relic-cache',
      'watcher-encounter',
      'boost-ring',
      'relic-cache',
    ],
    'terminal-void': ['watcher-encounter', 'anomaly-well', 'relic-cache'],
  }

  const pattern = actPatterns[realmId]
  const relics = RELIC_CATALOG[realmId]
  const watchers = WATCHER_CATALOG[realmId]
  const accent = TIMELINE_BRANCH_COLORS[TIMELINE_REALMS[realmId].branchId]

  let relicCursor = 0
  let watcherCursor = 0

  for (let i = 0; i < waypoints.length - 1; i++) {
    const [ax, ay] = waypoints[i]
    const [bx, by] = waypoints[i + 1]
    const dx = bx - ax
    const dy = by - ay
    const dist = Math.hypot(dx, dy)
    if (dist < 600) continue
    const ux = dx / dist
    const uy = dy / dist
    const nx = -uy
    const ny = ux
    const arcSide = i % 2 === 0 ? 1 : -1
    const heading = Math.atan2(uy, ux)

    // 1. Sparse trail of 2–3 distant Slipstream Shards across non-void legs (every 3rd leg stays pure empty void!)
    const isQuietVoidLeg = i % 3 === 1
    const shardStops = isQuietVoidLeg ? [0.5] : dist > 3800 ? [0.28, 0.52, 0.76] : [0.34, 0.68]
    for (const t of shardStops) {
      const arch = Math.sin(t * Math.PI) * 210 * arcSide
      shards.push({
        id: `shard-${realmId}-${i}-${t}`,
        x: ax + dx * t + nx * arch,
        y: ay + dy * t + ny * arch,
        collected: false,
        phase: i * 1.4 + t * 5.2,
        color: t > 0.55 ? '#fef08a' : accent,
      })
    }

    // Leave every 3rd corridor stretch as pure, quiet, hauntingly empty cosmic void!
    if (isQuietVoidLeg) continue

    // 2. Varied Mid-Leg Adventure Encounter out in the expanse of non-void stretches
    const encounterIdx = i - Math.floor((i + 1) / 3)
    const kind = pattern[encounterIdx % pattern.length]
    const midT = 0.5 + (rand() - 0.5) * 0.14
    const midArch = Math.sin(midT * Math.PI) * 210 * arcSide
    const midX = ax + dx * midT + nx * midArch
    const midY = ay + dy * midT + ny * midArch
    const encId = `enc-${realmId}-${i}-${kind}`

    if (kind === 'boost-ring') {
      encounters.push({
        id: encId,
        kind,
        x: midX,
        y: midY,
        angle: heading,
        radius: 155,
        color: '#fef08a',
        label: 'SLIPSTREAM RING',
        loreLog: 'SLIPSTREAM SURGE · HYPER-VELOCITY BOOST',
        discovered: discoveredEncounters.has(encId),
        cooldown: 0,
        phase: rand() * Math.PI * 2,
      })
    } else if (kind === 'relic-cache') {
      const spec = relics[relicCursor % relics.length]
      relicCursor++
      const sideOffset = (280 + rand() * 140) * -arcSide
      encounters.push({
        id: encId,
        kind,
        x: midX + nx * sideOffset,
        y: midY + ny * sideOffset,
        angle: (rand() - 0.5) * 0.3,
        radius: 230,
        color: '#f59e0b',
        spriteId: spec.sprite,
        label: spec.label,
        loreLog: spec.log,
        discovered: discoveredEncounters.has(encId),
        cooldown: 0,
        phase: rand() * Math.PI * 2,
      })
    } else if (kind === 'asteroid-cluster') {
      const rocks: StageClusterRock[] = []
      // Realistic astronomical asteroid-field hierarchy: 1 giant crag, 2 mid boulders, 3 tiny gravel/crumb rocks (< 24px ship!)
      const radiusTiers = [
        48 + rand() * 18,
        24 + rand() * 10,
        19 + rand() * 9,
        11 + rand() * 5,
        9 + rand() * 5,
        8 + rand() * 4,
      ]
      const rockCount = radiusTiers.length
      for (let r = 0; r < rockCount; r++) {
        const spreadAngle = (r / rockCount) * Math.PI * 2 + rand() * 0.75
        const spreadDist = 110 + rand() * 340
        rocks.push({
          offsetX: Math.cos(spreadAngle) * spreadDist,
          offsetY: Math.sin(spreadAngle) * spreadDist,
          radius: radiusTiers[r],
          spriteId: ASTEROID_SPRITES[(i + r) % ASTEROID_SPRITES.length],
          driftX: (rand() - 0.5) * 26,
          driftY: (rand() - 0.5) * 26,
          phase: rand() * Math.PI * 2,
        })
      }
      encounters.push({
        id: encId,
        kind,
        x: midX,
        y: midY,
        angle: heading,
        radius: 420,
        color: '#fb923c',
        label: 'DRIFTING BELT',
        loreLog: 'ASTEROID BELT CLEARED',
        discovered: discoveredEncounters.has(encId),
        cooldown: 0,
        phase: rand() * Math.PI * 2,
        rocks,
      })
    } else if (kind === 'anomaly-well') {
      const sideOffset = (310 + rand() * 110) * arcSide
      encounters.push({
        id: encId,
        kind,
        x: midX + nx * sideOffset,
        y: midY + ny * sideOffset,
        angle: heading,
        radius: 360,
        color: '#c084fc',
        spriteId: ANOMALY_SPRITES[i % ANOMALY_SPRITES.length],
        label: 'SLINGSHOT EDDY',
        loreLog: 'GRAVITATIONAL SLINGSHOT · TRAJECTORY BOOSTED',
        discovered: discoveredEncounters.has(encId),
        cooldown: 0,
        phase: rand() * Math.PI * 2,
      })
    } else {
      const spec = watchers[watcherCursor % watchers.length]
      watcherCursor++
      const sideOffset = (260 + rand() * 140) * -arcSide
      encounters.push({
        id: encId,
        kind: 'watcher-encounter',
        x: midX + nx * sideOffset,
        y: midY + ny * sideOffset,
        angle: heading + Math.PI * 0.5,
        radius: 310,
        color: '#f472b6',
        spriteId: spec.sprite,
        label: spec.label,
        loreLog: spec.log,
        discovered: discoveredEncounters.has(encId),
        cooldown: 0,
        phase: rand() * Math.PI * 2,
      })
    }
  }

  return { shards, encounters }
}

export function getClusterRockPosition(
  enc: StageAdventureEncounter,
  rock: StageClusterRock,
  animationTime: number,
): [number, number] {
  return [
    enc.x +
      rock.offsetX +
      Math.sin(animationTime * 0.72 + rock.phase) * 95 +
      Math.cos(animationTime * 0.35 + rock.phase * 1.4) * rock.driftX * 2.2,
    enc.y +
      rock.offsetY +
      Math.cos(animationTime * 0.64 + rock.phase) * 88 +
      Math.sin(animationTime * 0.32 + rock.phase * 1.3) * rock.driftY * 2.2,
  ]
}

export function getWatcherPosition(
  enc: StageAdventureEncounter,
  animationTime: number,
): [number, number] {
  const sway = Math.sin(animationTime * 0.36 + enc.phase) * 320
  return [
    enc.x + Math.cos(enc.angle) * sway,
    enc.y + Math.sin(enc.angle) * sway,
  ]
}

function resolveSafeRecallNodeIndex(
  graph: TimelineSpacetimeGraph,
  ship: TimelineShipState,
  beaconNodeIndexes?: ReadonlySet<number>,
): { nodeIndex: number; isBeacon: boolean } {
  const corridor = graph.corridorNodesByRealm[ship.currentRealmId] ?? []
  if (beaconNodeIndexes && beaconNodeIndexes.size > 0) {
    let bestBeacon = -1
    let bestDist = Number.POSITIVE_INFINITY
    for (const idx of corridor) {
      if (!beaconNodeIndexes.has(idx)) continue
      const n = graph.nodes[idx]
      if (!n || n.isRedacted) continue
      const d = Math.hypot(n.worldPos[0] - ship.pos[0], n.worldPos[1] - ship.pos[1])
      if (d < bestDist) {
        bestDist = d
        bestBeacon = idx
      }
    }
    if (bestBeacon >= 0) return { nodeIndex: bestBeacon, isBeacon: true }
  }
  const fallback = corridor[0] ?? 0
  return { nodeIndex: fallback, isBeacon: false }
}

function applyShieldDamage(
  runtime: TimelineStageRuntime,
  ship: TimelineShipState,
  graph: TimelineSpacetimeGraph,
  amount: number,
  reason: string,
  beaconNodeIndexes?: ReadonlySet<number>,
  onShieldOverload?: (anchorNodeIndex: number, isBeacon: boolean) => void,
) {
  if (runtime.shieldInvulnTimer > 0) return false
  runtime.shield = Math.max(0, runtime.shield - amount)
  runtime.shieldHitFlash = 1
  runtime.shieldInvulnTimer = TIMELINE_SURVIVAL_CONFIG.hitInvulnSec
  runtime.shieldRechargeDelay = TIMELINE_SURVIVAL_CONFIG.rechargeDelaySec
  ship.cameraShake = Math.max(ship.cameraShake, 0.55)
  ship.horrorProximity = Math.min(1, ship.horrorProximity + 0.25)

  if (runtime.shield <= 0) {
    const recall = resolveSafeRecallNodeIndex(graph, ship, beaconNodeIndexes)
    placeShipAtNode(ship, graph, recall.nodeIndex, true)
    ship.pos[0] -= 150
    runtime.enemyBolts = []
    resetVoidStalker(runtime)
    runtime.shield = Math.round(
      runtime.maxShield * TIMELINE_SURVIVAL_CONFIG.overloadRestoreShieldPct,
    )
    runtime.shieldInvulnTimer = TIMELINE_SURVIVAL_CONFIG.overloadInvulnSec
    runtime.pulseWaveOrigin = [ship.pos[0], ship.pos[1]]
    runtime.pulseWaveRadius = 40
    runtime.pulseWaveActive = true
    ship.retrocausalJumpFlash = Math.max(ship.retrocausalJumpFlash, 0.78)
    ship.statusBanner = 'RECALLED'
    ship.statusBannerTimer = 1.6
    onShieldOverload?.(recall.nodeIndex, recall.isBeacon)
  }
  return true
}

function grantSpeedPowerUp(
  runtime: TimelineStageRuntime,
  duration: number,
  multiplier: number,
  shieldBonus = 0,
) {
  runtime.speedBoostTimer = Math.min(6.5, Math.max(runtime.speedBoostTimer, duration))
  runtime.speedMultiplier = Math.max(runtime.speedMultiplier, multiplier)
  runtime.shardSurgeTimer = Math.max(runtime.shardSurgeTimer, Math.min(duration, 2.5))
  if (shieldBonus > 0) {
    runtime.shield = Math.min(runtime.maxShield, runtime.shield + shieldBonus)
  }
}

export function initializeStageForRealm(
  runtime: TimelineStageRuntime,
  realmId: TimelineRealmId,
  graph: TimelineSpacetimeGraph,
) {
  runtime.activeRealmId = realmId
  const meta = STAGE_METADATA[realmId]
  const realm = TIMELINE_REALMS[realmId]
  runtime.stageBannerTitle = `${meta.code} · ${meta.title}`
  runtime.stageBannerSubtitle = realm.subtitle
  runtime.stageBannerRule = meta.rule
  runtime.stageBannerTimer = 2.0
  runtime.pulseWaveActive = false
  runtime.pulseWaveRadius = 0
  runtime.scanHighlightTimer = 4.2
  runtime.lastTunedNodeIndex = null
  runtime.tuneBeamTimer = 0
  runtime.shardStreak = 0
  runtime.shardSurgeTimer = 0
  runtime.shardBursts = []
  runtime.enemyBolts = []
  resetVoidStalker(runtime)
  runtime.shield = Math.min(runtime.maxShield, Math.max(runtime.shield, 75))
  runtime.shieldHitFlash = 0
  runtime.shieldInvulnTimer = 0.8
  runtime.aiPulseRequested = false
  runtime.sonarVisibility = realmId === 'terminal-void' ? 0.72 : 1

  runtime.lightCones = []
  runtime.gravityWells = []
  runtime.shelters = []
  runtime.sauceHazards = []

  const built = buildCorridorShardsAndEncounters(
    realmId,
    graph,
    runtime.discoveredEncounters,
  )
  runtime.corridorShards = built.shards
  runtime.encounters = built.encounters
  updateRealmProgress(runtime, realmId, graph)

  const corridor = graph.corridorNodesByRealm[realmId] ?? []
  const firstNode = graph.nodes[corridor[0] ?? 0]
  const lastNode = graph.nodes[corridor[corridor.length - 1] ?? 0]
  const spanMinX = firstNode ? firstNode.worldPos[0] - 800 : -6000
  const spanMaxX = lastNode ? lastNode.worldPos[0] + 800 : 6000
  const spanWidth = Math.max(4000, spanMaxX - spanMinX)

  let seed = realmId.length * 7919
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }

  if (realmId === 'orbital-graveyard') {
    const count = 7
    for (let i = 0; i < count; i++) {
      runtime.lightCones.push({
        x: spanMinX + ((i + 0.5) / count) * spanWidth,
        y: (i % 2 === 0 ? 1 : -1) * (820 + rand() * 640),
        angle: rand() * Math.PI * 2,
        spinSpeed: (i % 2 === 0 ? 1 : -1) * (0.4 + rand() * 0.28),
        length: 1250,
        halfSpread: 0.22,
      })
    }
    for (const ent of graph.ambientEntities) {
      if (
        ent.realmId === 'orbital-graveyard' &&
        (ent.kind === 'brown-dwarf' || ent.kind === 'planet-giant')
      ) {
        runtime.gravityWells.push({
          x: ent.pos[0],
          y: ent.pos[1],
          mass: 2.4e7,
          wellRadius: 1500,
          coreRadius: ent.baseSize * 0.42,
        })
      }
    }
  } else if (realmId === 'alpha-omega-rift') {
    runtime.mirandaTimer = MIRANDA_CYCLE_SECONDS
    runtime.supernovaActive = false
    runtime.supernovaWaveRadius = 0
    const count = 8
    for (let i = 0; i < count; i++) {
      runtime.shelters.push({
        x: spanMinX + ((i + 0.5) / count) * spanWidth + (rand() - 0.5) * 400,
        y: (i % 2 === 0 ? 1 : -1) * (680 + rand() * 720),
        radius: 310,
      })
    }
  } else if (realmId === 'neon-abyss') {
    const count = 12
    for (let i = 0; i < count; i++) {
      runtime.sauceHazards.push({
        x: spanMinX + ((i + 0.5) / count) * spanWidth + (rand() - 0.5) * 320,
        y: (i % 2 === 0 ? 1 : -1) * (540 + rand() * 780),
        radius: i % 3 === 2 ? 190 : 230,
        isPurifier: i % 3 === 2,
        phase: rand() * Math.PI * 2,
      })
    }
  }
}

export function triggerStageAction(
  runtime: TimelineStageRuntime,
  ship: TimelineShipState,
  graph: TimelineSpacetimeGraph,
) {
  const realmId = ship.currentRealmId
  runtime.pulseWaveOrigin = [ship.pos[0], ship.pos[1]]
  runtime.pulseWaveRadius = 28
  runtime.pulseWaveActive = true
  runtime.scanHighlightTimer = 6.5

  if (realmId === 'terminal-void') {
    runtime.sonarVisibility = 1
  }

  let newlyTuned = 0
  for (const node of graph.nodes) {
    if (node.realmId !== realmId) continue
    const d = Math.hypot(
      node.worldPos[0] - ship.pos[0],
      node.worldPos[1] - ship.pos[1],
    )
    if (d <= 3200) {
      runtime.revealedNodes.add(node.index)
    }
    if (!node.isRedacted && d <= 980) {
      if (lockSignalNode(runtime, ship, graph, node.index, false)) {
        newlyTuned++
      }
    }
  }

  // Pulse Shockwave vaporizes incoming enemy bolts & stuns/repels aggressive monsters!
  let deflectedBolts = 0
  for (let i = runtime.enemyBolts.length - 1; i >= 0; i--) {
    const bolt = runtime.enemyBolts[i]
    if (Math.hypot(bolt.x - ship.pos[0], bolt.y - ship.pos[1]) <= 680) {
      runtime.shardBursts.push({
        x: bolt.x,
        y: bolt.y,
        age: 0,
        color: '#67e8f9',
      })
      runtime.enemyBolts.splice(i, 1)
      deflectedBolts++
    }
  }

  // Pulse Scan also remotely salvages nearby relics and stuns/logs nearby deep-space watchers!
  let loggedEncounter: StageAdventureEncounter | null = null
  let stunnedMonster = false
  for (const enc of runtime.encounters) {
    if (enc.kind !== 'relic-cache' && enc.kind !== 'watcher-encounter') continue
    const d = Math.hypot(enc.x - ship.pos[0], enc.y - ship.pos[1])
    if (enc.kind === 'watcher-encounter' && d <= 860) {
      enc.stunTimer = 3.2
      enc.attackCharge = 0
      enc.cooldown = Math.max(enc.cooldown, 3.0)
      stunnedMonster = true
    }
    if (!enc.discovered && d <= 950) {
      enc.discovered = true
      runtime.discoveredEncounters.add(enc.id)
      runtime.shardBursts.push({
        x: enc.x,
        y: enc.y,
        age: 0,
        color: enc.color,
      })
      if (enc.kind === 'relic-cache') {
        grantSpeedPowerUp(runtime, 4.0, 1.5, 30)
      }
      ship.horrorProximity = Math.max(0, ship.horrorProximity - 0.3)
      loggedEncounter = enc
    }
  }
  if (loggedEncounter) {
    updateRealmProgress(runtime, realmId, graph)
  }
}

export function stepTimelineStageMechanics(options: {
  runtime: TimelineStageRuntime
  ship: TimelineShipState
  graph: TimelineSpacetimeGraph
  actionHeld: boolean
  isThrusting: boolean
  animationTime: number
  delta: number
  autopilotActive: boolean
  voidCorruptionPct?: number
  beaconNodeIndexes?: ReadonlySet<number>
  onShieldOverload?: (anchorNodeIndex: number, isBeacon: boolean) => void
}) {
  const {
    runtime,
    ship,
    graph,
    actionHeld,
    isThrusting,
    animationTime,
    delta,
    autopilotActive,
    voidCorruptionPct = 50,
    beaconNodeIndexes,
    onShieldOverload,
  } = options

  if (runtime.activeRealmId !== ship.currentRealmId) {
    initializeStageForRealm(runtime, ship.currentRealmId, graph)
  }

  runtime.stageBannerTimer = Math.max(0, runtime.stageBannerTimer - delta)
  runtime.scanHighlightTimer = Math.max(0, runtime.scanHighlightTimer - delta)
  runtime.shardSurgeTimer = Math.max(0, runtime.shardSurgeTimer - delta)
  runtime.shieldHitFlash = Math.max(0, runtime.shieldHitFlash - delta * 2.4)
  runtime.shieldInvulnTimer = Math.max(0, runtime.shieldInvulnTimer - delta)
  runtime.shieldRechargeDelay = Math.max(0, runtime.shieldRechargeDelay - delta)

  let nearKitchenBeacon = false
  if (beaconNodeIndexes && beaconNodeIndexes.size > 0) {
    for (const bIdx of beaconNodeIndexes) {
      const bn = graph.nodes[bIdx]
      if (
        bn &&
        bn.realmId === ship.currentRealmId &&
        Math.hypot(bn.worldPos[0] - ship.pos[0], bn.worldPos[1] - ship.pos[1]) <
          TIMELINE_SURVIVAL_CONFIG.beaconShelterRadius
      ) {
        nearKitchenBeacon = true
        break
      }
    }
  }

  if (nearKitchenBeacon) {
    ship.horrorProximity = Math.max(0, ship.horrorProximity - delta * 1.8)
    if (runtime.shield < runtime.maxShield) {
      runtime.shield = Math.min(
        runtime.maxShield,
        runtime.shield + delta * TIMELINE_SURVIVAL_CONFIG.beaconBonusRechargePerSec,
      )
    }
  } else if (!autopilotActive && voidCorruptionPct >= TIMELINE_SURVIVAL_CONFIG.voidHungerDrainStartPct && !runtime.inTachyonShelter) {
    const drainRatio = Math.min(
      1,
      (voidCorruptionPct - TIMELINE_SURVIVAL_CONFIG.voidHungerDrainStartPct) /
        (96 - TIMELINE_SURVIVAL_CONFIG.voidHungerDrainStartPct),
    )
    if (runtime.shield > TIMELINE_SURVIVAL_CONFIG.voidHungerCriticalFloor) {
      runtime.shield = Math.max(
        TIMELINE_SURVIVAL_CONFIG.voidHungerCriticalFloor,
        runtime.shield - delta * TIMELINE_SURVIVAL_CONFIG.voidHungerAmbientDrainPerSec * (0.35 + drainRatio * 0.65),
      )
    }
  }

  if (runtime.shieldRechargeDelay <= 0 && runtime.shield < runtime.maxShield) {
    const hungerRatio = nearKitchenBeacon
      ? 0
      : Math.max(
          0,
          Math.min(
            1,
            (voidCorruptionPct - TIMELINE_SURVIVAL_CONFIG.voidHungerThresholdPct) /
              (96 - TIMELINE_SURVIVAL_CONFIG.voidHungerThresholdPct),
          ),
        )
    const rechargeRate =
      TIMELINE_SURVIVAL_CONFIG.baseRechargePerSec *
      (1 - hungerRatio * TIMELINE_SURVIVAL_CONFIG.voidHungerMaxRechargePenalty)
    runtime.shield = Math.min(runtime.maxShield, runtime.shield + delta * rechargeRate)
  }

  if (runtime.speedBoostTimer > 0) {
    runtime.speedBoostTimer = Math.max(0, runtime.speedBoostTimer - delta)
    if (runtime.speedBoostTimer <= 0) {
      runtime.speedMultiplier = 1
    }
  }

  if (runtime.tuneBeamTimer > 0) {
    runtime.tuneBeamTimer = Math.max(0, runtime.tuneBeamTimer - delta)
    runtime.tuneRingRadius += delta * 540
  }

  for (let i = runtime.shardBursts.length - 1; i >= 0; i--) {
    runtime.shardBursts[i].age += delta
    if (runtime.shardBursts[i].age > 0.65) {
      runtime.shardBursts.splice(i, 1)
    }
  }

  if (
    (actionHeld && !runtime.lastActionPressed) ||
    (autopilotActive && runtime.aiPulseRequested)
  ) {
    runtime.aiPulseRequested = false
    triggerStageAction(runtime, ship, graph)
  }
  runtime.lastActionPressed = actionHeld

  if (runtime.pulseWaveActive) {
    runtime.pulseWaveRadius += delta * 2400
    for (const node of graph.nodes) {
      if (node.realmId !== ship.currentRealmId) continue
      const d = Math.hypot(
        node.worldPos[0] - runtime.pulseWaveOrigin[0],
        node.worldPos[1] - runtime.pulseWaveOrigin[1],
      )
      if (d <= runtime.pulseWaveRadius) {
        runtime.revealedNodes.add(node.index)
      }
    }
    // Active expanding Pulse Wave also vaporizes any incoming Void Bolts it sweeps across!
    for (let i = runtime.enemyBolts.length - 1; i >= 0; i--) {
      const bolt = runtime.enemyBolts[i]
      const bd = Math.hypot(
        bolt.x - runtime.pulseWaveOrigin[0],
        bolt.y - runtime.pulseWaveOrigin[1],
      )
      if (bd <= runtime.pulseWaveRadius + 30) {
        runtime.shardBursts.push({
          x: bolt.x,
          y: bolt.y,
          age: 0,
          color: '#67e8f9',
        })
        runtime.enemyBolts.splice(i, 1)
      }
    }
    if (runtime.pulseWaveRadius > 4200) {
      runtime.pulseWaveActive = false
    }
  }

  // Off-course Deep-Space Horror Stalker: warns when straying off the trail, breaches & attacks if too far off course!
  const trailProbe = computeDistanceToRealmTrail(ship, graph)
  runtime.offCourseDistance = trailProbe.dist
  runtime.nearestTrailPos = [trailProbe.nearestX, trailProbe.nearestY]
  const stalker = runtime.voidStalker

  if (autopilotActive) {
    runtime.offCourseTimer = 0
    if (stalker.active) resetVoidStalker(runtime)
  } else {
    const warnDist = 960
    const ambushDist = 1520
    const safeDist = 840

    if (trailProbe.dist >= warnDist) {
      const dreadSeverity = Math.min(1, (trailProbe.dist - warnDist) / 900)
      ship.horrorProximity = Math.max(ship.horrorProximity, 0.34 + dreadSeverity * 0.62)
      stalker.safeReturnTimer = 0

      if (!stalker.active) {
        if (ship.statusBannerTimer <= 0) {
          ship.cameraShake = Math.max(ship.cameraShake, 0.16 + dreadSeverity * 0.14)
          ship.statusBanner = '⚠ OFF COURSE'
          ship.statusBannerTimer = 1.6
        }
        runtime.offCourseTimer += delta * (trailProbe.dist >= ambushDist ? 2.6 : 1.0)
        if (runtime.offCourseTimer >= 1.55 || trailProbe.dist >= ambushDist + 240) {
          const spec = OFF_COURSE_STALKER_BY_REALM[ship.currentRealmId]
          const outDx = ship.pos[0] - trailProbe.nearestX
          const outDy = ship.pos[1] - trailProbe.nearestY
          const outLen = Math.max(1, Math.hypot(outDx, outDy))
          const flankAngle = Math.atan2(outDy / outLen, outDx / outLen) + (Math.sin(animationTime) >= 0 ? 0.32 : -0.32)
          const spawnDist = 720
          const sx = ship.pos[0] + Math.cos(flankAngle) * spawnDist
          const sy = ship.pos[1] + Math.sin(flankAngle) * spawnDist

          stalker.active = true
          stalker.phase = 'breaching'
          stalker.phaseTimer = 0
          stalker.spriteId = spec.spriteId
          stalker.label = spec.label
          stalker.x = sx
          stalker.y = sy
          stalker.vx = 0
          stalker.vy = 0
          stalker.breachX = sx
          stalker.breachY = sy
          stalker.attackCharge = 0
          stalker.attackCooldown = 1.15
          stalker.lungeWindup = 0
          stalker.lungeTimer = 0
          stalker.lungeCooldown = 2.2
          stalker.stunTimer = 0
          stalker.safeReturnTimer = 0
          stalker.phaseSeed = animationTime * 1.7
          ship.cameraShake = Math.max(ship.cameraShake, 0.48)
        }
      }
    } else {
      runtime.offCourseTimer = Math.max(0, runtime.offCourseTimer - delta * 1.8)
      if (stalker.active && stalker.phase !== 'retreating' && trailProbe.dist <= safeDist) {
        stalker.safeReturnTimer += delta
        if (stalker.safeReturnTimer >= 0.55) {
          stalker.phase = 'retreating'
          stalker.phaseTimer = 0
          stalker.attackCharge = 0
          stalker.lungeWindup = 0
          stalker.lungeTimer = 0
          stalker.breachX = stalker.x
          stalker.breachY = stalker.y
        }
      }
    }

    if (stalker.active) {
      stalker.phaseTimer += delta
      if (stalker.stunTimer > 0) {
        stalker.stunTimer = Math.max(0, stalker.stunTimer - delta)
      }

      // Active Pulse Scan wave stuns & knocks back the Void Stalker!
      if (
        runtime.pulseWaveActive &&
        stalker.phase !== 'retreating' &&
        stalker.stunTimer <= 0
      ) {
        const pwDist = Math.hypot(
          stalker.x - runtime.pulseWaveOrigin[0],
          stalker.y - runtime.pulseWaveOrigin[1],
        )
        if (pwDist <= runtime.pulseWaveRadius + 70) {
          stalker.stunTimer = 2.6
          stalker.attackCharge = 0
          stalker.lungeWindup = 0
          stalker.lungeTimer = 0
          const kdx = stalker.x - ship.pos[0]
          const kdy = stalker.y - ship.pos[1]
          const klen = Math.max(1, Math.hypot(kdx, kdy))
          stalker.vx = (kdx / klen) * 340
          stalker.vy = (kdy / klen) * 340
          runtime.shardBursts.push({
            x: stalker.x,
            y: stalker.y,
            age: 0,
            color: '#67e8f9',
          })
        }
      }

      if (stalker.phase === 'breaching') {
        ship.horrorProximity = Math.max(ship.horrorProximity, 0.85)
        if (stalker.phaseTimer >= 0.9) {
          stalker.phase = 'stalking'
          stalker.phaseTimer = 0
        }
      } else if (stalker.phase === 'stalking') {
        const dx = ship.pos[0] - stalker.x
        const dy = ship.pos[1] - stalker.y
        const dist = Math.hypot(dx, dy)
        const nx = dist > 1 ? dx / dist : 1
        const ny = dist > 1 ? dy / dist : 0

        // Keep horror relentlessly close if the player flees even deeper into the outer void
        if (dist > 2050 && trailProbe.dist >= ambushDist) {
          const outDx = ship.pos[0] - trailProbe.nearestX
          const outDy = ship.pos[1] - trailProbe.nearestY
          const outLen = Math.max(1, Math.hypot(outDx, outDy))
          const reAngle = Math.atan2(outDy / outLen, outDx / outLen) + 0.25
          stalker.x = ship.pos[0] + Math.cos(reAngle) * 740
          stalker.y = ship.pos[1] + Math.sin(reAngle) * 740
          stalker.breachX = stalker.x
          stalker.breachY = stalker.y
          stalker.phase = 'breaching'
          stalker.phaseTimer = 0
          stalker.vx = 0
          stalker.vy = 0
          ship.cameraShake = Math.max(ship.cameraShake, 0.4)
        } else if (stalker.stunTimer > 0) {
          stalker.vx *= Math.exp(-delta * 2.2)
          stalker.vy *= Math.exp(-delta * 2.2)
          stalker.x += stalker.vx * delta
          stalker.y += stalker.vy * delta
        } else {
          if (stalker.attackCooldown > 0) {
            stalker.attackCooldown = Math.max(0, stalker.attackCooldown - delta)
          }
          if (stalker.lungeCooldown > 0) {
            stalker.lungeCooldown = Math.max(0, stalker.lungeCooldown - delta)
          }

          if (stalker.lungeWindup > 0) {
            stalker.lungeWindup = Math.max(0, stalker.lungeWindup - delta)
            stalker.lungeDirX = nx
            stalker.lungeDirY = ny
            // Coil back menacingly right before striking
            stalker.vx = -nx * 140
            stalker.vy = -ny * 140
            if (stalker.lungeWindup <= 0) {
              stalker.lungeTimer = 0.56
              stalker.lungeCooldown = 3.6
              stalker.vx = stalker.lungeDirX * 1040
              stalker.vy = stalker.lungeDirY * 1040
              ship.cameraShake = Math.max(ship.cameraShake, 0.26)
            }
          } else if (stalker.lungeTimer > 0) {
            stalker.lungeTimer = Math.max(0, stalker.lungeTimer - delta)
            stalker.vx *= Math.exp(-delta * 0.9)
            stalker.vy *= Math.exp(-delta * 0.9)
          } else {
            // Menacing serpent-like pursuit steering
            const chaseSpeed = 570 + Math.min(180, Math.max(0, (trailProbe.dist - warnDist) * 0.14))
            const perpX = -ny
            const perpY = nx
            const weave = Math.sin(animationTime * 3.1 + stalker.phaseSeed) * 145
            const targetVx = nx * chaseSpeed + perpX * weave
            const targetVy = ny * chaseSpeed + perpY * weave
            const steer = 1 - Math.exp(-delta * 3.6)
            stalker.vx += (targetVx - stalker.vx) * steer
            stalker.vy += (targetVy - stalker.vy) * steer

            // Trigger Predator Lunge when close enough
            if (dist < 520 && dist > 155 && stalker.lungeCooldown <= 0 && stalker.attackCharge <= 0) {
              stalker.lungeWindup = 0.48
              stalker.lungeDirX = nx
              stalker.lungeDirY = ny
            } else if (dist < 1120 && stalker.attackCooldown <= 0) {
              // Charge & fire 3-bolt void barrage
              stalker.attackCharge = Math.min(1, stalker.attackCharge + delta * 1.55)
              if (stalker.attackCharge >= 1) {
                stalker.attackCharge = 0
                stalker.attackCooldown = 2.3
                const baseAngle = Math.atan2(dy, dx)
                const boltSpeed = 590
                for (const offset of [-0.21, 0, 0.21]) {
                  const a = baseAngle + offset
                  runtime.enemyBolts.push({
                    id: runtime.nextBoltId++,
                    x: stalker.x + Math.cos(a) * 72,
                    y: stalker.y + Math.sin(a) * 72,
                    vx: Math.cos(a) * boltSpeed,
                    vy: Math.sin(a) * boltSpeed,
                    age: 0,
                    maxAge: 2.7,
                    color: '#f43f5e',
                  })
                }
              }
            } else {
              stalker.attackCharge = Math.max(0, stalker.attackCharge - delta * 2.2)
            }
          }

          stalker.x += stalker.vx * delta
          stalker.y += stalker.vy * delta

          // Contact maul strike: knocks the ship back toward the safe trail and damages shields!
          if (dist < 138) {
            const toTrailX = trailProbe.nearestX - ship.pos[0]
            const toTrailY = trailProbe.nearestY - ship.pos[1]
            const toTrailLen = Math.max(1, Math.hypot(toTrailX, toTrailY))
            ship.vel[0] = (toTrailX / toTrailLen) * 480
            ship.vel[1] = (toTrailY / toTrailLen) * 480
            stalker.vx = -nx * 240
            stalker.vy = -ny * 240
            stalker.lungeTimer = 0
            stalker.lungeCooldown = 2.6
            runtime.shardBursts.push({
              x: ship.pos[0],
              y: ship.pos[1],
              age: 0,
              color: '#f43f5e',
            })
            applyShieldDamage(
              runtime,
              ship,
              graph,
              30,
              `${stalker.label} STRIKE`,
              beaconNodeIndexes,
              onShieldOverload,
            )
          }
        }
      } else if (stalker.phase === 'retreating') {
        const outDx = stalker.x - trailProbe.nearestX
        const outDy = stalker.y - trailProbe.nearestY
        const outLen = Math.max(1, Math.hypot(outDx, outDy))
        stalker.x += (outDx / outLen) * 260 * delta
        stalker.y += (outDy / outLen) * 260 * delta
        if (stalker.phaseTimer >= 1.05) {
          stalker.active = false
          stalker.phase = 'idle'
        }
      }
    }
  }

  // Proximity signal lock / tuning
  for (const node of graph.nodes) {
    if (node.realmId !== ship.currentRealmId) continue
    const dist = Math.hypot(
      node.worldPos[0] - ship.pos[0],
      node.worldPos[1] - ship.pos[1],
    )
    if (dist < 1850) {
      runtime.revealedNodes.add(node.index)
    }
    const lockRadius = Math.max(275, node.displayRadius * 0.92)
    if (!node.isRedacted && dist < lockRadius && !runtime.tunedNodes.has(node.index)) {
      lockSignalNode(runtime, ship, graph, node.index, true)
    }
  }

  // Collectible Slipstream Shards along each adventure stretch — stack speed overdrive + shield top-up!
  for (const shard of runtime.corridorShards) {
    if (shard.collected) continue
    const d = Math.hypot(shard.x - ship.pos[0], shard.y - ship.pos[1])
    if (d < 135) {
      shard.collected = true
      runtime.shardStreak += 1
      grantSpeedPowerUp(runtime, 2.8, 1.32, 6)
      runtime.shardBursts.push({
        x: shard.x,
        y: shard.y,
        age: 0,
        color: shard.color,
      })
      ship.horrorProximity = Math.max(0, ship.horrorProximity - 0.16)
      const speed2d = Math.hypot(ship.vel[0], ship.vel[1])
      const dirX =
        speed2d > 20 ? ship.vel[0] / speed2d : Math.cos(ship.facingAngle)
      const dirY =
        speed2d > 20 ? ship.vel[1] / speed2d : -Math.sin(ship.facingAngle)
      ship.vel[0] = Math.max(-1320, Math.min(1320, ship.vel[0] + dirX * 220))
      ship.vel[1] = Math.max(-1320, Math.min(1320, ship.vel[1] + dirY * 220))
    }
  }

  // Varied Mid-Leg Adventure Encounters (Power-Ups, Salvage, Dodgeable Asteroids, Attacking Monsters!)
  for (const enc of runtime.encounters) {
    if (enc.cooldown > 0) enc.cooldown = Math.max(0, enc.cooldown - delta)
    if (enc.stunTimer && enc.stunTimer > 0) {
      enc.stunTimer = Math.max(0, enc.stunTimer - delta)
    }

    if (enc.kind === 'boost-ring') {
      const d = Math.hypot(enc.x - ship.pos[0], enc.y - ship.pos[1])
      if (d < enc.radius && enc.cooldown <= 0) {
        enc.cooldown = 2.0
        grantSpeedPowerUp(runtime, 4.5, 1.62, 12)
        runtime.shardBursts.push({
          x: enc.x,
          y: enc.y,
          age: 0,
          color: '#fef08a',
        })
        ship.vel[0] = Math.max(
          -1450,
          Math.min(1450, ship.vel[0] + Math.cos(enc.angle) * 440),
        )
        ship.vel[1] = Math.max(
          -1450,
          Math.min(1450, ship.vel[1] + Math.sin(enc.angle) * 440),
        )
      }
    } else if (enc.kind === 'relic-cache') {
      if (!enc.discovered) {
        const d = Math.hypot(enc.x - ship.pos[0], enc.y - ship.pos[1])
        if (d < enc.radius) {
          enc.discovered = true
          runtime.discoveredEncounters.add(enc.id)
          grantSpeedPowerUp(runtime, 4.0, 1.48, 35)
          runtime.shardBursts.push({
            x: enc.x,
            y: enc.y,
            age: 0,
            color: '#f59e0b',
          })
          ship.horrorProximity = Math.max(0, ship.horrorProximity - 0.3)
          updateRealmProgress(runtime, ship.currentRealmId, graph)
        }
      }
    } else if (enc.kind === 'asteroid-cluster' && enc.rocks) {
      for (const rock of enc.rocks) {
        const [rx, ry] = getClusterRockPosition(enc, rock, animationTime)
        const dx = ship.pos[0] - rx
        const dy = ship.pos[1] - ry
        const d = Math.hypot(dx, dy)
        const minSep = rock.radius + 13
        if (d > 1 && d < minSep) {
          const nx = dx / d
          const ny = dy / d
          ship.pos[0] = rx + nx * (minSep + 4)
          ship.pos[1] = ry + ny * (minSep + 4)
          ship.vel[0] = nx * 340
          ship.vel[1] = ny * 340
          runtime.shardBursts.push({
            x: rx + nx * rock.radius,
            y: ry + ny * rock.radius,
            age: 0,
            color: '#fb923c',
          })
          applyShieldDamage(
            runtime,
            ship,
            graph,
            22,
            'ASTEROID IMPACT',
            beaconNodeIndexes,
            onShieldOverload,
          )
        }
      }
    } else if (enc.kind === 'anomaly-well') {
      const dx = enc.x - ship.pos[0]
      const dy = enc.y - ship.pos[1]
      const d = Math.hypot(dx, dy)
      if (d < enc.radius * 1.45 && d > 55) {
        const pull = Math.min(180, 1.4e7 / (d * d + 28000))
        ship.vel[0] += (dx / d) * pull * delta
        ship.vel[1] += (dy / d) * pull * delta
        if (d < enc.radius * 0.85 && enc.cooldown <= 0) {
          const tx = -dy / d
          const ty = dx / d
          const sign = ship.vel[0] * tx + ship.vel[1] * ty >= 0 ? 1 : -1
          ship.vel[0] = Math.max(
            -1360,
            Math.min(1360, ship.vel[0] + tx * sign * 300),
          )
          ship.vel[1] = Math.max(
            -1360,
            Math.min(1360, ship.vel[1] + ty * sign * 300),
          )
          enc.cooldown = 2.4
          grantSpeedPowerUp(runtime, 3.2, 1.45, 8)
        }
      }
    } else if (enc.kind === 'watcher-encounter') {
      const [wx, wy] = getWatcherPosition(enc, animationTime)
      const dx = ship.pos[0] - wx
      const dy = ship.pos[1] - wy
      const d = Math.hypot(dx, dy)
      const isStunned = (enc.stunTimer ?? 0) > 0

      if (d < 1250 && !isStunned) {
        ship.horrorProximity = Math.max(ship.horrorProximity, 0.48)
        if (!enc.discovered && d < enc.radius * 1.3) {
          enc.discovered = true
          runtime.discoveredEncounters.add(enc.id)
          updateRealmProgress(runtime, ship.currentRealmId, graph)
        }

        // Monster telegraphs and fires Void Bolts at the ship!
        if (enc.cooldown <= 0 && d > 170) {
          enc.attackCharge = Math.min(1, (enc.attackCharge ?? 0) + delta * 1.45)
          if (enc.attackCharge >= 1) {
            enc.attackCharge = 0
            enc.cooldown =
              TIMELINE_REALMS[ship.currentRealmId].actNumber >= 3 ? 2.5 : 3.2
            const baseAngle = Math.atan2(dy, dx)
            const boltSpeed = 540
            const spread =
              TIMELINE_REALMS[ship.currentRealmId].actNumber >= 3
                ? [-0.16, 0.16]
                : [0]
            for (const offset of spread) {
              const a = baseAngle + offset
              runtime.enemyBolts.push({
                id: runtime.nextBoltId++,
                x: wx + Math.cos(a) * 65,
                y: wy + Math.sin(a) * 65,
                vx: Math.cos(a) * boltSpeed,
                vy: Math.sin(a) * boltSpeed,
                age: 0,
                maxAge: 2.6,
                color: '#fb7185',
              })
            }
          }
        } else {
          enc.attackCharge = Math.max(0, (enc.attackCharge ?? 0) - delta * 2)
        }

        // Direct contact lunge hit if flying straight into a monster!
        if (d < 110) {
          const nx = d > 1 ? dx / d : 1
          const ny = d > 1 ? dy / d : 0
          ship.vel[0] = nx * 420
          ship.vel[1] = ny * 420
          applyShieldDamage(
            runtime,
            ship,
            graph,
            26,
            ship.currentRealmId === 'primordial-seam' ? 'SOUP SCALD' : `${enc.label} STRIKE`,
            beaconNodeIndexes,
            onShieldOverload,
          )
        }
      } else {
        enc.attackCharge = Math.max(0, (enc.attackCharge ?? 0) - delta * 2.5)
      }
    }
  }

  // Step active Enemy Void Bolts & check Shield impacts!
  for (let i = runtime.enemyBolts.length - 1; i >= 0; i--) {
    const bolt = runtime.enemyBolts[i]
    bolt.x += bolt.vx * delta
    bolt.y += bolt.vy * delta
    bolt.age += delta
    if (bolt.age >= bolt.maxAge) {
      runtime.enemyBolts.splice(i, 1)
      continue
    }
    const bd = Math.hypot(bolt.x - ship.pos[0], bolt.y - ship.pos[1])
    if (bd < 28) {
      runtime.shardBursts.push({
        x: bolt.x,
        y: bolt.y,
        age: 0,
        color: '#fb7185',
      })
      runtime.enemyBolts.splice(i, 1)
      applyShieldDamage(
        runtime,
        ship,
        graph,
        20,
        ship.currentRealmId === 'primordial-seam' ? 'HOT SOUP SPLASH' : 'VOID BOLT HIT',
        beaconNodeIndexes,
        onShieldOverload,
      )
    }
  }

  const realmId = ship.currentRealmId

  if (realmId === 'primordial-seam') {
    runtime.echoWaveX -= delta * 780
    if (runtime.echoWaveX < -15000) runtime.echoWaveX = 15000
    if (
      Math.abs(ship.pos[0] - runtime.echoWaveX) < 95 &&
      Math.abs(ship.pos[1]) < 600 &&
      !autopilotActive
    ) {
      ship.cameraShake = Math.max(ship.cameraShake, 0.14)
    }
  } else if (realmId === 'orbital-graveyard') {
    for (const cone of runtime.lightCones) {
      cone.angle = (cone.angle + cone.spinSpeed * delta) % (Math.PI * 2)
      if (autopilotActive) continue
      const dx = ship.pos[0] - cone.x
      const dy = ship.pos[1] - cone.y
      const dist = Math.hypot(dx, dy)
      if (dist > 60 && dist < cone.length) {
        let diff = Math.atan2(dy, dx) - cone.angle
        while (diff > Math.PI) diff -= Math.PI * 2
        while (diff < -Math.PI) diff += Math.PI * 2
        if (Math.abs(diff) < cone.halfSpread) {
          ship.horrorProximity = Math.max(ship.horrorProximity, 0.28)
          ship.vel[0] += (dx / dist) * 70 * delta
          ship.vel[1] += (dy / dist) * 70 * delta
        }
      }
    }
    if (!autopilotActive) {
      for (const well of runtime.gravityWells) {
        const dx = well.x - ship.pos[0]
        const dy = well.y - ship.pos[1]
        const dist = Math.hypot(dx, dy)
        if (dist < well.wellRadius && dist > well.coreRadius * 0.9) {
          const pull = Math.min(150, (well.mass * 0.35) / (dist * dist + 45000))
          ship.vel[0] += (dx / dist) * pull * delta
          ship.vel[1] += (dy / dist) * pull * delta
          if (dist < well.coreRadius * 2.4 && isThrusting) {
            ship.vel[0] *= 1 + 0.18 * delta
            ship.vel[1] *= 1 + 0.18 * delta
          }
        }
      }
    }
  } else if (realmId === 'alpha-omega-rift') {
    runtime.inTachyonShelter = runtime.shelters.some(
      s => Math.hypot(ship.pos[0] - s.x, ship.pos[1] - s.y) < s.radius,
    )
    if (runtime.inTachyonShelter && runtime.shield < runtime.maxShield) {
      runtime.shield = Math.min(runtime.maxShield, runtime.shield + delta * 32)
    }
    if (!runtime.supernovaActive) {
      runtime.mirandaTimer -= delta
      if (runtime.mirandaTimer <= 0) {
        runtime.supernovaActive = true
        runtime.supernovaWaveRadius = 40
      }
    } else {
      runtime.supernovaWaveRadius += delta * 6800
      const distFromCore = Math.hypot(ship.pos[0], ship.pos[1])
      if (
        !runtime.inTachyonShelter &&
        Math.abs(distFromCore - runtime.supernovaWaveRadius) < 320
      ) {
        ship.cameraShake = Math.max(ship.cameraShake, 0.28)
        ship.retrocausalJumpFlash = Math.max(ship.retrocausalJumpFlash, 0.3)
      }
      if (runtime.supernovaWaveRadius > 24000) {
        runtime.supernovaActive = false
        runtime.mirandaTimer = MIRANDA_CYCLE_SECONDS
        runtime.mirandaLoopCount += 1
      }
    }
  } else if (realmId === 'neon-abyss') {
    for (const haz of runtime.sauceHazards) {
      const d = Math.hypot(ship.pos[0] - haz.x, ship.pos[1] - haz.y)
      if (d < haz.radius && !autopilotActive) {
        if (haz.isPurifier) {
          ship.horrorProximity = Math.max(0, ship.horrorProximity - delta * 2.2)
          runtime.shield = Math.min(runtime.maxShield, runtime.shield + delta * 35)
        } else {
          ship.horrorProximity = Math.max(0, Math.max(ship.horrorProximity, 0.42))
          grantSpeedPowerUp(runtime, 2.2, 1.45, 0)
          ship.vel[0] = Math.max(
            -1280,
            Math.min(1280, ship.vel[0] * (1 + 0.55 * delta)),
          )
          ship.vel[1] = Math.max(
            -1280,
            Math.min(1280, ship.vel[1] * (1 + 0.55 * delta)),
          )
        }
      }
    }
  } else if (realmId === 'terminal-void') {
    runtime.sonarVisibility = Math.max(
      0.56,
      runtime.sonarVisibility - delta * 0.14,
    )
  }
}
