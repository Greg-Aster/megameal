import type { TimelineCarouselScreen } from './timelinePortalCarouselModel'
import type { ShipControlInput, TimelineShipState } from './timelineShipFlight'
import {
  TIMELINE_BRANCH_COLORS,
  TIMELINE_REALMS,
  TIMELINE_REALM_ORDER,
  type TimelineBodyType,
  type TimelineRealmId,
  type TimelineSpacetimeGraph,
  type TimelineSpacetimeNode,
} from './timelineSpacetimeGraph'
import {
  type TimelineAnimatedSpriteId,
  type TimelineChrBank,
  resolveNodeAnimatedSpriteId,
} from './timelineStarChr'

export type TimelineGameplayPerspective =
  | 'space-corridor'
  | 'planet-horizon'
  | 'metroid-shaft'
  | 'cockpit-racer'
  | 'unsquadron-sky'

export type TimelineMissionSubMode = Exclude<
  TimelineGameplayPerspective,
  'space-corridor'
>

export type TimelineCutsceneKind = 'orbital-descent' | 'warp-engage' | 'ascent-orbit'

export type SquadronVulcanShot = {
  x: number
  y: number
  vx: number
  vy: number
  age: number
}

export type PlanetStageObstacle = {
  id: string
  x: number
  y: number
  z: number
  radius: number
  kind:
    | 'planetoid'
    | 'leviathan'
    | 'tentacle'
    | 'ledge'
    | 'citadel-ruin'
    | 'shard'
    | 'interceptor'
    | 'sky-carrier'
  spriteId: TimelineAnimatedSpriteId
  phase: number
  driftSpeed: number
  collected?: boolean
  stunTimer?: number
  hp?: number
  maxHp?: number
  destroyed?: boolean
}

export type PlanetDescentMission = {
  nodeIndex: number
  nodeId: string
  title: string
  bodyType: TimelineBodyType
  mode: TimelineMissionSubMode
  accentColor: string
  skyTopColor: string
  skyHorizonColor: string
  groundColor: string
  planetSpriteId: TimelineAnimatedSpriteId
  /** Player ship coordinates (or local offset in auto-scrolling UN Squadron sky climb) */
  px: number
  py: number
  pz: number
  vx: number
  vy: number
  vz: number
  facingRight: boolean
  /** Auto-scrolling camera coordinates & climb pitch for UN Squadron multi-layer cloudclimb! */
  camX?: number
  camY?: number
  climbAngle?: number
  vulcanCooldown?: number
  shots?: SquadronVulcanShot[]
  /** Mission target core / archive chamber coordinates */
  goalX: number
  goalY: number
  goalZ: number
  stageLength: number
  shaftDepth: number
  shaftHalfWidth: number
  progress: number
  beaconReached: boolean
  sauceCollected: number
  obstacles: PlanetStageObstacle[]
}

export type TimelineStoryDecision = 'preserve' | 'erase'

export type TimelineMultiverseState = {
  perspective: TimelineGameplayPerspective
  cutscene: {
    active: boolean
    kind: TimelineCutsceneKind
    elapsed: number
    duration: number
    title: string
    subtitle: string
    accentColor: string
    targetMode: TimelineGameplayPerspective
    targetNodeIndex: number
  } | null
  mission: PlanetDescentMission | null
  /** 4X Conquest, Level-Clear & Story-Decision state */
  quantumSauce: number
  outpostNodeIndexes: Set<number>
  clearedLevelSlugs: Set<string>
  storyDecisions: Record<string, TimelineStoryDecision>
  conqueredCount: number
  voidCorruptionPct: number
  statusToast: string
  statusToastTimer: number
}

const OUTPOST_STORAGE_KEY = 'megameal:timeline:4x-outposts:v1'
const SAUCE_STORAGE_KEY = 'megameal:timeline:4x-sauce:v1'
const CLEARED_LEVELS_STORAGE_KEY = 'megameal:timeline:cleared-levels:v1'
const STORY_DECISIONS_STORAGE_KEY = 'megameal:timeline:story-decisions:v1'

function clampVal(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v))
}

function hashSeed(str: string): number {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

export function createMultiverseState(): TimelineMultiverseState {
  let savedOutposts: number[] = []
  let savedSauce = 15
  let savedClearedLevels: string[] = []
  let savedDecisions: Record<string, TimelineStoryDecision> = {}
  if (typeof window !== 'undefined') {
    try {
      const rawO = window.localStorage.getItem(OUTPOST_STORAGE_KEY)
      if (rawO) {
        const parsed = JSON.parse(rawO)
        if (Array.isArray(parsed)) {
          savedOutposts = parsed.filter((n): n is number => typeof n === 'number')
        }
      }
      const rawS = window.localStorage.getItem(SAUCE_STORAGE_KEY)
      if (rawS && Number.isFinite(Number(rawS))) {
        savedSauce = Math.max(0, Math.round(Number(rawS)))
      }
      const rawC = window.localStorage.getItem(CLEARED_LEVELS_STORAGE_KEY)
      if (rawC) {
        const parsed = JSON.parse(rawC)
        if (Array.isArray(parsed)) {
          savedClearedLevels = parsed
            .filter((s): s is string => typeof s === 'string')
            .map(s => s.toLowerCase())
        }
      }
      const rawD = window.localStorage.getItem(STORY_DECISIONS_STORAGE_KEY)
      if (rawD) {
        const parsed = JSON.parse(rawD)
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          for (const [k, v] of Object.entries(parsed)) {
            if (v === 'preserve' || v === 'erase') {
              savedDecisions[k.toLowerCase()] = v
            }
          }
        }
      }
    } catch {}
  }
  return {
    perspective: 'space-corridor',
    cutscene: null,
    mission: null,
    quantumSauce: savedSauce,
    outpostNodeIndexes: new Set(savedOutposts),
    clearedLevelSlugs: new Set(savedClearedLevels),
    storyDecisions: savedDecisions,
    conqueredCount: 0,
    voidCorruptionPct: 68,
    statusToast: '',
    statusToastTimer: 0,
  }
}

export function persistMultiverse4xState(state: TimelineMultiverseState) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(
      OUTPOST_STORAGE_KEY,
      JSON.stringify([...state.outpostNodeIndexes]),
    )
    window.localStorage.setItem(SAUCE_STORAGE_KEY, String(state.quantumSauce))
    window.localStorage.setItem(
      CLEARED_LEVELS_STORAGE_KEY,
      JSON.stringify([...state.clearedLevelSlugs]),
    )
    window.localStorage.setItem(
      STORY_DECISIONS_STORAGE_KEY,
      JSON.stringify(state.storyDecisions),
    )
  } catch {}
}

export function resetMultiverse4xState(state: TimelineMultiverseState) {
  state.quantumSauce = 15
  state.outpostNodeIndexes.clear()
  state.clearedLevelSlugs.clear()
  state.storyDecisions = {}
  state.statusToast = ''
  state.statusToastTimer = 0
  persistMultiverse4xState(state)
}

export function markStoryLevelCleared(
  state: TimelineMultiverseState,
  slug: string | null | undefined,
): boolean {
  if (!slug) return false
  const key = slug.toLowerCase()
  const newlyCleared = !state.clearedLevelSlugs.has(key)
  state.clearedLevelSlugs.add(key)
  persistMultiverse4xState(state)
  return newlyCleared
}

export function isStoryLevelCleared(
  state: TimelineMultiverseState,
  slug: string | null | undefined,
): boolean {
  if (!slug) return false
  return state.clearedLevelSlugs.has(slug.toLowerCase())
}

export function recordStoryEncounterDecision(
  state: TimelineMultiverseState,
  slug: string,
  decision: TimelineStoryDecision,
) {
  state.storyDecisions[slug.toLowerCase()] = decision
  persistMultiverse4xState(state)
}

export function getStoryEncounterDecision(
  state: TimelineMultiverseState,
  slug: string | null | undefined,
): TimelineStoryDecision | null {
  if (!slug) return null
  return state.storyDecisions[slug.toLowerCase()] ?? null
}

export function grantQuantumSauce(state: TimelineMultiverseState, amount: number) {
  state.quantumSauce = Math.min(999, Math.max(0, state.quantumSauce + amount))
  persistMultiverse4xState(state)
}

export type CosmicMenuCourseArtifact = {
  realmId: TimelineRealmId
  actCode: string
  courseNumber: number
  title: string
  lore: string
  triggerSlugs: readonly string[]
}

export const COSMIC_MENU_COURSES: readonly CosmicMenuCourseArtifact[] = [
  {
    realmId: 'primordial-seam',
    actCode: 'ACT I',
    courseNumber: 1,
    title: 'Pre-Contamination Sourdough Starter',
    lore: 'Unadulterated Earth wild-yeast culture sealed before corporate flavor patents.',
    triggerSlugs: ['timeline', 'timelines/the-forgotten-masses'],
  },
  {
    realmId: 'orbital-graveyard',
    actCode: 'ACT II',
    courseNumber: 2,
    title: "'Taste's Original Umami Seed",
    lore: 'First digital palate matrix synthesized by the culinary singularity in 2089 OTR.',
    triggerSlugs: ['timelines/digital-awakening', 'timelines/the-first-singularities'],
  },
  {
    realmId: 'alpha-omega-rift',
    actCode: 'ACT III',
    courseNumber: 3,
    title: 'Loop #1342 Pre-Collapse Celery Salt',
    lore: 'Recovered from Santiago Chen’s Bibimbap Saloon rail eight minutes before supernova.',
    triggerSlugs: [
      'timelines/the-miranda-incident',
      'timelines/miranda-bloody-mary',
      'perfect-miranda-bloody-mary',
      'timelines/spork-uprising',
    ],
  },
  {
    realmId: 'neon-abyss',
    actCode: 'ACT IV',
    courseNumber: 4,
    title: 'Uncontaminated Secret Recipe Patty',
    lore: 'Liberated by Aurora & the Clean Plate Society prior to Batch #42 neural splicing.',
    triggerSlugs: [
      'timelines/corporate-empire',
      'zelephant-truffle-roast',
      'meat-cake',
      'cookbook-index',
    ],
  },
  {
    realmId: 'terminal-void',
    actCode: 'ACT V',
    courseNumber: 5,
    title: 'The Quantum Whisper Crumb',
    lore: 'Garfunkel’s primordial Big-Bang flavor echo carried into the Rebirth Singularity.',
    triggerSlugs: ['timelines/scattering-and-silence', 'timelines/end-of-time'],
  },
]

export function getUnlockedCosmicMenuCourses(
  unlockedRealms: Iterable<TimelineRealmId>,
  visitedSlugs: Iterable<string>,
): CosmicMenuCourseArtifact[] {
  const realmSet = new Set(unlockedRealms)
  const slugSet = new Set(Array.from(visitedSlugs, s => s.toLowerCase()))
  return COSMIC_MENU_COURSES.filter((course, idx) => {
    const nextRealm = TIMELINE_REALM_ORDER[idx + 1]
    if (nextRealm && realmSet.has(nextRealm)) return true
    return course.triggerSlugs.some(slug => slugSet.has(slug))
  })
}

export function deploy4xRelayOutpost(
  state: TimelineMultiverseState,
  nodeIndex: number,
  graph: TimelineSpacetimeGraph,
  visitedSlugs: ReadonlySet<string>,
): { ok: boolean; message: string } {
  const fail = (message: string) => {
    state.statusToast = message
    state.statusToastTimer = 2.8
    return { ok: false, message }
  }
  const node = graph.nodes[nodeIndex]
  if (!node || node.isRedacted) {
    return fail('CANNOT ANCHOR KITCHEN BEACON ON PRUNED VOID ANOMALY')
  }
  if (state.outpostNodeIndexes.has(nodeIndex)) {
    return fail(`KITCHEN BEACON ALREADY LIT AT ${node.title.toUpperCase()}`)
  }
  const hasPlayableCheckpoint = Boolean(getStoryPlayableCheckpoint(node))
  if (hasPlayableCheckpoint && !isStoryLevelCleared(state, node.id)) {
    return fail('CLEAR PLAYABLE LEVEL [E] BEFORE LIGHTING KITCHEN BEACON')
  }
  if (!visitedSlugs.has(node.id)) {
    return fail('DECODE WORLD TRANSMISSION [E] BEFORE LIGHTING KITCHEN BEACON')
  }
  const cost = 10
  if (state.quantumSauce < cost) {
    return fail(
      `NEED ${cost} QUANTUM SAUCE (${state.quantumSauce}/${cost}) — HARVEST SHARDS IN LEVEL RUNS`,
    )
  }
  state.quantumSauce -= cost
  state.outpostNodeIndexes.add(nodeIndex)
  persistMultiverse4xState(state)
  state.statusToast = `★ CLEAN-PLATE KITCHEN BEACON LIT ON ${node.title.toUpperCase()} · VOID HUNGER PUSHED BACK!`
  state.statusToastTimer = 3.4
  return { ok: true, message: state.statusToast }
}

/**
 * Picks the signature genre/perspective stage for a world so visiting planets, caverns,
 * and singularities shatters flat 2D repetition with extreme gameplay variety!
 */
/**
 * Narrative-curated Playable Level Checkpoints interwoven in series through the story!
 * Most timeline destinations are Posts, Videos, Recipes, or Store archives that open directly.
 * Only specific story-climax events launch a bespoke playable level before/alongside their archive!
 */
export type StoryPlayableCheckpointSpec = {
  mode: TimelineMissionSubMode
  badge: string
  operationTitle: string
  /** Optional bespoke narrative encounter / puzzle hook id (e.g. 'coffee-ring-memory-audit') */
  encounterId?: string
}

const STORY_PLAYABLE_CHECKPOINTS: Record<string, StoryPlayableCheckpointSpec> = {
  'timelines/the-forgotten-masses': {
    mode: 'planet-horizon',
    badge: 'PLAYABLE LEVEL · ATMOSPHERIC HORIZON SKIM',
    operationTitle: 'ORBITAL SKIM OVER FORGOTTEN EARTH',
  },
  'timelines/digital-awakening': {
    mode: 'metroid-shaft',
    badge: 'PLAYABLE LEVEL · SUBTERRANEAN CAVERN SHAFT',
    operationTitle: 'DESCENT INTO THE WAKING SERVER CORE',
  },
  'timelines/the-first-singularities': {
    mode: 'cockpit-racer',
    badge: 'PLAYABLE LEVEL · 1ST-PERSON COCKPIT BREACH',
    operationTitle: 'FIRST EVENT-HORIZON TRENCH RUN',
  },
  'timelines/spork-uprising': {
    mode: 'unsquadron-sky',
    badge: 'PLAYABLE LEVEL · STRATOSPHERE SKY ASSAULT',
    operationTitle: 'SPORK UPRISING THUNDERHEAD CLIMB',
  },
  'timelines/snuggaliod-emergence': {
    mode: 'metroid-shaft',
    badge: 'PLAYABLE LEVEL · QUARNIVOR HIVE SHAFT',
    operationTitle: 'PLUNGE INTO THE SNUGGLOID ABYSS',
  },
  'timelines/singularity-battle': {
    mode: 'cockpit-racer',
    badge: 'PLAYABLE LEVEL · 1ST-PERSON SINGULARITY RUN',
    operationTitle: 'TRANSTEMPORAL HORIZON GAUNTLET',
  },
  'timelines/corporate-empire': {
    mode: 'unsquadron-sky',
    badge: 'PLAYABLE LEVEL · ORION SKY-CARRIER INTERCEPT',
    operationTitle: 'CORPORATE SKY-FLEET STRATOSPHERE CLIMB',
  },
  'timelines/end-of-time': {
    mode: 'cockpit-racer',
    badge: 'PLAYABLE LEVEL · FINAL REBIRTH HORIZON',
    operationTitle: 'OMEGA SINGULARITY COCKPIT PLUNGE',
  },
}

export function getStoryPlayableCheckpoint(
  nodeOrSlug: TimelineSpacetimeNode | string | null | undefined,
): StoryPlayableCheckpointSpec | null {
  if (!nodeOrSlug) return null
  const raw = typeof nodeOrSlug === 'string' ? nodeOrSlug : nodeOrSlug.id
  const key = raw.toLowerCase()
  return STORY_PLAYABLE_CHECKPOINTS[key] ?? null
}

export function selectWorldMissionMode(
  node: TimelineSpacetimeNode,
): TimelineMissionSubMode {
  return getStoryPlayableCheckpoint(node)?.mode ?? 'planet-horizon'
}

function getSquadronCameraClimbRate(camX: number): number {
  // Phase 1 (0..1300): Low-altitude supersonic cloud-deck skim
  if (camX < 1300) return 0
  // Phase 2 (1300..3100): Iconic U.N. Squadron diagonal thunderhead cloud-climb! (+0.78 vertical per X)
  if (camX < 3100) {
    const ramp = Math.min(1, (camX - 1300) / 350)
    return 0.78 * ramp
  }
  // Phase 3 (3100..4400): Steep stratospheric breakthrough climb (+1.05 vertical per X) into upper sky-carrier deck!
  if (camX < 4400) return 1.05
  // Phase 4 (4400+): Level off in high golden stratosphere to duel the colossal Sky-Carrier!
  return Math.max(0, 1.05 * (1 - (camX - 4400) / 360))
}

function integrateSquadronClimbY(targetX: number): number {
  let y = 0
  const step = 40
  for (let x = 0; x < targetX; x += step) {
    y += getSquadronCameraClimbRate(x) * Math.min(step, targetX - x)
  }
  return y
}

export function buildPlanetDescentMission(
  node: TimelineSpacetimeNode,
  forcedMode?: TimelineMissionSubMode,
): PlanetDescentMission {
  const mode = forcedMode ?? selectWorldMissionMode(node)
  const accentColor = TIMELINE_BRANCH_COLORS[node.branchId] ?? '#67e8f9'
  const planetSpriteId = resolveNodeAnimatedSpriteId(node)
  let seed = hashSeed(`${node.id}:${mode}`)
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }

  // Palette per planet sprite / branch
  let skyTopColor = '#040714'
  let skyHorizonColor = '#1e3a5f'
  let groundColor = '#0f172a'
  if (
    planetSpriteId === 'planet-storm' ||
    planetSpriteId === 'planet-volcanic' ||
    node.branchId === 'quarnivor'
  ) {
    skyTopColor = '#14040a'
    skyHorizonColor = '#7f1d1d'
    groundColor = '#3b0712'
  } else if (
    planetSpriteId === 'planet-ringed' ||
    planetSpriteId === 'planet-canyon' ||
    node.branchId === 'corporate'
  ) {
    skyTopColor = '#120d04'
    skyHorizonColor = '#78350f'
    groundColor = '#361a06'
  } else if (
    node.branchId === 'singularity' ||
    mode === 'cockpit-racer'
  ) {
    skyTopColor = '#090316'
    skyHorizonColor = '#581c87'
    groundColor = '#1e0836'
  } else if (planetSpriteId === 'planet-ice') {
    skyTopColor = '#03111f'
    skyHorizonColor = '#0e7490'
    groundColor = '#083344'
  }

  const obstacles: PlanetStageObstacle[] = []
  const asteroidPool: readonly TimelineAnimatedSpriteId[] = [
    'asteroid-crater',
    'asteroid-magma',
    'asteroid-sponge',
    'asteroid-crystal',
    'asteroid-comet',
  ]
  const horrorPool: readonly TimelineAnimatedSpriteId[] = [
    'horror-worm',
    'horror-manta',
    'horror-eye-ring',
    'horror-jellyfish',
    'horror-dreadnought',
    'landmark-void-manta',
  ]

  if (mode === 'unsquadron-sky') {
    // U.N. Squadron (Area 88 SNES) Homage: Multi-speed parallax cloud ocean that pitches UP into a dramatic diagonal/vertical stratospheric climb & Sky-Carrier boss intercept!
    const stageLength = 5100
    const interceptorSprites: readonly TimelineAnimatedSpriteId[] = [
      'derelict-fighter',
      'derelict-crescent',
      'horror-manta',
      'derelict-cruiser',
    ]
    for (let i = 0; i < 22; i++) {
      const wx = 520 + i * 195
      const climbCenterY = integrateSquadronClimbY(wx)
      const waveOffset = Math.sin(i * 1.15) * 145 + (rand() - 0.5) * 70
      obstacles.push({
        id: `sq-wing-${i}`,
        x: wx,
        y: climbCenterY + waveOffset,
        z: 0,
        radius: i % 5 === 4 ? 62 : 34,
        kind: 'interceptor',
        spriteId:
          i % 5 === 4
            ? 'horror-dreadnought'
            : interceptorSprites[i % interceptorSprites.length],
        phase: rand() * Math.PI * 2,
        driftSpeed: 85 + rand() * 55,
        hp: i % 5 === 4 ? 4 : 2,
        maxHp: i % 5 === 4 ? 4 : 2,
      })
      if (i % 2 === 0) {
        obstacles.push({
          id: `sq-sauce-${i}`,
          x: wx + 80,
          y: climbCenterY - waveOffset * 0.65,
          z: 0,
          radius: 26,
          kind: 'shard',
          spriteId: 'asteroid-crystal',
          phase: i * 0.6,
          driftSpeed: 0,
        })
      }
    }
    // Colossal Stratosphere Sky-Fortress Boss (Burger-Train / Dreadnought Carrier) cruising above the top cloud deck!
    const bossX = stageLength - 180
    const bossY = integrateSquadronClimbY(bossX) + 25
    obstacles.push({
      id: 'sq-sky-carrier-boss',
      x: bossX,
      y: bossY,
      z: 0,
      radius: 175,
      kind: 'sky-carrier',
      spriteId:
        node.branchId === 'corporate'
          ? 'landmark-burger-train'
          : 'horror-dreadnought',
      phase: 0,
      driftSpeed: 40,
      hp: 14,
      maxHp: 14,
    })

    return {
      nodeIndex: node.index,
      nodeId: node.id,
      title: node.title,
      bodyType: node.bodyType,
      mode,
      accentColor,
      skyTopColor: '#07132c',
      skyHorizonColor:
        node.branchId === 'corporate'
          ? '#d97706'
          : node.branchId === 'quarnivor'
            ? '#be123c'
            : '#0284c7',
      groundColor: '#1e293b',
      planetSpriteId,
      px: -120,
      py: 0,
      pz: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      facingRight: true,
      camX: 0,
      camY: 0,
      climbAngle: 0,
      vulcanCooldown: 0,
      shots: [],
      goalX: stageLength,
      goalY: bossY,
      goalZ: 0,
      stageLength,
      shaftDepth: 0,
      shaftHalfWidth: 360,
      progress: 0,
      beaconReached: false,
      sauceCollected: 0,
      obstacles,
    }
  }

  if (mode === 'metroid-shaft') {
    // Metroid/Zebes-style vertical subterranean planetoid shaft! Plunge 3,600m down through alternating cavern ledges & colossal burrowers!
    const shaftDepth = 3600
    const shaftHalfWidth = 380
    for (let i = 0; i < 16; i++) {
      const depthY = -60 - i * 215
      const side = i % 2 === 0 ? -1 : 1
      // Alternating rocky Brioche/Obsidian cavern shelf extending from left or right wall
      obstacles.push({
        id: `ledge-${i}`,
        x: side * (shaftHalfWidth * 0.46),
        y: depthY,
        z: 0,
        radius: 135 + rand() * 38,
        kind: 'ledge',
        spriteId: asteroidPool[i % asteroidPool.length],
        phase: rand() * Math.PI * 2,
        driftSpeed: 0,
      })
      // Quantum Sauce collectible on opposite gap
      obstacles.push({
        id: `shaft-shard-${i}`,
        x: -side * (115 + rand() * 110),
        y: depthY - 55,
        z: 0,
        radius: 26,
        kind: 'shard',
        spriteId: 'asteroid-crystal',
        phase: i * 0.8,
        driftSpeed: 0,
      })
      if (i % 2 === 0) {
        // Patrol cosmic cavern horror / giant planetoid core creature!
        obstacles.push({
          id: `shaft-horror-${i}`,
          x: (rand() - 0.5) * 220,
          y: depthY - 95,
          z: 0,
          radius: i % 4 === 0 ? 118 : 76,
          kind: 'leviathan',
          spriteId: horrorPool[(i + node.index) % horrorPool.length],
          phase: rand() * Math.PI * 2,
          driftSpeed: 95 + rand() * 75,
        })
      }
    }
    return {
      nodeIndex: node.index,
      nodeId: node.id,
      title: node.title,
      bodyType: node.bodyType,
      mode,
      accentColor,
      skyTopColor,
      skyHorizonColor,
      groundColor,
      planetSpriteId,
      px: 0,
      py: 120,
      pz: 0,
      vx: 0,
      vy: -90,
      vz: 0,
      facingRight: true,
      goalX: 0,
      goalY: -shaftDepth,
      goalZ: 0,
      stageLength: shaftDepth,
      shaftDepth,
      shaftHalfWidth,
      progress: 0,
      beaconReached: false,
      sauceCollected: 0,
      obstacles,
    }
  }

  if (mode === 'cockpit-racer') {
    // 1st-Person Cockpit Singularity / Maelstrom Trench Racer! Weave through ginormous incoming rogue planetoids & leviathan jaws!
    const runDepth = 5400
    for (let i = 0; i < 26; i++) {
      const z = 420 + i * 195
      const isGinormousPlanetoid = i % 4 === 0
      const isLeviathan = i % 5 === 2
      obstacles.push({
        id: `racer-obs-${i}`,
        x: (rand() - 0.5) * (isGinormousPlanetoid ? 860 : 640),
        y: (rand() - 0.5) * (isGinormousPlanetoid ? 520 : 390),
        z,
        radius: isGinormousPlanetoid
          ? 210 + rand() * 130
          : isLeviathan
            ? 145 + rand() * 75
            : 58 + rand() * 64,
        kind: isLeviathan ? 'leviathan' : 'planetoid',
        spriteId: isLeviathan
          ? horrorPool[(i + node.index) % horrorPool.length]
          : isGinormousPlanetoid
            ? 'planet-volcanic'
            : asteroidPool[i % asteroidPool.length],
        phase: rand() * Math.PI * 2,
        driftSpeed: isLeviathan ? 120 : 35,
      })
      if (i % 2 === 0) {
        obstacles.push({
          id: `racer-shard-${i}`,
          x: (rand() - 0.5) * 340,
          y: (rand() - 0.5) * 240,
          z: z + 95,
          radius: 42,
          kind: 'shard',
          spriteId: 'asteroid-crystal',
          phase: i * 0.7,
          driftSpeed: 0,
        })
      }
    }
    return {
      nodeIndex: node.index,
      nodeId: node.id,
      title: node.title,
      bodyType: node.bodyType,
      mode,
      accentColor,
      skyTopColor,
      skyHorizonColor,
      groundColor,
      planetSpriteId,
      px: 0,
      py: 0,
      pz: 0,
      vx: 0,
      vy: 0,
      vz: 680,
      facingRight: true,
      goalX: 0,
      goalY: 0,
      goalZ: runDepth,
      stageLength: runDepth,
      shaftDepth: 0,
      shaftHalfWidth: 520,
      progress: 0,
      beaconReached: false,
      sauceCollected: 0,
      obstacles,
    }
  }

  // 'planet-horizon': Atmospheric Low-Orbit Skim! Curved planet fills the entire lower horizon while ginormous moonlet planetoids & colossal horizon tentacles tower over your 24px ship!
  const stageLength = 4200
  for (let i = 0; i < 16; i++) {
    const wx = 380 + i * 240
    const roll = i % 4
    if (roll === 0) {
      // Ginormous rogue moonlet / planetoid hanging in low planetary orbit!
      obstacles.push({
        id: `orb-planetoid-${i}`,
        x: wx,
        y: 80 + rand() * 210,
        z: 0,
        radius: 140 + rand() * 110,
        kind: 'planetoid',
        spriteId: i % 8 === 0 ? 'planet-canyon' : asteroidPool[i % asteroidPool.length],
        phase: rand() * Math.PI * 2,
        driftSpeed: 18,
      })
    } else if (roll === 2) {
      // Colossal cosmic-horror tentacle / leviathan breaching up out of the planet's cloud deck below!
      obstacles.push({
        id: `orb-tentacle-${i}`,
        x: wx,
        y: -155 + rand() * 55,
        z: 0,
        radius: 155 + rand() * 85,
        kind: 'tentacle',
        spriteId: i % 2 === 0 ? 'landmark-ouroboros' : horrorPool[i % horrorPool.length],
        phase: rand() * Math.PI * 2,
        driftSpeed: 55,
      })
    } else {
      // Drifting asteroid & ruined diner-citadel debris
      obstacles.push({
        id: `orb-rock-${i}`,
        x: wx,
        y: (rand() - 0.35) * 320,
        z: 0,
        radius: roll === 1 ? 22 + rand() * 26 : 65 + rand() * 45,
        kind: roll === 3 ? 'citadel-ruin' : 'planetoid',
        spriteId:
          roll === 3
            ? 'derelict-gantry'
            : asteroidPool[(i + 2) % asteroidPool.length],
        phase: rand() * Math.PI * 2,
        driftSpeed: 28,
      })
    }
    obstacles.push({
      id: `orb-shard-${i}`,
      x: wx + 95,
      y: (rand() - 0.3) * 240,
      z: 0,
      radius: 26,
      kind: 'shard',
      spriteId: 'asteroid-crystal',
      phase: i * 0.9,
      driftSpeed: 0,
    })
  }

  return {
    nodeIndex: node.index,
    nodeId: node.id,
    title: node.title,
    bodyType: node.bodyType,
    mode,
    accentColor,
    skyTopColor,
    skyHorizonColor,
    groundColor,
    planetSpriteId,
    px: 0,
    py: 40,
    pz: 0,
    vx: 220,
    vy: 0,
    vz: 0,
    facingRight: true,
    goalX: stageLength,
    goalY: 15,
    goalZ: 0,
    stageLength,
    shaftDepth: 0,
    shaftHalfWidth: 360,
    progress: 0,
    beaconReached: false,
    sauceCollected: 0,
    obstacles,
  }
}

export function launchNodePerspectiveDescent(
  state: TimelineMultiverseState,
  node: TimelineSpacetimeNode,
  forcedMode?: TimelineMissionSubMode,
) {
  const checkpoint = getStoryPlayableCheckpoint(node)
  const mission = buildPlanetDescentMission(node, forcedMode ?? checkpoint?.mode)
  const modeLabel =
    checkpoint?.operationTitle ??
    (mission.mode === 'unsquadron-sky'
      ? 'STRATOSPHERE CLIMB · MULTI-LAYER SKY ASSAULT'
      : mission.mode === 'metroid-shaft'
        ? 'SUBTERRANEAN CAVERN SHAFT · VERTICAL DESCENT'
        : mission.mode === 'cockpit-racer'
          ? '1ST-PERSON COCKPIT TRENCH · SINGULARITY RUN'
          : 'ATMOSPHERIC ORBITAL SKIM · PLANET HORIZON')
  state.mission = mission
  state.cutscene = {
    active: true,
    kind: mission.mode === 'cockpit-racer' ? 'warp-engage' : 'orbital-descent',
    elapsed: 0,
    duration: 1.55,
    title: `ENTERING ${node.title.toUpperCase()}`,
    subtitle: modeLabel,
    accentColor: mission.accentColor,
    targetMode: mission.mode,
    targetNodeIndex: node.index,
  }
}

export function returnToSpaceOverworld(state: TimelineMultiverseState) {
  if (state.perspective === 'space-corridor' && !state.cutscene) return
  state.cutscene = {
    active: true,
    kind: 'ascent-orbit',
    elapsed: 0,
    duration: 0.95,
    title: 'RETURNING TO DEEP SPACE',
    subtitle: 'ORBITAL VELOCITY ACHIEVED · CONTINUING CHRONOLOGY',
    accentColor: '#67e8f9',
    targetMode: 'space-corridor',
    targetNodeIndex: state.mission?.nodeIndex ?? 0,
  }
}

export function triggerMissionPulseWave(state: TimelineMultiverseState) {
  const m = state.mission
  if (!m) return
  for (const obs of m.obstacles) {
    if (obs.kind === 'shard' && !obs.collected) {
      const d =
        m.mode === 'cockpit-racer'
          ? Math.hypot(obs.x - m.px, obs.y - m.py, obs.z - m.pz)
          : Math.hypot(obs.x - m.px, obs.y - m.py)
      if (d < 340) {
        obs.collected = true
        m.sauceCollected += 2
        grantQuantumSauce(state, 2)
      }
    } else if (obs.kind === 'leviathan' || obs.kind === 'tentacle') {
      const d =
        m.mode === 'cockpit-racer'
          ? Math.hypot(obs.x - m.px, obs.y - m.py, obs.z - m.pz)
          : Math.hypot(obs.x - m.px, obs.y - m.py)
      if (d < 460) {
        obs.stunTimer = 3.0
      }
    }
  }
  state.statusToast = 'PULSE SHOCKWAVE · CAVERN HORRORS STUNNED!'
  state.statusToastTimer = 1.6
}

function finishActiveDescentCutscene(state: TimelineMultiverseState) {
  if (
    state.cutscene?.active &&
    state.cutscene.targetMode !== 'space-corridor' &&
    state.cutscene.elapsed >= 0.3
  ) {
    state.perspective = state.cutscene.targetMode
    state.cutscene = null
  }
}

export function applyMultiverseDragSteer(
  state: TimelineMultiverseState,
  deltaX: number,
  deltaY: number,
  viewportWidth: number,
  viewportHeight: number,
): boolean {
  finishActiveDescentCutscene(state)
  const m = state.mission
  if (!m || state.perspective === 'space-corridor') return false

  const normX = deltaX / Math.max(260, viewportWidth)
  const normY = -deltaY / Math.max(240, viewportHeight)

  if (m.mode === 'unsquadron-sky') {
    m.px = clampVal(m.px + normX * 520, -225, 200)
    m.py = clampVal(m.py + normY * 420, -165, 165)
    m.vx = clampVal(m.vx + normX * 1400, -480, 480)
    m.vy = clampVal(m.vy + normY * 1300, -460, 460)
    m.shots ??= []
    if ((m.vulcanCooldown ?? 0) <= 0.04) {
      m.vulcanCooldown = 0.11
      const shipWorldX = (m.camX ?? 0) + m.px
      const shipWorldY = (m.camY ?? 0) + m.py
      const ang = (m.climbAngle ?? 0) * 0.65
      m.shots.push({
        x: shipWorldX + 22,
        y: shipWorldY,
        vx: Math.cos(ang) * 1120,
        vy: Math.sin(ang) * 1120,
        age: 0,
      })
    }
    return true
  }

  if (m.mode === 'cockpit-racer') {
    m.px = clampVal(m.px + normX * 920, -460, 460)
    m.py = clampVal(m.py + normY * 680, -300, 300)
    m.vx = clampVal(m.vx + normX * 1650, -680, 680)
    m.vy = clampVal(m.vy + normY * 1450, -620, 620)
    return true
  }

  if (m.mode === 'metroid-shaft') {
    m.px = clampVal(
      m.px + normX * (m.shaftHalfWidth * 2.1),
      -m.shaftHalfWidth + 28,
      m.shaftHalfWidth - 28,
    )
    m.py = clampVal(m.py + normY * 680, m.goalY - 120, 220)
    m.vx = clampVal(m.vx + normX * 1450, -560, 560)
    m.vy = clampVal(m.vy + normY * 1550, -620, 620)
    if (Math.abs(normX) > 0.004) m.facingRight = normX > 0
    return true
  }

  // planet-horizon
  m.px = clampVal(m.px + normX * 820, -120, m.goalX + 220)
  m.py = clampVal(m.py + normY * 520, -185, 250)
  m.vx = clampVal(m.vx + normX * 1750, -760, 760)
  m.vy = clampVal(m.vy + normY * 1350, -540, 540)
  if (Math.abs(normX) > 0.004) m.facingRight = normX > 0
  return true
}

export function applyMultiverseDirectionalNudge(
  state: TimelineMultiverseState,
  dirX: number,
  dirY: number,
  boosting: boolean,
): boolean {
  finishActiveDescentCutscene(state)
  const m = state.mission
  if (!m || state.perspective === 'space-corridor') return false
  const mult = boosting ? 1.65 : 1
  if (m.mode === 'cockpit-racer' && Math.abs(dirX) < 0.01 && Math.abs(dirY) > 0.01) {
    m.pz = Math.max(0, m.pz + dirY * 110 * mult)
  }
  return applyMultiverseDragSteer(state, dirX * 48 * mult, -dirY * 44 * mult, 600, 500)
}

export function stepMultiverseModes(options: {
  state: TimelineMultiverseState
  control: ShipControlInput
  ship: TimelineShipState
  graph: TimelineSpacetimeGraph
  visitedSlugs: ReadonlySet<string>
  autopilotActive: boolean
  animationTime: number
  delta: number
  onBeaconDecoded: (nodeIndex: number) => void
}) {
  const {
    state,
    control,
    graph,
    visitedSlugs,
    autopilotActive,
    animationTime,
    delta,
    onBeaconDecoded,
  } = options

  state.statusToastTimer = Math.max(0, state.statusToastTimer - delta)

  // Update 4X conquest & Void Hunger corruption balance
  const totalPub = Math.max(1, graph.publishedCount)
  state.conqueredCount = visitedSlugs.size
  const outpostBonus = state.outpostNodeIndexes.size * 5
  state.voidCorruptionPct = clampVal(
    Math.round(82 - (state.conqueredCount / totalPub) * 62 - outpostBonus),
    4,
    96,
  )

  // Step active cinematic descent / warp transition cutscene
  if (state.cutscene?.active) {
    state.cutscene.elapsed += delta
    const playerPressedInput =
      state.cutscene.elapsed >= 0.42 &&
      (Math.abs(control.steerX) > 0.05 ||
        Math.abs(control.steerY) > 0.05 ||
        control.boosting ||
        Boolean(control.braking))
    if (playerPressedInput || state.cutscene.elapsed >= state.cutscene.duration) {
      const nextMode = state.cutscene.targetMode
      state.perspective = nextMode
      if (nextMode === 'space-corridor') {
        state.mission = null
      }
      state.cutscene = null
    } else {
      return
    }
  }

  const m = state.mission
  if (!m || state.perspective === 'space-corridor') return

  const boostMult = control.boosting ? 1.75 : 1

  if (m.mode === 'unsquadron-sky') {
    // U.N. Squadron Auto-Scrolling Multi-Layer Sky & Diagonal Cloud-Climb Physics!
    const camX = m.camX ?? 0
    const camY = m.camY ?? 0
    const scrollSpeed = (camX > m.goalX - 360 ? 85 : 350) * (control.boosting ? 1.55 : 1)
    const climbRate = getSquadronCameraClimbRate(camX)
    const nextCamX = Math.min(m.goalX, camX + scrollSpeed * delta)
    const nextCamY = camY + scrollSpeed * climbRate * delta
    m.camX = nextCamX
    m.camY = nextCamY
    const targetAngle = Math.atan2(climbRate, 1)
    m.climbAngle = (m.climbAngle ?? 0) + (targetAngle - (m.climbAngle ?? 0)) * (1 - Math.exp(-delta * 4.5))

    // Player maneuvers freely inside the screen frame (px in [-225..200], py in [-165..165])
    const sx = autopilotActive ? Math.sin(animationTime * 1.8) * 0.55 : control.steerX
    const sy = autopilotActive ? Math.cos(animationTime * 2.1) * 0.65 : control.steerY
    const ease = 1 - Math.exp(-delta * 7.5)
    m.vx += (sx * 360 - m.vx) * ease
    m.vy += (sy * 340 - m.vy) * ease
    m.px = clampVal(m.px + m.vx * delta, -225, 200)
    m.py = clampVal(m.py + m.vy * delta, -165, 165)
    m.progress = clampVal(nextCamX / Math.max(1, m.goalX), 0, 1)

    const shipWorldX = nextCamX + m.px
    const shipWorldY = nextCamY + m.py

    // Rapid-fire U.N. Squadron Twin Nose Vulcan Cannons (auto-bursts when steering, holding Space/Boost, or engaging Sky-Carrier!)
    m.shots ??= []
    m.vulcanCooldown = Math.max(0, (m.vulcanCooldown ?? 0) - delta)
    const wantFire =
      Boolean(control.braking) ||
      control.boosting ||
      autopilotActive ||
      Math.abs(sx) > 0.05 ||
      Math.abs(sy) > 0.05 ||
      nextCamX > m.goalX - 720
    if (wantFire && m.vulcanCooldown <= 0) {
      m.vulcanCooldown = 0.13
      const fireAng = (m.climbAngle ?? 0) * 0.65 + clampVal(m.vy / 950, -0.25, 0.25)
      const spd = 1120
      for (const barrelOffset of [-7, 7]) {
        m.shots.push({
          x: shipWorldX + 22,
          y: shipWorldY + barrelOffset,
          vx: Math.cos(fireAng) * spd,
          vy: Math.sin(fireAng) * spd,
          age: 0,
        })
      }
    }

    // Step Vulcan bolts & intercept enemy fighters + Sky-Carrier Boss!
    for (let s = m.shots.length - 1; s >= 0; s--) {
      const shot = m.shots[s]
      shot.x += shot.vx * delta
      shot.y += shot.vy * delta
      shot.age += delta
      if (shot.age > 0.95) {
        m.shots.splice(s, 1)
        continue
      }
      let hit = false
      for (const obs of m.obstacles) {
        if (obs.destroyed || (obs.kind !== 'interceptor' && obs.kind !== 'sky-carrier')) continue
        const oy =
          obs.y +
          Math.sin(animationTime * (obs.kind === 'sky-carrier' ? 1.1 : 2.3) + obs.phase) *
            (obs.kind === 'sky-carrier' ? 55 : 42)
        if (Math.hypot(shot.x - obs.x, shot.y - oy) < obs.radius * 0.85) {
          hit = true
          obs.hp = (obs.hp ?? 1) - 1
          obs.stunTimer = 0.12
          if (obs.hp <= 0) {
            obs.destroyed = true
            const reward = obs.kind === 'sky-carrier' ? 12 : 2
            m.sauceCollected += reward
            grantQuantumSauce(state, reward)
            if (obs.kind === 'sky-carrier' && !m.beaconReached) {
              m.beaconReached = true
              state.statusToast = `STRATOSPHERE SKY-CARRIER DOWN (+12 SAUCE) · SECTOR CONQUERED!`
              state.statusToastTimer = 3.4
              onBeaconDecoded(m.nodeIndex)
            }
          }
          break
        }
      }
      if (hit) m.shots.splice(s, 1)
    }

    // Check pickups & collisions against active squadron waves
    for (const obs of m.obstacles) {
      if (obs.destroyed) continue
      if (obs.stunTimer && obs.stunTimer > 0) obs.stunTimer = Math.max(0, obs.stunTimer - delta)
      if (obs.kind === 'interceptor' && obs.x - nextCamX < 520) {
        obs.x -= obs.driftSpeed * delta
      }
      const oy =
        obs.kind === 'interceptor' || obs.kind === 'sky-carrier'
          ? obs.y + Math.sin(animationTime * 2.1 + obs.phase) * 42
          : obs.y
      const d = Math.hypot(shipWorldX - obs.x, shipWorldY - oy)
      if (obs.kind === 'shard' && !obs.collected && d < 54) {
        obs.collected = true
        m.sauceCollected += 2
        grantQuantumSauce(state, 2)
      } else if ((obs.kind === 'interceptor' || obs.kind === 'sky-carrier') && d < obs.radius * 0.65) {
        m.vx = -220
        options.ship.cameraShake = Math.max(options.ship.cameraShake, 0.38)
      }
    }

    if (!m.beaconReached && nextCamX >= m.goalX - 15) {
      const boss = m.obstacles.find(o => o.kind === 'sky-carrier')
      if (!boss || boss.destroyed) {
        m.beaconReached = true
        onBeaconDecoded(m.nodeIndex)
      }
    }
    return
  }

  if (m.mode === 'cockpit-racer') {
    // 1st-Person Cockpit Racer physics: high-speed forward Z rush + crisp banking X/Y strafe!
    const targetVz = (control.braking ? 340 : 860) * boostMult
    const strafeSpeed = 520 * (control.boosting ? 1.3 : 1)
    const steerX = autopilotActive
      ? Math.sin(animationTime * 1.4) * 0.55
      : control.steerX
    const steerY = autopilotActive
      ? Math.cos(animationTime * 1.1) * 0.45
      : control.steerY
    const ease = 1 - Math.exp(-delta * 6.0)
    m.vx += (steerX * strafeSpeed - m.vx) * ease
    m.vy += (steerY * strafeSpeed - m.vy) * ease
    m.vz += (targetVz - m.vz) * ease
    m.px = clampVal(m.px + m.vx * delta, -460, 460)
    m.py = clampVal(m.py + m.vy * delta, -300, 300)
    m.pz += m.vz * delta
    m.progress = clampVal(m.pz / Math.max(1, m.goalZ), 0, 1)

    for (const obs of m.obstacles) {
      if (obs.stunTimer && obs.stunTimer > 0) obs.stunTimer = Math.max(0, obs.stunTimer - delta)
      const dz = obs.z - m.pz
      if (Math.abs(dz) > 75) continue
      const ox =
        obs.x +
        (obs.kind === 'leviathan' && !(obs.stunTimer && obs.stunTimer > 0)
          ? Math.sin(animationTime * 1.6 + obs.phase) * 90
          : 0)
      const oy =
        obs.y +
        (obs.kind === 'leviathan' && !(obs.stunTimer && obs.stunTimer > 0)
          ? Math.cos(animationTime * 1.3 + obs.phase) * 65
          : 0)
      const distXY = Math.hypot(ox - m.px, oy - m.py)
      if (obs.kind === 'shard' && !obs.collected && distXY < 95) {
        obs.collected = true
        m.sauceCollected += 3
        grantQuantumSauce(state, 3)
      } else if (obs.kind !== 'shard' && distXY < obs.radius * 0.62) {
        // Glancing deflection off ginormous planetoid / cosmic horror
        const nx = distXY > 1 ? (m.px - ox) / distXY : 1
        const ny = distXY > 1 ? (m.py - oy) / distXY : 0
        m.vx = nx * 360
        m.vy = ny * 360
        m.vz = Math.max(260, m.vz * 0.65)
        options.ship.cameraShake = Math.max(options.ship.cameraShake, 0.45)
      }
    }

    if (!m.beaconReached && m.pz >= m.goalZ) {
      m.beaconReached = true
      grantQuantumSauce(state, 8)
      state.statusToast = `SINGULARITY CORE CONQUERED (+8 SAUCE) · OPENING ARCHIVE!`
      state.statusToastTimer = 3.2
      onBeaconDecoded(m.nodeIndex)
    }
    return
  }

  if (m.mode === 'metroid-shaft') {
    // Metroid-style Vertical Cavern Shaft: descend & climb freely with gravity-assisted thruster physics!
    const maxVx = 420 * boostMult
    const maxVy = 480 * boostMult
    const sx = autopilotActive ? Math.sin(animationTime * 1.5) * 0.7 : control.steerX
    const sy = autopilotActive ? -0.85 : control.steerY
    const ease = 1 - Math.exp(-delta * 5.5)
    const targetVx = sx * maxVx
    // Gentle downward planetary gravity (-115) when neutral so descending the cavern feels tactile like Metroid!
    const targetVy = Math.abs(sy) > 0.02 ? sy * maxVy : control.braking ? 0 : -115
    m.vx += (targetVx - m.vx) * ease
    m.vy += (targetVy - m.vy) * ease
    if (Math.abs(sx) > 0.05) m.facingRight = sx > 0

    m.px = clampVal(m.px + m.vx * delta, -m.shaftHalfWidth + 28, m.shaftHalfWidth - 28)
    m.py = clampVal(m.py + m.vy * delta, m.goalY - 120, 220)
    m.progress = clampVal((120 - m.py) / Math.max(1, 120 - m.goalY), 0, 1)

    for (const obs of m.obstacles) {
      if (obs.stunTimer && obs.stunTimer > 0) obs.stunTimer = Math.max(0, obs.stunTimer - delta)
      const ox =
        obs.kind === 'leviathan' && !(obs.stunTimer && obs.stunTimer > 0)
          ? obs.x + Math.sin(animationTime * 1.5 + obs.phase) * 165
          : obs.x
      const oy = obs.y
      const d = Math.hypot(m.px - ox, m.py - oy)
      if (obs.kind === 'shard' && !obs.collected && d < 58) {
        obs.collected = true
        m.sauceCollected += 2
        grantQuantumSauce(state, 2)
      } else if (obs.kind === 'ledge' && d < obs.radius * 0.72) {
        const nx = d > 1 ? (m.px - ox) / d : 0
        const ny = d > 1 ? (m.py - oy) / d : 1
        m.px = ox + nx * (obs.radius * 0.74)
        m.py = oy + ny * (obs.radius * 0.74)
        m.vx *= 0.4
        m.vy *= 0.4
      } else if (obs.kind === 'leviathan' && d < obs.radius * 0.68) {
        const nx = d > 1 ? (m.px - ox) / d : 1
        const ny = d > 1 ? (m.py - oy) / d : 1
        m.vx = nx * 320
        m.vy = ny * 320
        options.ship.cameraShake = Math.max(options.ship.cameraShake, 0.4)
      }
    }

    if (!m.beaconReached && Math.hypot(m.px - m.goalX, m.py - m.goalY) < 130) {
      m.beaconReached = true
      grantQuantumSauce(state, 8)
      state.statusToast = `SUBTERRANEAN CORE CLAIMED (+8 SAUCE) · ARCHIVE DECODED!`
      state.statusToastTimer = 3.2
      onBeaconDecoded(m.nodeIndex)
    }
    return
  }

  // 'planet-horizon': Atmospheric Low-Orbit Sidescroller across the colossal curved planet below!
  const maxVx = 560 * boostMult
  const maxVy = 390 * boostMult
  const sx = autopilotActive ? 0.92 : control.steerX
  const sy = autopilotActive ? Math.sin(animationTime * 1.4) * 0.42 : control.steerY
  const ease = 1 - Math.exp(-delta * 5.2)
  // Maintain gentle orbital forward skim even if only steering up/down unless braking
  const desiredVx =
    Math.abs(sx) > 0.02 ? sx * maxVx : control.braking ? 0 : 195 * (m.facingRight ? 1 : -1)
  m.vx += (desiredVx - m.vx) * ease
  m.vy += (sy * maxVy - m.vy) * ease
  if (Math.abs(sx) > 0.05) m.facingRight = sx > 0

  m.px = clampVal(m.px + m.vx * delta, -120, m.goalX + 220)
  m.py = clampVal(m.py + m.vy * delta, -185, 250)
  m.progress = clampVal(m.px / Math.max(1, m.goalX), 0, 1)

  for (const obs of m.obstacles) {
    if (obs.stunTimer && obs.stunTimer > 0) obs.stunTimer = Math.max(0, obs.stunTimer - delta)
    const ox = obs.x
    const oy =
      obs.kind === 'tentacle' && !(obs.stunTimer && obs.stunTimer > 0)
        ? obs.y + Math.sin(animationTime * 1.8 + obs.phase) * 85
        : obs.y + Math.sin(animationTime * 0.7 + obs.phase) * 22
    const d = Math.hypot(m.px - ox, m.py - oy)
    if (obs.kind === 'shard' && !obs.collected && d < 58) {
      obs.collected = true
      m.sauceCollected += 2
      grantQuantumSauce(state, 2)
    } else if (obs.kind !== 'shard' && d < obs.radius * 0.64) {
      const nx = d > 1 ? (m.px - ox) / d : -1
      const ny = d > 1 ? (m.py - oy) / d : 1
      m.px = ox + nx * (obs.radius * 0.66)
      m.py = oy + ny * (obs.radius * 0.66)
      m.vx = nx * 290
      m.vy = ny * 290
      options.ship.cameraShake = Math.max(options.ship.cameraShake, 0.42)
    }
  }

  if (!m.beaconReached && Math.hypot(m.px - m.goalX, m.py - m.goalY) < 145) {
    m.beaconReached = true
    grantQuantumSauce(state, 8)
    state.statusToast = `PLANETARY BEACON CONQUERED (+8 SAUCE) · SECTOR CLAIMED!`
    state.statusToastTimer = 3.2
    onBeaconDecoded(m.nodeIndex)
  }
}

/**
 * Renders 4X Territory Conquest Hexes/Influence Rings, Supply Lines & Relay Citadels on the Star Chart!
 */
export function paint4xConquestOverlay(
  ctx: CanvasRenderingContext2D,
  graph: TimelineSpacetimeGraph,
  projectedByIndex: Map<number, { x: number; y: number; visible: boolean }>,
  options: {
    visitedSlugs: ReadonlySet<string>
    outpostNodeIndexes: ReadonlySet<number>
    animationTime: number
  },
) {
  const { visitedSlugs, outpostNodeIndexes, animationTime } = options
  ctx.save()

  // 1. Glowing green/gold 4X Supply Lines between conquered adjacent worlds
  for (const edge of graph.edges) {
    if (edge.kind === 'pruned') continue
    const nA = graph.nodes[edge.fromIndex]
    const nB = graph.nodes[edge.toIndex]
    if (!nA || !nB) continue
    const aClaimed = visitedSlugs.has(nA.id)
    const bClaimed = visitedSlugs.has(nB.id)
    if (!aClaimed && !bClaimed) continue
    const pA = projectedByIndex.get(edge.fromIndex)
    const pB = projectedByIndex.get(edge.toIndex)
    if (!pA?.visible || !pB?.visible) continue

    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.strokeStyle = aClaimed && bClaimed ? '#34d399' : '#f59e0b'
    ctx.lineWidth = aClaimed && bClaimed ? 2.6 : 1.4
    ctx.globalAlpha = aClaimed && bClaimed ? 0.65 : 0.35
    ctx.setLineDash(aClaimed && bClaimed ? [] : [5, 6])
    ctx.lineDashOffset = -animationTime * 18
    ctx.beginPath()
    ctx.moveTo(Math.round(pA.x), Math.round(pA.y))
    ctx.lineTo(Math.round(pB.x), Math.round(pB.y))
    ctx.stroke()
    ctx.restore()
  }

  // 2. 4X Hexagonal Territory Influence Domains & Void-Hunger Threat Borders
  for (const node of graph.nodes) {
    const pt = projectedByIndex.get(node.index)
    if (!pt?.visible) continue
    const claimed = visitedSlugs.has(node.id)
    const hasOutpost = outpostNodeIndexes.has(node.index)
    const hexR = hasOutpost ? 58 : claimed ? 44 : node.isKeyEvent ? 36 : 26

    ctx.save()
    ctx.translate(Math.round(pt.x), Math.round(pt.y))
    ctx.beginPath()
    for (let s = 0; s <= 6; s++) {
      const a = (s / 6) * Math.PI * 2 + Math.PI / 6
      const hx = Math.cos(a) * hexR
      const hy = Math.sin(a) * hexR * 0.86
      if (s === 0) ctx.moveTo(hx, hy)
      else ctx.lineTo(hx, hy)
    }
    ctx.closePath()

    if (claimed) {
      ctx.fillStyle = hasOutpost
        ? 'rgba(250, 204, 21, 0.16)'
        : 'rgba(16, 185, 129, 0.13)'
      ctx.fill()
      ctx.strokeStyle = hasOutpost ? '#facc15' : '#34d399'
      ctx.lineWidth = hasOutpost ? 2.0 : 1.35
      ctx.globalAlpha = 0.78
      ctx.stroke()
    } else if (node.corruptionLevel >= 0.42 || node.isRedacted) {
      // Unconquered Void-Hunger Dominion pulse!
      ctx.fillStyle = 'rgba(225, 29, 72, 0.08)'
      ctx.fill()
      ctx.strokeStyle = '#fb7185'
      ctx.lineWidth = 1.1
      ctx.setLineDash([4, 4])
      ctx.globalAlpha = 0.42 + Math.sin(animationTime * 2.5 + node.index) * 0.14
      ctx.stroke()
    }

    if (hasOutpost) {
      ctx.font = 'bold 8px monospace'
      ctx.textAlign = 'center'
      ctx.fillStyle = '#fef08a'
      ctx.globalAlpha = 0.95
      ctx.fillText('★ KITCHEN BEACON', 0, -hexR * 0.92)
    }
    ctx.restore()
  }

  ctx.restore()
}

/**
 * Renders the 3 dedicated sub-genre action stages + orbital descent / warp cutscenes!
 */
export function paintMultiverseMissionStage(
  ctx: CanvasRenderingContext2D,
  chrBank: TimelineChrBank,
  state: TimelineMultiverseState,
  options: {
    stageWidth: number
    stageHeight: number
    animationTime: number
    ship: TimelineShipState
    screens: TimelineCarouselScreen[]
  },
): boolean {
  const { stageWidth, stageHeight, animationTime } = options

  // 1. Cinematic Orbital Descent / Warp Transition Cutscene!
  if (state.cutscene?.active) {
    const c = state.cutscene
    const t = clampVal(c.elapsed / Math.max(0.01, c.duration), 0, 1)
    ctx.save()
    ctx.fillStyle = 'rgba(3, 6, 18, 0.32)'
    ctx.fillRect(0, 0, stageWidth, stageHeight)

    const cx = stageWidth * 0.5
    const cy = stageHeight * 0.5

    if (c.kind === 'orbital-descent') {
      // Re-entry heat plasma lines
      ctx.globalCompositeOperation = 'lighter'
      for (let i = 0; i < 34; i++) {
        const sx = ((i * 137) % stageWidth)
        const sy = ((animationTime * 1100 + i * 83) % (stageHeight + 160)) - 80
        ctx.strokeStyle = i % 3 === 0 ? '#fef08a' : c.accentColor
        ctx.lineWidth = i % 4 === 0 ? 2.5 : 1.2
        ctx.globalAlpha = 0.32
        ctx.beginPath()
        ctx.moveTo(sx, sy)
        ctx.lineTo(sx - 18, sy - 68)
        ctx.stroke()
      }

      // Diving ship banking toward the planet's cloud deck!
      ctx.globalCompositeOperation = 'source-over'
      ctx.save()
      ctx.translate(cx - stageWidth * 0.12 * (1 - t), cy - stageHeight * 0.14 * (1 - t))
      ctx.rotate(0.48)
      chrBank.drawAnimatedSprite(ctx, 'player-ship-bank-down', 46 - t * 14, animationTime * 2, 0, {
        allowGlitch: false,
      })
      ctx.restore()
    } else {
      // Warp / Ascent radial tunnel burst
      ctx.globalCompositeOperation = 'lighter'
      for (let i = 0; i < 38; i++) {
        const ang = (i / 38) * Math.PI * 2
        const r0 = 18 + t * 110
        const r1 = 90 + t * stageWidth * 0.75
        ctx.strokeStyle = i % 2 === 0 ? '#fef08a' : c.accentColor
        ctx.lineWidth = 2
        ctx.globalAlpha = 0.72 * (1 - t * 0.35)
        ctx.beginPath()
        ctx.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0)
        ctx.lineTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1)
        ctx.stroke()
      }
      ctx.globalCompositeOperation = 'source-over'
      ctx.save()
      ctx.translate(cx, cy + 28)
      chrBank.drawAnimatedSprite(ctx, 'player-ship-aft', 52 * (1 - t * 0.45), animationTime * 2, 0, {
        allowGlitch: false,
      })
      ctx.restore()
    }

    ctx.globalAlpha = 1
    // Cinematic letterbox bars & crisp 16-bit stage card
    ctx.fillStyle = 'rgba(0, 0, 0, 0.84)'
    ctx.fillRect(0, 0, stageWidth, Math.round(stageHeight * 0.11))
    ctx.fillRect(0, Math.round(stageHeight * 0.89), stageWidth, Math.ceil(stageHeight * 0.11))
    ctx.textAlign = 'center'
    ctx.fillStyle = '#fef08a'
    ctx.font = 'bold 14px monospace'
    ctx.fillText(c.title, cx, Math.round(stageHeight * 0.32))
    ctx.fillStyle = c.accentColor
    ctx.font = 'bold 10px monospace'
    ctx.fillText(c.subtitle, cx, Math.round(stageHeight * 0.32 + 19))
    ctx.restore()
    return true
  }

  const m = state.mission
  if (!m || state.perspective === 'space-corridor') return false

  if (m.mode === 'unsquadron-sky') {
    paintUnSquadronSkyStage(ctx, chrBank, m, stageWidth, stageHeight, animationTime)
    return true
  }
  if (m.mode === 'cockpit-racer') {
    paintCockpitRacerStage(ctx, chrBank, m, stageWidth, stageHeight, animationTime)
    return true
  }
  if (m.mode === 'metroid-shaft') {
    paintMetroidShaftStage(ctx, chrBank, m, stageWidth, stageHeight, animationTime)
    return true
  }
  paintPlanetHorizonStage(ctx, chrBank, m, stageWidth, stageHeight, animationTime)
  return true
}

function paintUnSquadronSkyStage(
  ctx: CanvasRenderingContext2D,
  chrBank: TimelineChrBank,
  m: PlanetDescentMission,
  W: number,
  H: number,
  t: number,
) {
  ctx.save()
  const camX = m.camX ?? 0
  const camY = m.camY ?? 0
  const altRatio = clampVal(camY / 2600, 0, 1)

  // 1. Dynamic Altitude Sky Gradient: Golden/Cerulean troposphere at low altitude -> deep indigo/starlit stratosphere as you climb!
  const sky = ctx.createLinearGradient(0, 0, 0, H)
  sky.addColorStop(0, altRatio > 0.55 ? '#020617' : '#0b1938')
  sky.addColorStop(0.52, altRatio > 0.65 ? '#1e1b4b' : m.skyHorizonColor)
  sky.addColorStop(1, altRatio > 0.7 ? m.skyHorizonColor : '#fde68a')
  ctx.globalAlpha = 0.16 - altRatio * 0.1
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, W, H)
  ctx.globalAlpha = 1

  // Upper stratosphere stars emerge naturally as camY climbs above the lower cloud sea!
  if (altRatio > 0.18) {
    ctx.fillStyle = '#f8fafc'
    const starAlpha = clampVal((altRatio - 0.18) * 1.15, 0, 0.85)
    for (let i = 0; i < 42; i++) {
      const sx = (((i * 197 - camX * 0.04) % W) + W) % W
      const sy = (((i * 89 + camY * 0.05) % (H * 0.65)) + H * 0.65) % (H * 0.65)
      ctx.globalAlpha = starAlpha * (0.4 + (i % 3) * 0.25)
      ctx.fillRect(Math.round(sx), Math.round(sy), i % 4 === 0 ? 2 : 1, i % 4 === 0 ? 2 : 1)
    }
    ctx.globalAlpha = 1
  }

  // 2. U.N. SQUADRON 6-TIER MULTI-SPEED 16-BIT PIXEL CUMULUS & MOUNTAIN PARALLAX DECKS!
  // Continuous billowing SNES cloud banks (rim highlight -> cloud body -> deep underbelly shadow, ZERO detached semicircles!)
  const drawCloudDeck = (opts: {
    parallaxX: number
    parallaxY: number
    baseY: number
    amp: number
    freq: number
    rimHex: string
    bodyHex: string
    shadeHex: string
    alpha: number
    isMountain?: boolean
  }) => {
    const {
      parallaxX,
      parallaxY,
      baseY,
      amp,
      freq,
      rimHex,
      bodyHex,
      shadeHex,
      alpha,
      isMountain,
    } = opts
    const layerY = baseY + camY * parallaxY + H * 0.19
    if (layerY - amp * 1.8 > H + 60) return
    ctx.save()
    ctx.globalAlpha = alpha * 0.24
    const scrollX = camX * parallaxX + t * (26 * parallaxX)
    const stepPx = 6

    const sampleCrest = (sx: number) => {
      const wx = sx + scrollX
      if (isMountain) {
        // Jagged 16-bit SNES mountain ridge silhouette
        const tri1 = Math.abs((((wx * freq * 0.6) % 2) + 2) % 2 - 1) * 2 - 1
        const tri2 = Math.abs((((wx * freq * 1.35 + 0.4) % 2) + 2) % 2 - 1) * 2 - 1
        return layerY - Math.round((tri1 * amp * 0.65 + tri2 * amp * 0.35) / 3) * 3
      }
      // Quantized multi-octave cumulus billows (smooth rounded domes + crisp 3px pixel steps!)
      const b1 = Math.abs(Math.sin(wx * freq)) * amp * 0.68
      const b2 = Math.abs(Math.sin(wx * freq * 2.15 + 1.3)) * amp * 0.32
      const b3 = Math.cos(wx * freq * 0.45 + parallaxX * 7) * amp * 0.24
      return layerY - Math.round((b1 + b2 + b3) / 3) * 3
    }

    const bottomY = H + 80

    // Pass 1: Sunlit upper cloud rim highlight (top crest)
    ctx.fillStyle = rimHex
    ctx.beginPath()
    ctx.moveTo(-12, bottomY)
    for (let sx = -12; sx <= W + 12; sx += stepPx) {
      ctx.lineTo(sx, sampleCrest(sx))
    }
    ctx.lineTo(W + 12, bottomY)
    ctx.closePath()
    ctx.fill()

    // Pass 2: Mid-tone 16-bit cloud body Band (+7px below sunlit rim)
    ctx.fillStyle = bodyHex
    ctx.beginPath()
    ctx.moveTo(-12, bottomY)
    for (let sx = -12; sx <= W + 12; sx += stepPx) {
      ctx.lineTo(sx, sampleCrest(sx) + (isMountain ? 5 : 8))
    }
    ctx.lineTo(W + 12, bottomY)
    ctx.closePath()
    ctx.fill()

    // Pass 3: Deep atmospheric cloud underbelly shadow (+22px below crest)
    ctx.fillStyle = shadeHex
    ctx.beginPath()
    ctx.moveTo(-12, bottomY)
    for (let sx = -12; sx <= W + 12; sx += stepPx) {
      const shadowJitter = Math.round(Math.sin((sx + scrollX) * freq * 1.7) * 4)
      ctx.lineTo(sx, sampleCrest(sx) + (isMountain ? 18 : 22 + shadowJitter))
    }
    ctx.lineTo(W + 12, bottomY)
    ctx.closePath()
    ctx.fill()

    ctx.restore()
  }

  // Layer 1 (0.10x): Distant horizon mountain range (sinks out of sight as you climb into the clouds!)
  drawCloudDeck({
    parallaxX: 0.1,
    parallaxY: 0.22,
    baseY: H * 0.66,
    amp: 46,
    freq: 0.0045,
    rimHex: '#64748b',
    bodyHex: '#334155',
    shadeHex: '#1e293b',
    alpha: 0.85,
    isMountain: true,
  })
  // Layer 2 (0.24x): Far golden-pink anvil thunderhead bank
  drawCloudDeck({
    parallaxX: 0.24,
    parallaxY: 0.28,
    baseY: H * 0.72,
    amp: 56,
    freq: 0.0065,
    rimHex: '#fef08a',
    bodyHex: '#cbd5e1',
    shadeHex: '#475569',
    alpha: 0.92,
  })
  // Layer 3 (0.48x): Mid-altitude towering cumulus deck (drops past your wings during the diagonal climb!)
  drawCloudDeck({
    parallaxX: 0.48,
    parallaxY: 0.4,
    baseY: H * 0.81,
    amp: 52,
    freq: 0.0085,
    rimHex: '#ffffff',
    bodyHex: '#e2e8f0',
    shadeHex: '#64748b',
    alpha: 0.96,
  })
  // Layer 4 (0.82x): Fast low-troposphere cloud sea rushing beneath your belly
  drawCloudDeck({
    parallaxX: 0.82,
    parallaxY: 0.56,
    baseY: H * 0.91,
    amp: 44,
    freq: 0.011,
    rimHex: '#fffbeb',
    bodyHex: '#cbd5e1',
    shadeHex: '#334155',
    alpha: 0.98,
  })

  // Layer 5: Floating mid-sky lenticular cloud islands at multiple altitudes so climbing through the sky passes distinct cloud shelves!
  for (let c = 0; c < 14; c++) {
    const pX = 0.34 + (c % 4) * 0.22
    const islandWorldY = -40 + c * 175
    const sy = H * 0.5 - (islandWorldY - camY) * 0.52
    if (sy < -60 || sy > H + 60) continue
    const spanW = W + 380
    const sx = ((((c * 310 - camX * pX - t * 45 * pX) % spanW) + spanW) % spanW) - 190
    const w = 95 + (c % 4) * 38
    ctx.save()
    ctx.globalAlpha = 0.16
    // Flat-bottomed 16-bit SNES cumulus shelf (3 stacked pixel terraces)
    ctx.fillStyle = '#475569'
    ctx.fillRect(Math.round(sx - w * 0.48), Math.round(sy + 4), Math.round(w * 0.96), 8)
    ctx.fillStyle = '#cbd5e1'
    ctx.fillRect(Math.round(sx - w * 0.44), Math.round(sy - 3), Math.round(w * 0.88), 8)
    ctx.fillStyle = '#fef9c3'
    ctx.fillRect(Math.round(sx - w * 0.32), Math.round(sy - 10), Math.round(w * 0.64), 7)
    ctx.fillRect(Math.round(sx - w * 0.16), Math.round(sy - 15), Math.round(w * 0.32), 5)
    ctx.restore()
  }

  // Layer 6: High-altitude Stratosphere Cloud Carpet waiting at the top of the climb (emerges from BELOW once camY > 1400!)
  const upperDeckBaseY = H * 0.86 + (1950 - camY) * 0.42
  if (upperDeckBaseY - 65 < H + 70) {
    drawCloudDeck({
      parallaxX: 0.66,
      parallaxY: 0,
      baseY: upperDeckBaseY,
      amp: 38,
      freq: 0.009,
      rimHex: '#fef3c7',
      bodyHex: '#a5b4fc',
      shadeHex: '#1e1b4b',
      alpha: 0.88,
    })
  }

  // 3. World-to-screen projection centered on the auto-climbing Squadron camera (camX, camY)
  const worldScale = Math.min(W, H) / 480
  const cx = W * 0.5
  const cy = H * 0.5

  // Enemy Interceptor Squadrons, Sauce Pickups & Colossal Stratosphere Sky-Carrier Boss!
  for (const obs of m.obstacles) {
    if (obs.destroyed || (obs.kind === 'shard' && obs.collected)) continue
    const oy =
      obs.kind === 'interceptor' || obs.kind === 'sky-carrier'
        ? obs.y +
          Math.sin(t * (obs.kind === 'sky-carrier' ? 1.1 : 2.3) + obs.phase) *
            (obs.kind === 'sky-carrier' ? 55 : 42)
        : obs.y
    const sx = cx + (obs.x - camX) * worldScale
    const sy = cy - (oy - camY) * worldScale
    const drawPx = Math.round(obs.radius * 2.25 * worldScale)
    if (sx + drawPx < -120 || sx - drawPx > W + 140 || sy + drawPx < -120 || sy - drawPx > H + 120) {
      continue
    }

    ctx.save()
    ctx.translate(Math.round(sx), Math.round(sy))
    if (obs.kind === 'shard') {
      chrBank.drawAnimatedSprite(ctx, 'quantum-sauce', 26, t, 0, { allowGlitch: false })
    } else {
      // Face enemy fighters westward toward the player!
      if (obs.kind === 'interceptor') ctx.scale(-1, 1)
      if (obs.stunTimer && obs.stunTimer > 0) {
        ctx.globalCompositeOperation = 'lighter'
        ctx.globalAlpha = 0.95
      }
      chrBank.drawAnimatedSprite(ctx, obs.spriteId, drawPx, t * 1.4, obs.phase, {
        allowGlitch: obs.kind === 'sky-carrier',
      })
      if (obs.kind === 'sky-carrier' && obs.hp !== undefined && obs.maxHp) {
        // SNES Boss Armor Gauge above the colossal Sky-Carrier!
        const bw = 128
        ctx.fillStyle = 'rgba(2, 6, 23, 0.85)'
        ctx.fillRect(-bw / 2, -drawPx * 0.44 - 16, bw, 8)
        ctx.fillStyle = '#fb7185'
        ctx.fillRect(-bw / 2 + 1, -drawPx * 0.44 - 15, Math.round(((bw - 2) * obs.hp) / obs.maxHp), 6)
        ctx.font = 'bold 8px monospace'
        ctx.textAlign = 'center'
        ctx.fillStyle = '#fef08a'
        ctx.fillText('STRATOSPHERE SKY-CARRIER', 0, -drawPx * 0.44 - 20)
      }
    }
    ctx.restore()
  }

  // 4. Twin Nose Vulcan Plasma Tracer Stream!
  if (m.shots && m.shots.length > 0) {
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.strokeStyle = '#fef08a'
    ctx.lineWidth = 2.6
    for (const shot of m.shots) {
      const sx = cx + (shot.x - camX) * worldScale
      const sy = cy - (shot.y - camY) * worldScale
      ctx.beginPath()
      ctx.moveTo(Math.round(sx - 14), Math.round(sy))
      ctx.lineTo(Math.round(sx + 8), Math.round(sy))
      ctx.stroke()
    }
    ctx.restore()
  }

  // 5. Player Fighter Jet Banking & Pitching Up into the Climb!
  const shipSX = cx + m.px * worldScale
  const shipSY = cy - m.py * worldScale
  const pitchAngle = -((m.climbAngle ?? 0) * 0.62 + clampVal(m.vy / 850, -0.32, 0.32))
  ctx.save()
  ctx.translate(Math.round(shipSX), Math.round(shipSY))
  ctx.rotate(pitchAngle)
  const jetSprite: TimelineAnimatedSpriteId =
    m.vy > 45 || (m.climbAngle ?? 0) > 0.25
      ? 'player-ship-bank-up'
      : m.vy < -45
        ? 'player-ship-bank-down'
        : 'player-ship-side'
  chrBank.drawAnimatedSprite(ctx, jetSprite, 44, t * 2.0, 0, { allowGlitch: false })
  ctx.restore()

  // 6. Layer 7 (1.38x): Fast 16-bit Pixel Vapor Streaks whipping past IN FRONT of your fighter jet!
  ctx.save()
  for (let w = 0; w < 8; w++) {
    const spanX = W + 340
    const wx = (((w * 240 - camX * 1.38 - t * 160) % spanX) + spanX) % spanX - 170
    const wy = (((w * 131 + camY * 0.92) % (H + 120)) + (H + 120)) % (H + 120) - 60
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)'
    ctx.fillRect(Math.round(wx), Math.round(wy), 54 + (w % 3) * 24, 3)
    ctx.fillRect(Math.round(wx + 10), Math.round(wy - 3), 30 + (w % 2) * 16, 3)
  }
  ctx.restore()

  const climbTag =
    (m.climbAngle ?? 0) > 0.22
      ? 'U.N. SQUADRON · CLIMBING!'
      : altRatio > 0.72
        ? 'U.N. SQUADRON · STRATOSPHERE'
        : 'U.N. SQUADRON · CLOUD DECK'
  paintMissionTopProgressHud(
    ctx,
    m,
    W,
    climbTag,
    'FLY [WASD] · [SPACE/SHIFT] TWIN VULCAN',
  )
  ctx.restore()
}

function paintPlanetHorizonStage(
  ctx: CanvasRenderingContext2D,
  chrBank: TimelineChrBank,
  m: PlanetDescentMission,
  W: number,
  H: number,
  t: number,
) {
  ctx.save()
  // Upper exosphere starlight motes
  ctx.fillStyle = '#f8fafc'
  for (let i = 0; i < 48; i++) {
    const sx = (((i * 211 - m.px * 0.08) % W) + W) % W
    const sy = (i * 79) % Math.round(H * 0.56)
    ctx.globalAlpha = 0.25 + (i % 4) * 0.15
    ctx.fillRect(Math.round(sx), Math.round(sy), i % 5 === 0 ? 2 : 1, i % 5 === 0 ? 2 : 1)
  }
  ctx.globalAlpha = 1

  // Only objects on the collision plane move at the speed of the ship.
  const shipScreenX = W * 0.28
  const shipScreenY = H * 0.45 - m.py * 0.62
  const worldScale = Math.min(W, H) / 540

  // Debris and creatures in low orbit.
  for (const obs of m.obstacles) {
    if (obs.kind === 'shard' && obs.collected) continue
    const sx = shipScreenX + (obs.x - m.px) * worldScale
    const oy =
      obs.kind === 'tentacle' && !(obs.stunTimer && obs.stunTimer > 0)
        ? obs.y + Math.sin(t * 1.8 + obs.phase) * 85
        : obs.y + Math.sin(t * 0.7 + obs.phase) * 22
    const sy = H * 0.45 - oy * 0.62
    // Match the collision diameter (1.28 radii) plus transparent sprite margins.
    const drawPx = Math.round(obs.radius * (obs.kind === 'tentacle' ? 1.9 : 1.55) * worldScale)
    if (sx + drawPx < -80 || sx - drawPx > W + 80) continue

    ctx.save()
    ctx.translate(Math.round(sx), Math.round(sy))
    if (obs.kind === 'shard') {
      chrBank.drawAnimatedSprite(ctx, 'quantum-sauce', 26, t, 0, { allowGlitch: false })
    } else {
      if (obs.stunTimer && obs.stunTimer > 0) ctx.globalAlpha = 0.55
      const sprite = obs.spriteId.startsWith('planet-') ? 'asteroid-crater' : obs.spriteId
      if (obs.kind === 'planetoid') {
        ctx.scale(1, 0.62 / worldScale)
        ctx.rotate(t * 0.14 + obs.phase)
      }
      chrBank.drawAnimatedSprite(ctx, sprite, drawPx, t, obs.phase, {
        allowGlitch: obs.kind === 'tentacle',
      })
    }
    ctx.restore()
  }

  // 4. Destination Planetary Archive Tower / Orbital Beacon
  const goalSX = shipScreenX + (m.goalX - m.px) * worldScale
  const goalSY = H * 0.45 - m.goalY * 0.62
  if (goalSX > -160 && goalSX < W + 220) {
    ctx.save()
    ctx.translate(Math.round(goalSX), Math.round(goalSY))
    ctx.globalCompositeOperation = 'lighter'
    ctx.strokeStyle = '#fef08a'
    ctx.lineWidth = 2.2
    ctx.setLineDash([7, 5])
    ctx.beginPath()
    ctx.arc(0, 0, Math.round(64 + Math.sin(t * 4) * 6), 0, Math.PI * 2)
    ctx.stroke()
    ctx.globalCompositeOperation = 'source-over'
    chrBank.drawAnimatedSprite(ctx, 'landmark-diner', 132, t, 0, { allowGlitch: false })
    ctx.font = 'bold 9px monospace'
    ctx.textAlign = 'center'
    ctx.fillStyle = '#fef08a'
    ctx.fillText('▼ ARCHIVE BEACON · FLY IN ▼', 0, -76)
    ctx.restore()
  }

  // 5. Nimble Player Ship Banking Across the Planet's Sky!
  ctx.save()
  ctx.translate(Math.round(shipScreenX), Math.round(shipScreenY))
  if (!m.facingRight) ctx.scale(-1, 1)
  const shipSprite: TimelineAnimatedSpriteId =
    m.vy > 55 ? 'player-ship-bank-up' : m.vy < -55 ? 'player-ship-bank-down' : 'player-ship-side'
  chrBank.drawAnimatedSprite(ctx, shipSprite, 50, t * 1.6, 0, { allowGlitch: false })
  ctx.restore()

  paintMissionTopProgressHud(ctx, m, W, 'HORIZON SKIM', 'FLY EAST ACROSS LIMB TO BEACON')
  ctx.restore()
}

function paintMetroidShaftStage(
  ctx: CanvasRenderingContext2D,
  chrBank: TimelineChrBank,
  m: PlanetDescentMission,
  W: number,
  H: number,
  t: number,
) {
  ctx.save()
  const worldScale = Math.min(W, H) / 560
  const cx = W * 0.5
  const shipSY = H * 0.36
  const shipSX = cx + m.px * worldScale

  // Rising subterranean geothermal embers / spores
  ctx.fillStyle = m.accentColor
  for (let i = 0; i < 36; i++) {
    const ex = cx + Math.sin(i * 3.7 + t * 0.4) * m.shaftHalfWidth * worldScale * 0.9
    const ey = (((i * 97 - m.py * 0.45 - t * 38) % H) + H) % H
    ctx.globalAlpha = 0.25 + (i % 3) * 0.16
    ctx.fillRect(Math.round(ex), Math.round(ey), 2, 2)
  }
  ctx.globalAlpha = 1

  // 2. Jagged Left & Right Vertical Cavern Shaft Walls (Metroid vertical shaft homage!)
  const wallHalfPx = m.shaftHalfWidth * worldScale
  for (const side of [-1, 1] as const) {
    const wallGrad = ctx.createLinearGradient(
      side < 0 ? 0 : cx + wallHalfPx * 0.7,
      0,
      side < 0 ? cx - wallHalfPx * 0.7 : W,
      0,
    )
    wallGrad.addColorStop(0, side < 0 ? '#05070e' : m.groundColor)
    wallGrad.addColorStop(1, side < 0 ? m.groundColor : '#05070e')
    ctx.fillStyle = wallGrad
    ctx.strokeStyle = m.accentColor
    ctx.lineWidth = 2.4
    ctx.beginPath()
    const edgeX = side < 0 ? 0 : W
    const baseWallX = cx + side * wallHalfPx
    ctx.moveTo(edgeX, 0)
    for (let sy = 0; sy <= H + 24; sy += 24) {
      const worldY = m.py + (shipSY - sy) / worldScale
      const jag =
        Math.sin(worldY * 0.018 + (side < 0 ? 0 : 2.1)) * 28 +
        Math.cos(worldY * 0.047) * 14
      ctx.lineTo(baseWallX + side * jag, sy)
    }
    ctx.lineTo(edgeX, H)
    ctx.closePath()
    ctx.globalAlpha = 0.55
    ctx.fill()
    ctx.globalAlpha = 0.78
    ctx.stroke()
    ctx.globalAlpha = 1
  }

  // 3. Cavern Ledges, Burrowing Leviathans & Sauce Shards!
  for (const obs of m.obstacles) {
    if (obs.kind === 'shard' && obs.collected) continue
    const ox =
      obs.kind === 'leviathan' && !(obs.stunTimer && obs.stunTimer > 0)
        ? obs.x + Math.sin(t * 1.5 + obs.phase) * 165
        : obs.x
    const sx = cx + ox * worldScale
    const sy = shipSY + (m.py - obs.y) * worldScale
    const drawPx = Math.round(obs.radius * 2.1 * worldScale)
    if (sy + drawPx < -80 || sy - drawPx > H + 80) continue

    ctx.save()
    ctx.translate(Math.round(sx), Math.round(sy))
    if (obs.kind === 'shard') {
      chrBank.drawAnimatedSprite(ctx, 'quantum-sauce', 26, t, 0, { allowGlitch: false })
    } else {
      if (obs.stunTimer && obs.stunTimer > 0) ctx.globalAlpha = 0.5
      chrBank.drawAnimatedSprite(ctx, obs.spriteId, drawPx, t, obs.phase, {
        allowGlitch: obs.kind === 'leviathan',
      })
    }
    ctx.restore()
  }

  // 4. Deep Subterranean Mother-Core Archive Chamber at the bottom of the shaft!
  const goalSY = shipSY + (m.py - m.goalY) * worldScale
  if (goalSY > -140 && goalSY < H + 200) {
    ctx.save()
    ctx.translate(Math.round(cx), Math.round(goalSY))
    ctx.globalCompositeOperation = 'lighter'
    ctx.strokeStyle = '#34d399'
    ctx.lineWidth = 2.4
    ctx.beginPath()
    ctx.arc(0, 0, 72 + Math.sin(t * 5) * 6, 0, Math.PI * 2)
    ctx.stroke()
    ctx.globalCompositeOperation = 'source-over'
    chrBank.drawAnimatedSprite(ctx, 'horror-eye-ring', 148, t, 0, { allowGlitch: true })
    ctx.font = 'bold 9px monospace'
    ctx.textAlign = 'center'
    ctx.fillStyle = '#fef08a'
    ctx.fillText('▼ SUBTERRANEAN ARCHIVE CORE ▼', 0, -84)
    ctx.restore()
  }

  // 5. Player Ship Diving / Climbing Vertically Through the Shaft!
  ctx.save()
  ctx.translate(Math.round(shipSX), Math.round(shipSY))
  const angle = Math.atan2(-m.vy, m.vx || (m.facingRight ? 120 : -120))
  ctx.rotate(angle)
  if (Math.cos(angle) < -0.2) ctx.scale(1, -1)
  chrBank.drawAnimatedSprite(ctx, 'player-ship-bank-down', 38, t * 1.7, 0, { allowGlitch: false })
  ctx.restore()

  paintMissionTopProgressHud(
    ctx,
    m,
    W,
    'METROID CAVERN SHAFT',
    'DIVE [S/↓] & WEAVE LEDGES [A/D]',
  )
  ctx.restore()
}

function paintCockpitRacerStage(
  ctx: CanvasRenderingContext2D,
  chrBank: TimelineChrBank,
  m: PlanetDescentMission,
  W: number,
  H: number,
  t: number,
) {
  ctx.save()
  // 1. 1st-Person Singularity Maelstrom Tunnel (pure first-person cockpit windshield view — NO 3rd-person ship sprite!)
  const vxCenter = W * 0.5 - m.px * 0.24
  const vyCenter = H * 0.45 + m.py * 0.24
  const bankTilt = clampVal(-m.vx / 1150, -0.22, 0.22)
  ctx.translate(W * 0.5, H * 0.5)
  ctx.rotate(bankTilt)
  ctx.translate(-W * 0.5, -H * 0.5)
  // Perspective warp speed rings rushing past the cockpit windshield!
  ctx.globalCompositeOperation = 'lighter'
  for (let r = 0; r < 9; r++) {
    const zMod = (((r * 180 - m.pz * 0.85) % 1620) + 1620) % 1620
    if (zMod < 35) continue
    const focal = H * 0.72
    const rad = (260 * focal) / zMod
    ctx.strokeStyle = r % 2 === 0 ? m.accentColor : '#fef08a'
    ctx.lineWidth = clampVal(180 / zMod, 0.8, 3.5)
    ctx.globalAlpha = clampVal(1 - zMod / 1620, 0.04, 0.24)
    ctx.beginPath()
    ctx.arc(vxCenter, vyCenter, rad, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.globalCompositeOperation = 'source-over'

  ctx.globalAlpha = 1

  // Sort nearby debris, leviathans and the archive beacon back to front.
  const focal = H * 0.74
  const drawables: Array<{
    dz: number
    sx: number
    sy: number
    pxSize: number
    obs?: PlanetStageObstacle
    isGoal?: boolean
  }> = []

  const goalDz = m.goalZ - m.pz
  if (goalDz > 25 && goalDz < 3600) {
    drawables.push({
      dz: goalDz,
      sx: vxCenter + ((0 - m.px) * focal) / goalDz,
      sy: vyCenter - ((0 - m.py) * focal) / goalDz,
      pxSize: clampVal((480 * focal) / goalDz, 26, 780),
      isGoal: true,
    })
  }

  for (const obs of m.obstacles) {
    if (obs.kind === 'shard' && obs.collected) continue
    const dz = obs.z - m.pz
    if (dz <= 28 || dz > 2600) continue
    const ox =
      obs.x +
      (obs.kind === 'leviathan' && !(obs.stunTimer && obs.stunTimer > 0)
        ? Math.sin(t * 1.6 + obs.phase) * 90
        : 0)
    const oy =
      obs.y +
      (obs.kind === 'leviathan' && !(obs.stunTimer && obs.stunTimer > 0)
        ? Math.cos(t * 1.3 + obs.phase) * 65
        : 0)
    const sx = vxCenter + ((ox - m.px) * focal) / dz
    const sy = vyCenter - ((oy - m.py) * focal) / dz
    const diameter = obs.radius * (obs.kind === 'planetoid' ? 1.52 : 2.5)
    const pxSize = clampVal((diameter * focal) / dz, 10, 860)
    drawables.push({ dz, sx, sy, pxSize, obs })
  }

  drawables.sort((a, b) => b.dz - a.dz)

  for (const item of drawables) {
    ctx.save()
    ctx.translate(Math.round(item.sx), Math.round(item.sy))
    if (item.isGoal) {
      chrBank.drawAnimatedSprite(ctx, m.planetSpriteId, item.pxSize, t, 0, {
        allowGlitch: true,
      })
      ctx.font = 'bold 10px monospace'
      ctx.textAlign = 'center'
      ctx.fillStyle = '#fef08a'
      ctx.fillText('◊ SINGULARITY ARCHIVE CORE ◊', 0, Math.round(-item.pxSize * 0.52 - 8))
    } else if (item.obs) {
      if (item.obs.kind === 'shard') {
        const vialPx = clampVal(item.pxSize * 0.52, 12, 48)
        chrBank.drawAnimatedSprite(ctx, 'quantum-sauce', vialPx, t, 0, { allowGlitch: false })
      } else {
        const sprite = item.obs.spriteId.startsWith('planet-') ? 'asteroid-magma' : item.obs.spriteId
        // Keep the distant field subdued, with full contrast on near hazards.
        ctx.globalAlpha = clampVal(1.2 - item.dz / 2800, 0.38, 1)
        chrBank.drawAnimatedSprite(ctx, sprite, item.pxSize, t, item.obs.phase, {
          allowGlitch: item.obs.kind === 'leviathan',
        })
      }
    }
    ctx.restore()
  }

  // 3. Pure First-Person Cockpit HUD Vector Reticle & Twin Wingtip Ion Rails (zero 3rd-person ship!)
  ctx.save()
  const retX = Math.round(W * 0.5 + m.vx * 0.045)
  const retY = Math.round(H * 0.47 - m.vy * 0.045)
  ctx.translate(retX, retY)
  ctx.strokeStyle = '#67e8f9'
  ctx.globalAlpha = 0.85
  ctx.lineWidth = 1.5
  for (const [bx, by] of [
    [-18, -14],
    [18, -14],
    [-18, 14],
    [18, 14],
  ] as const) {
    ctx.beginPath()
    ctx.moveTo(bx, by - Math.sign(by) * 6)
    ctx.lineTo(bx, by)
    ctx.lineTo(bx - Math.sign(bx) * 6, by)
    ctx.stroke()
  }
  ctx.fillStyle = '#fef08a'
  ctx.fillRect(-1, -1, 3, 3)
  ctx.restore()

  paintMissionTopProgressHud(
    ctx,
    m,
    W,
    '1ST-PERSON COCKPIT RACER',
    'STEER [WASD] · [SHIFT] HYPER-BOOST',
  )
  ctx.restore()
}

function paintMissionTopProgressHud(
  ctx: CanvasRenderingContext2D,
  m: PlanetDescentMission,
  W: number,
  modeTag: string,
  hint: string,
) {
  const isNarrow = W < 620
  const barW = isNarrow
    ? Math.min(240, Math.max(150, W - 56))
    : Math.min(250, Math.round(W * 0.3))
  const barX = isNarrow
    ? Math.round((W - barW) * 0.5)
    : Math.round(W - barW - 58)
  const barY = isNarrow ? 104 : 74

  ctx.save()
  ctx.fillStyle = 'rgba(2, 6, 23, 0.84)'
  ctx.fillRect(barX - 10, barY - 19, barW + 20, isNarrow ? 36 : 40)
  ctx.strokeStyle = m.accentColor
  ctx.lineWidth = 1.2
  ctx.strokeRect(barX - 10, barY - 19, barW + 20, isNarrow ? 36 : 40)

  ctx.textAlign = 'center'
  const cx = Math.round(barX + barW * 0.5)
  ctx.font = 'bold 8px monospace'
  ctx.fillStyle = '#fef08a'
  ctx.fillText(
    `${modeTag.slice(0, isNarrow ? 21 : 26)} · ${Math.round(m.progress * 100)}%`,
    cx,
    barY - 7,
  )

  ctx.fillStyle = 'rgba(30, 41, 59, 0.9)'
  ctx.fillRect(barX, barY - 2, barW, 5)
  ctx.fillStyle = m.beaconReached ? '#34d399' : m.accentColor
  ctx.fillRect(barX, barY - 2, Math.round(barW * m.progress), 5)

  ctx.font = '7px monospace'
  ctx.fillStyle = '#cbd5e1'
  const compactHint = isNarrow ? 'DRAG / STICK TO FLY · [▲ SPACE] EXIT' : hint.slice(0, 42)
  ctx.fillText(
    m.beaconReached ? '✓ ARCHIVE CONQUERED — TAP [▲ SPACE]' : compactHint,
    cx,
    barY + 12,
  )
  ctx.restore()
}
