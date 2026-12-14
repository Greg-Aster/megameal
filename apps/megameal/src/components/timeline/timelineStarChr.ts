import { url } from '../../utils/url-utils'
import {
  type PortalChrFaultSettings,
  defaultPortalChrFaultSettings,
  portalChrTileRows,
} from '../home/homeIntroChrSettings'
import type {
  TimelineAmbientEntity,
  TimelineBodyType,
  TimelineSpacetimeNode,
} from './timelineSpacetimeGraph'

export type TimelineStarTextureVariant = 0 | 1 | 2 | 3
export type TimelineChrSpriteKey = TimelineBodyType | 'player-ship'

export type TimelineAnimatedSpriteId =
  | 'planet-canyon'
  | 'planet-terran'
  | 'planet-volcanic'
  | 'planet-ringed'
  | 'planet-ice'
  | 'planet-storm'
  | 'landmark-diner'
  | 'landmark-ouroboros'
  | 'landmark-ecumenopolis'
  | 'landmark-quarry'
  | 'landmark-void-manta'
  | 'landmark-burger-train'
  | 'singularity-horizon'
  | 'singularity-vortex'
  | 'singularity-binary'
  | 'singularity-tilted'
  | 'singularity-debris'
  | 'singularity-quasar'
  | 'horror-eye-ring'
  | 'horror-jellyfish'
  | 'horror-nautilus'
  | 'horror-manta'
  | 'horror-worm'
  | 'horror-dreadnought'
  | 'derelict-fighter'
  | 'derelict-freighter'
  | 'derelict-crescent'
  | 'derelict-satellite'
  | 'derelict-gantry'
  | 'derelict-cruiser'
  | 'asteroid-crater'
  | 'asteroid-crystal'
  | 'asteroid-comet'
  | 'asteroid-magma'
  | 'asteroid-shard'
  | 'asteroid-sponge'
  | 'primordial-goo'
  | 'primordial-sauce'
  | 'primordial-dough'
  | 'primordial-soup'
  | 'quantum-sauce'
  | 'player-ship'
  | 'player-ship-side'
  | 'player-ship-bank-up'
  | 'player-ship-bank-down'
  | 'player-ship-aft'
  | 'redacted-monolith'
  | 'stage-tachyon-shelter'
  | 'stage-sauce-rift'
  | 'stage-purifier-beacon'

type AnimatedSpriteMeta = {
  src: string
  frames: number
  frameSize: number
  fps: number
  /** Slight visual scale multiplier for wide/tall silhouettes */
  scaleBoost?: number
}

const ANIMATED_FRAME_SIZE = 192
const ANIMATED_FRAME_COUNT = 4

export const TIMELINE_ANIMATED_SPRITES: Record<
  TimelineAnimatedSpriteId,
  AnimatedSpriteMeta
> = {
  'planet-canyon': {
    src: '/assets/sprites/timeline/planet-canyon.webp',
    frames: ANIMATED_FRAME_COUNT,
    frameSize: ANIMATED_FRAME_SIZE,
    fps: 3.2,
  },
  'planet-terran': {
    src: '/assets/sprites/timeline/planet-terran.webp',
    frames: ANIMATED_FRAME_COUNT,
    frameSize: ANIMATED_FRAME_SIZE,
    fps: 3.2,
  },
  'planet-volcanic': {
    src: '/assets/sprites/timeline/planet-volcanic.webp',
    frames: ANIMATED_FRAME_COUNT,
    frameSize: ANIMATED_FRAME_SIZE,
    fps: 4.2,
  },
  'planet-ringed': {
    src: '/assets/sprites/timeline/planet-ringed.webp',
    frames: ANIMATED_FRAME_COUNT,
    frameSize: ANIMATED_FRAME_SIZE,
    fps: 3.6,
    scaleBoost: 1.12,
  },
  'planet-ice': {
    src: '/assets/sprites/timeline/planet-ice.webp',
    frames: ANIMATED_FRAME_COUNT,
    frameSize: ANIMATED_FRAME_SIZE,
    fps: 3.4,
  },
  'planet-storm': {
    src: '/assets/sprites/timeline/planet-storm.webp',
    frames: ANIMATED_FRAME_COUNT,
    frameSize: ANIMATED_FRAME_SIZE,
    fps: 3.8,
  },
  'landmark-diner': {
    src: '/assets/sprites/timeline/landmark-diner.webp',
    frames: ANIMATED_FRAME_COUNT,
    frameSize: ANIMATED_FRAME_SIZE,
    fps: 4.8,
    scaleBoost: 1.14,
  },
  'landmark-ouroboros': {
    src: '/assets/sprites/timeline/landmark-ouroboros.webp',
    frames: ANIMATED_FRAME_COUNT,
    frameSize: ANIMATED_FRAME_SIZE,
    fps: 5.2,
    scaleBoost: 1.16,
  },
  'landmark-ecumenopolis': {
    src: '/assets/sprites/timeline/landmark-ecumenopolis.webp',
    frames: ANIMATED_FRAME_COUNT,
    frameSize: ANIMATED_FRAME_SIZE,
    fps: 4.4,
    scaleBoost: 1.08,
  },
  'landmark-quarry': {
    src: '/assets/sprites/timeline/landmark-quarry.webp',
    frames: ANIMATED_FRAME_COUNT,
    frameSize: ANIMATED_FRAME_SIZE,
    fps: 4.6,
    scaleBoost: 1.06,
  },
  'landmark-void-manta': {
    src: '/assets/sprites/timeline/landmark-void-manta.webp',
    frames: ANIMATED_FRAME_COUNT,
    frameSize: ANIMATED_FRAME_SIZE,
    fps: 5.4,
    scaleBoost: 1.18,
  },
  'landmark-burger-train': {
    src: '/assets/sprites/timeline/landmark-burger-train.webp',
    frames: ANIMATED_FRAME_COUNT,
    frameSize: ANIMATED_FRAME_SIZE,
    fps: 5.0,
    scaleBoost: 1.18,
  },
  'singularity-horizon': {
    src: '/assets/sprites/timeline/singularity-horizon.webp',
    frames: ANIMATED_FRAME_COUNT,
    frameSize: ANIMATED_FRAME_SIZE,
    fps: 5.4,
    scaleBoost: 1.14,
  },
  'singularity-vortex': {
    src: '/assets/sprites/timeline/singularity-vortex.webp',
    frames: ANIMATED_FRAME_COUNT,
    frameSize: ANIMATED_FRAME_SIZE,
    fps: 6.2,
    scaleBoost: 1.06,
  },
  'singularity-binary': {
    src: '/assets/sprites/timeline/singularity-binary.webp',
    frames: ANIMATED_FRAME_COUNT,
    frameSize: ANIMATED_FRAME_SIZE,
    fps: 5.6,
    scaleBoost: 1.16,
  },
  'singularity-tilted': {
    src: '/assets/sprites/timeline/singularity-tilted.webp',
    frames: ANIMATED_FRAME_COUNT,
    frameSize: ANIMATED_FRAME_SIZE,
    fps: 5.2,
    scaleBoost: 1.14,
  },
  'singularity-debris': {
    src: '/assets/sprites/timeline/singularity-debris.webp',
    frames: ANIMATED_FRAME_COUNT,
    frameSize: ANIMATED_FRAME_SIZE,
    fps: 5.4,
    scaleBoost: 1.1,
  },
  'singularity-quasar': {
    src: '/assets/sprites/timeline/singularity-quasar.webp',
    frames: ANIMATED_FRAME_COUNT,
    frameSize: ANIMATED_FRAME_SIZE,
    fps: 6.0,
    scaleBoost: 1.14,
  },
  'horror-eye-ring': {
    src: '/assets/sprites/timeline/horror-eye-ring.webp',
    frames: ANIMATED_FRAME_COUNT,
    frameSize: ANIMATED_FRAME_SIZE,
    fps: 4.8,
    scaleBoost: 1.08,
  },
  'horror-jellyfish': {
    src: '/assets/sprites/timeline/horror-jellyfish.webp',
    frames: ANIMATED_FRAME_COUNT,
    frameSize: ANIMATED_FRAME_SIZE,
    fps: 5.0,
    scaleBoost: 1.12,
  },
  'horror-nautilus': {
    src: '/assets/sprites/timeline/horror-nautilus.webp',
    frames: ANIMATED_FRAME_COUNT,
    frameSize: ANIMATED_FRAME_SIZE,
    fps: 5.2,
    scaleBoost: 1.08,
  },
  'horror-manta': {
    src: '/assets/sprites/timeline/horror-manta.webp',
    frames: ANIMATED_FRAME_COUNT,
    frameSize: ANIMATED_FRAME_SIZE,
    fps: 5.6,
    scaleBoost: 1.14,
  },
  'horror-worm': {
    src: '/assets/sprites/timeline/horror-worm.webp',
    frames: ANIMATED_FRAME_COUNT,
    frameSize: ANIMATED_FRAME_SIZE,
    fps: 5.4,
    scaleBoost: 1.14,
  },
  'horror-dreadnought': {
    src: '/assets/sprites/timeline/horror-dreadnought.webp',
    frames: ANIMATED_FRAME_COUNT,
    frameSize: ANIMATED_FRAME_SIZE,
    fps: 4.8,
    scaleBoost: 1.14,
  },
  'derelict-fighter': {
    src: '/assets/sprites/timeline/derelict-fighter.webp',
    frames: ANIMATED_FRAME_COUNT,
    frameSize: ANIMATED_FRAME_SIZE,
    fps: 4.8,
    scaleBoost: 1.08,
  },
  'derelict-freighter': {
    src: '/assets/sprites/timeline/derelict-freighter.webp',
    frames: ANIMATED_FRAME_COUNT,
    frameSize: ANIMATED_FRAME_SIZE,
    fps: 4.4,
    scaleBoost: 1.12,
  },
  'derelict-crescent': {
    src: '/assets/sprites/timeline/derelict-crescent.webp',
    frames: ANIMATED_FRAME_COUNT,
    frameSize: ANIMATED_FRAME_SIZE,
    fps: 5.0,
    scaleBoost: 1.1,
  },
  'derelict-satellite': {
    src: '/assets/sprites/timeline/derelict-satellite.webp',
    frames: ANIMATED_FRAME_COUNT,
    frameSize: ANIMATED_FRAME_SIZE,
    fps: 4.6,
    scaleBoost: 1.06,
  },
  'derelict-gantry': {
    src: '/assets/sprites/timeline/derelict-gantry.webp',
    frames: ANIMATED_FRAME_COUNT,
    frameSize: ANIMATED_FRAME_SIZE,
    fps: 4.2,
    scaleBoost: 1.08,
  },
  'derelict-cruiser': {
    src: '/assets/sprites/timeline/derelict-cruiser.webp',
    frames: ANIMATED_FRAME_COUNT,
    frameSize: ANIMATED_FRAME_SIZE,
    fps: 4.6,
    scaleBoost: 1.12,
  },
  'asteroid-crater': {
    src: '/assets/sprites/timeline/asteroid-crater.webp',
    frames: ANIMATED_FRAME_COUNT,
    frameSize: ANIMATED_FRAME_SIZE,
    fps: 3.4,
  },
  'asteroid-crystal': {
    src: '/assets/sprites/timeline/asteroid-crystal.webp',
    frames: ANIMATED_FRAME_COUNT,
    frameSize: ANIMATED_FRAME_SIZE,
    fps: 4.8,
  },
  'asteroid-comet': {
    src: '/assets/sprites/timeline/asteroid-comet.webp',
    frames: ANIMATED_FRAME_COUNT,
    frameSize: ANIMATED_FRAME_SIZE,
    fps: 5.8,
    scaleBoost: 1.08,
  },
  'asteroid-magma': {
    src: '/assets/sprites/timeline/asteroid-magma.webp',
    frames: ANIMATED_FRAME_COUNT,
    frameSize: ANIMATED_FRAME_SIZE,
    fps: 4.6,
  },
  'asteroid-shard': {
    src: '/assets/sprites/timeline/asteroid-shard.webp',
    frames: ANIMATED_FRAME_COUNT,
    frameSize: ANIMATED_FRAME_SIZE,
    fps: 4.4,
    scaleBoost: 1.08,
  },
  'asteroid-sponge': {
    src: '/assets/sprites/timeline/asteroid-sponge.webp',
    frames: ANIMATED_FRAME_COUNT,
    frameSize: ANIMATED_FRAME_SIZE,
    fps: 3.6,
  },
  'primordial-goo': {
    src: '/assets/sprites/timeline/primordial-goo.webp',
    frames: ANIMATED_FRAME_COUNT,
    frameSize: 96,
    fps: 4,
  },
  'primordial-sauce': {
    src: '/assets/sprites/timeline/primordial-sauce.webp',
    frames: ANIMATED_FRAME_COUNT,
    frameSize: 96,
    fps: 5,
  },
  'primordial-dough': {
    src: '/assets/sprites/timeline/primordial-dough.webp',
    frames: ANIMATED_FRAME_COUNT,
    frameSize: 96,
    fps: 2.5,
  },
  'primordial-soup': {
    src: '/assets/sprites/timeline/primordial-soup.webp',
    frames: ANIMATED_FRAME_COUNT,
    frameSize: 128,
    fps: 6,
  },
  'quantum-sauce': {
    src: '/assets/sprites/timeline/quantum-sauce.webp',
    frames: 1,
    frameSize: 96,
    fps: 1,
  },
  'player-ship': {
    src: '/assets/sprites/timeline/player-ship.webp',
    frames: ANIMATED_FRAME_COUNT,
    frameSize: ANIMATED_FRAME_SIZE,
    fps: 9.0,
  },
  'player-ship-side': {
    src: '/assets/sprites/timeline/player-ship-side.webp',
    frames: ANIMATED_FRAME_COUNT,
    frameSize: ANIMATED_FRAME_SIZE,
    fps: 9.0,
    scaleBoost: 1.08,
  },
  'player-ship-bank-up': {
    src: '/assets/sprites/timeline/player-ship-bank-up.webp',
    frames: ANIMATED_FRAME_COUNT,
    frameSize: ANIMATED_FRAME_SIZE,
    fps: 9.0,
    scaleBoost: 1.08,
  },
  'player-ship-bank-down': {
    src: '/assets/sprites/timeline/player-ship-bank-down.webp',
    frames: ANIMATED_FRAME_COUNT,
    frameSize: ANIMATED_FRAME_SIZE,
    fps: 9.0,
    scaleBoost: 1.08,
  },
  'player-ship-aft': {
    src: '/assets/sprites/timeline/player-ship-aft.webp',
    frames: ANIMATED_FRAME_COUNT,
    frameSize: ANIMATED_FRAME_SIZE,
    fps: 10.0,
    scaleBoost: 1.15,
  },
  'redacted-monolith': {
    src: '/assets/sprites/timeline/redacted-monolith.webp',
    frames: ANIMATED_FRAME_COUNT,
    frameSize: ANIMATED_FRAME_SIZE,
    fps: 6.4,
    scaleBoost: 1.06,
  },
  'stage-tachyon-shelter': {
    src: '/assets/sprites/timeline/stage-tachyon-shelter.webp',
    frames: ANIMATED_FRAME_COUNT,
    frameSize: ANIMATED_FRAME_SIZE,
    fps: 5.0,
  },
  'stage-sauce-rift': {
    src: '/assets/sprites/timeline/stage-sauce-rift.webp',
    frames: ANIMATED_FRAME_COUNT,
    frameSize: ANIMATED_FRAME_SIZE,
    fps: 5.8,
  },
  'stage-purifier-beacon': {
    src: '/assets/sprites/timeline/stage-purifier-beacon.webp',
    frames: ANIMATED_FRAME_COUNT,
    frameSize: ANIMATED_FRAME_SIZE,
    fps: 5.4,
  },
}

const BODY_TYPE_SPRITE_POOLS: Record<
  TimelineBodyType,
  readonly TimelineAnimatedSpriteId[]
> = {
  planet: [
    'planet-terran',
    'planet-canyon',
    'planet-volcanic',
    'planet-ice',
    'planet-storm',
    'landmark-quarry',
  ],
  'planet-giant': [
    'planet-ringed',
    'planet-storm',
    'landmark-ecumenopolis',
    'planet-canyon',
    'planet-terran',
  ],
  'brown-dwarf': [
    'planet-volcanic',
    'asteroid-magma',
    'asteroid-crater',
    'asteroid-sponge',
    'landmark-quarry',
  ],
  citadel: [
    'landmark-ecumenopolis',
    'landmark-diner',
    'landmark-burger-train',
    'derelict-gantry',
  ],
  derelict: [
    'derelict-fighter',
    'derelict-freighter',
    'derelict-crescent',
    'derelict-satellite',
    'derelict-gantry',
    'derelict-cruiser',
  ],
  beacon: [
    'asteroid-crystal',
    'asteroid-comet',
    'asteroid-crater',
    'asteroid-magma',
    'asteroid-shard',
    'asteroid-sponge',
  ],
  singularity: [
    'singularity-quasar',
    'singularity-horizon',
    'singularity-binary',
    'singularity-tilted',
  ],
  'black-hole': [
    'singularity-horizon',
    'singularity-tilted',
    'singularity-binary',
    'singularity-debris',
  ],
  nebula: [
    'singularity-vortex',
    'singularity-debris',
    'singularity-quasar',
    'planet-storm',
  ],
  'spiral-rift': ['singularity-vortex', 'singularity-debris'],
  leviathan: [
    'landmark-void-manta',
    'horror-manta',
    'horror-worm',
    'horror-dreadnought',
    'horror-jellyfish',
    'horror-nautilus',
  ],
  'void-tentacle': [
    'landmark-ouroboros',
    'horror-eye-ring',
    'horror-worm',
    'horror-dreadnought',
    'horror-nautilus',
    'horror-jellyfish',
  ],
  redacted: ['redacted-monolith'],
}

function hashSpriteSeed(input: string): number {
  let h = 2166136261
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

// Act I records are echoes of the future. Their physical hosts predate technology.
const primordialMatter: readonly TimelineAnimatedSpriteId[] = [
  'primordial-goo', 'primordial-dough', 'asteroid-crystal', 'asteroid-comet',
  'asteroid-sponge', 'singularity-vortex', 'singularity-binary',
]

export function resolveNodeAnimatedSpriteId(
  node: TimelineSpacetimeNode,
): TimelineAnimatedSpriteId {
  if (node.isRedacted || node.bodyType === 'redacted') {
    return 'redacted-monolith'
  }
  const slug = node.id.toLowerCase()
  if (node.realmId === 'primordial-seam') {
    if (slug === 'timeline') return 'singularity-quasar'
    if (slug === 'explainer') return 'primordial-goo'
    if (slug === 'crateclip-xl') return 'primordial-dough'
    return primordialMatter[hashSpriteSeed(slug) % primordialMatter.length]
  }
  if (
    slug.includes('corporate-empire') ||
    slug.includes('mega-meal-explained')
  ) {
    return 'landmark-ecumenopolis'
  }
  if (
    slug.includes('null-cube-canteen') ||
    slug.includes('meat-cake') ||
    slug.includes('cookbook')
  ) {
    return 'landmark-diner'
  }
  if (slug.includes('sad-snax') || slug.includes('the-dip')) {
    return 'landmark-burger-train'
  }
  if (slug.includes('spork-uprising') || slug.includes('zelephant')) {
    return 'landmark-quarry'
  }
  if (slug.includes('snuggaliod-emergence')) {
    return 'landmark-void-manta'
  }
  if (slug.includes('end-of-time')) {
    return 'landmark-ouroboros'
  }
  if (
    slug.includes('singularity-battle') ||
    slug.includes('competing-singularities')
  ) {
    return 'singularity-binary'
  }
  if (slug.includes('quantum-time-travel')) {
    return 'singularity-quasar'
  }
  if (slug.includes('the-miranda-incident')) {
    return 'singularity-vortex'
  }
  if (slug.includes('the-first-singularities')) {
    return 'singularity-horizon'
  }
  if (slug.includes('scattering-and-silence')) {
    return 'planet-ringed'
  }
  if (slug.includes('the-forgotten-masses')) {
    return 'planet-terran'
  }
  if (slug.includes('digital-awakening')) {
    return 'planet-ice'
  }
  if (slug.includes('metadata-sentience')) {
    return 'derelict-gantry'
  }
  if (slug.includes('puppy-rescue-rations')) {
    return 'derelict-satellite'
  }

  const pool = BODY_TYPE_SPRITE_POOLS[node.bodyType]
  if (!pool || pool.length === 0) return 'planet-terran'
  return pool[hashSpriteSeed(`${node.id}:${node.index}`) % pool.length]
}

export function resolveAmbientAnimatedSpriteId(
  ent: TimelineAmbientEntity,
): TimelineAnimatedSpriteId {
  if (ent.realmId === 'primordial-seam') {
    if (ent.kind === 'leviathan') return 'primordial-dough'
    if (ent.kind === 'void-tentacle') return 'primordial-goo'
    if (ent.kind === 'singularity' || ent.kind === 'black-hole') return 'singularity-horizon'
    return primordialMatter[hashSpriteSeed(ent.id) % primordialMatter.length]
  }
  const pool = BODY_TYPE_SPRITE_POOLS[ent.kind]
  return pool[hashSpriteSeed(ent.id) % pool.length]
}

export const timelineStarTextureVariantCount = 4

const tileSize = 8
const spriteSize = 128
const tilesPerEdge = spriteSize / tileSize
const planes = 4
const tileBytes = tileSize * planes
const spriteTileBytes = tilesPerEdge * tilesPerEdge * tileBytes
const fragmentCount = 8
const fragmentBankBytes = fragmentCount * tileBytes
const maxDecodeCacheEntries = 56

const CHR_FALLBACK_KEYS: readonly (
  | 'player-ship'
  | 'redacted'
  | 'fallback-orb'
)[] = ['player-ship', 'redacted', 'fallback-orb']

function packRgba(r: number, g: number, b: number, a: number): number {
  return (
    ((a & 0xff) << 24) | ((b & 0xff) << 16) | ((g & 0xff) << 8) | (r & 0xff)
  )
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '')
  if (clean.length === 3) {
    return [
      Number.parseInt(clean[0] + clean[0], 16),
      Number.parseInt(clean[1] + clean[1], 16),
      Number.parseInt(clean[2] + clean[2], 16),
    ]
  }
  const value = Number.parseInt(clean.slice(0, 6), 16)
  return [(value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff]
}

function mixChannel(a: number, b: number, t: number): number {
  return Math.round(a + (b - a) * t)
}

function buildTintedPalette(
  coreHex: string,
  glowHex: string,
  out: Uint32Array,
  darkBody = false,
): void {
  const [cr, cg, cb] = parseHexRgb(coreHex)
  const [gr, gg, gb] = parseHexRgb(glowHex)
  out[0] = 0
  out[1] = packRgba(gr, gg, gb, 48)
  out[2] = packRgba(
    mixChannel(gr, cr, 0.25),
    mixChannel(gg, cg, 0.25),
    mixChannel(gb, cb, 0.25),
    darkBody ? 215 : 140,
  )
  out[3] = packRgba(
    mixChannel(gr, cr, 0.55),
    mixChannel(gg, cg, 0.55),
    mixChannel(gb, cb, 0.55),
    235,
  )
  out[4] = packRgba(cr, cg, cb, 250)
  out[5] = packRgba(
    mixChannel(cr, 255, 0.58),
    mixChannel(cg, 255, 0.58),
    mixChannel(cb, 255, 0.58),
    255,
  )
  out[6] = darkBody
    ? packRgba(7, 6, 15, 252)
    : packRgba(
        mixChannel(gr, 255, 0.35),
        mixChannel(gg, 255, 0.35),
        mixChannel(gb, 255, 0.35),
        175,
      )
  out[7] = packRgba(255, 250, 240, 255)
  for (let i = 8; i < 16; i++) {
    const base = out[i - 8]
    const a = (base >>> 24) & 0xff
    if (a === 0) {
      out[i] = 0
    } else {
      const r = (base & 0xff) ^ 0x44
      const g = ((base >>> 8) & 0xff) ^ 0x22
      const b = ((base >>> 16) & 0xff) ^ 0x88
      out[i] = packRgba(r, g, b, Math.min(255, a + 24))
    }
  }
}

function encodeIndicesToTiles(
  indices: Uint8Array,
  width: number,
  height: number,
): Uint8Array {
  const tilesAcross = width / tileSize
  const tilesDown = height / tileSize
  const tiles = new Uint8Array(tilesAcross * tilesDown * tileBytes)
  for (let ty = 0; ty < tilesDown; ty++) {
    for (let tx = 0; tx < tilesAcross; tx++) {
      const address = (ty * tilesAcross + tx) * tileBytes
      for (let y = 0; y < tileSize; y++) {
        for (let x = 0; x < tileSize; x++) {
          const index = indices[(ty * tileSize + y) * width + tx * tileSize + x]
          const bit = 1 << (7 - x)
          for (let plane = 0; plane < planes; plane++) {
            if ((index >> plane) & 1) {
              tiles[address + plane * tileSize + y] |= bit
            }
          }
        }
      }
    }
  }
  return tiles
}

function rasterizeChrSprite128(
  kind: 'player-ship' | 'redacted' | 'fallback-orb',
): Uint8Array {
  const indices = new Uint8Array(spriteSize * spriteSize)
  const center = spriteSize / 2 - 0.5

  for (let y = 0; y < spriteSize; y++) {
    for (let x = 0; x < spriteSize; x++) {
      const dx = x - center
      const dy = y - center
      const dist = Math.hypot(dx, dy)
      let colorIndex = 0

      if (kind === 'redacted') {
        const ax = Math.abs(dx)
        const ay = Math.abs(dy)
        const inBox = ax <= 42 && ay <= 42
        const border = inBox && (ax >= 36 || ay >= 36)
        const diag = inBox && Math.abs(ax - ay) <= 4.2
        const scan = Math.floor(y / 2) % 2 === 0
        if (border || diag) colorIndex = scan ? 7 : 5
        else if (inBox) colorIndex = scan ? 6 : 2
        else if (ax <= 52 && ay <= 52 && (x + y) % 5 === 0) colorIndex = 3
      } else if (kind === 'player-ship') {
        const ay = Math.abs(dy)
        const fuselage =
          dx > -24 && dx < 28 && ay < Math.max(2, 11 - (dx + 14) * 0.24)
        const wing = dx > -20 && dx < 6 && ay < 24 - (dx + 20) * 0.62
        const cockpitGlass = dx > 4 && dx < 18 && ay < 4.2
        if (cockpitGlass) colorIndex = 7
        else if (fuselage) colorIndex = dy < 0 ? 5 : 4
        else if (wing) colorIndex = ay > 18 ? 5 : 3
      } else {
        // Minimal translucent loading halo shown only while an animated WebP strip streams in
        if (dist <= 32) colorIndex = dist <= 16 ? 4 : 2
        else if (dist <= 40) colorIndex = 1
      }

      indices[y * spriteSize + x] = colorIndex
    }
  }

  return encodeIndicesToTiles(indices, spriteSize, spriteSize)
}

function rasterizeOrbitRing128(): Uint8Array {
  const indices = new Uint8Array(spriteSize * spriteSize)
  const center = spriteSize / 2 - 0.5
  for (let y = 0; y < spriteSize; y++) {
    for (let x = 0; x < spriteSize; x++) {
      const dx = x - center
      const dy = y - center
      const dist = Math.hypot(dx, dy)
      const angle = Math.atan2(dy, dx)
      let colorIndex = 0
      if (Math.abs(dist - 54) < 1.6) {
        const dash = Math.floor(((angle + Math.PI) / (Math.PI * 2)) * 24)
        if (dash % 2 === 0) colorIndex = 4
      } else if (Math.abs(dist - 38) < 1.1) {
        colorIndex = 2
      }
      indices[y * spriteSize + x] = colorIndex
    }
  }
  return encodeIndicesToTiles(indices, spriteSize, spriteSize)
}

function rasterizeDustFragments(): Uint8Array {
  const width = fragmentCount * tileSize
  const indices = new Uint8Array(width * tileSize)
  const patterns = [
    [
      '00000000',
      '00040000',
      '00474000',
      '00040000',
      '00000000',
      '00000000',
      '00000000',
      '00000000',
    ],
    [
      '00000000',
      '00000000',
      '00050000',
      '00575000',
      '00050000',
      '00000000',
      '00000000',
      '00000000',
    ],
    [
      '00000000',
      '00000000',
      '00022000',
      '00255200',
      '00255200',
      '00022000',
      '00000000',
      '00000000',
    ],
    [
      '00000000',
      '00000000',
      '00000000',
      '00047000',
      '00074000',
      '00000000',
      '00000000',
      '00000000',
    ],
    [
      '00000000',
      '00030000',
      '00040000',
      '03474300',
      '00040000',
      '00030000',
      '00000000',
      '00000000',
    ],
    [
      '00000000',
      '00000000',
      '00000000',
      '00050000',
      '00000000',
      '00000000',
      '00000000',
      '00000000',
    ],
    [
      '00000000',
      '00000000',
      '00131000',
      '00373000',
      '00131000',
      '00000000',
      '00000000',
      '00000000',
    ],
    [
      '00000000',
      '00000000',
      '00060000',
      '00676000',
      '00060000',
      '00000000',
      '00000000',
      '00000000',
    ],
  ]
  for (let cell = 0; cell < fragmentCount; cell++) {
    const pattern = patterns[cell]
    for (let y = 0; y < tileSize; y++) {
      for (let x = 0; x < tileSize; x++) {
        indices[y * width + cell * tileSize + x] = Number(pattern[y][x])
      }
    }
  }
  return encodeIndicesToTiles(indices, width, tileSize)
}

function applyTileFault(
  clean: Uint8Array,
  vram: Uint8Array,
  columns: number,
  rows: number,
  tick: number,
  settings: PortalChrFaultSettings,
  boostIntensity: number,
) {
  const rowBytes = columns * tileBytes
  const custom =
    settings.addressRows !== defaultPortalChrFaultSettings.addressRows ||
    settings.bitplaneRows !== defaultPortalChrFaultSettings.bitplaneRows
  const boostRows = boostIntensity > 0.35 ? Math.round(boostIntensity * 1.5) : 0
  const scaleFactor = 0.42
  const effectiveAddressRows =
    settings.addressRows > 0 || boostRows > 0
      ? Math.min(
          rows,
          Math.max(
            1,
            Math.round(
              ((settings.addressRows + boostRows) * rows * scaleFactor) /
                portalChrTileRows,
            ),
          ),
        )
      : 0
  const effectiveBitplaneRows =
    settings.bitplaneRows > 0 || boostRows > 0
      ? Math.min(
          rows,
          Math.max(
            1,
            Math.round(
              ((settings.bitplaneRows + boostRows) * rows * scaleFactor) /
                portalChrTileRows,
            ),
          ),
        )
      : 0
  if (effectiveAddressRows === 0 && effectiveBitplaneRows === 0) return

  const firstRow = (tick * 3) % Math.max(1, rows)
  const pin = tileBytes << (tick % 2)
  const fault = tick % 3
  const sliceCols = Math.max(
    1,
    Math.min(
      columns,
      Math.ceil(
        columns *
          (0.18 +
            (0.42 * Math.max(settings.addressRows, settings.bitplaneRows)) /
              portalChrTileRows),
      ),
    ),
  )
  const startCol = (tick * 5) % Math.max(1, columns - sliceCols + 1)

  if (effectiveAddressRows > 0 && (fault !== 2 || custom || boostRows > 0)) {
    const startRow = Math.min(
      firstRow,
      Math.max(0, rows - effectiveAddressRows),
    )
    for (let r = 0; r < effectiveAddressRows; r++) {
      const rowBase = (startRow + r) * rowBytes
      for (let c = 0; c < sliceCols; c++) {
        const tileAddr = rowBase + (startCol + c) * tileBytes
        const scanStart = ((tick + r + c) % 4) * 2
        for (let plane = 0; plane < planes; plane++) {
          for (
            let line = scanStart;
            line < Math.min(tileSize, scanStart + 2);
            line++
          ) {
            const address = tileAddr + plane * tileSize + line
            const shorted = fault === 0 ? address & ~pin : address | pin
            vram[address] = clean[shorted % clean.length] ?? 0
          }
        }
      }
    }
  }

  if (effectiveBitplaneRows > 0 && (fault === 2 || custom || boostRows > 0)) {
    const startRow = Math.min(
      firstRow,
      Math.max(0, rows - effectiveBitplaneRows),
    )
    const plane = (tick % 4) * tileSize
    const mask = tick % 2 ? 0x66 : 0x3c
    for (let r = 0; r < effectiveBitplaneRows; r++) {
      const rowBase = (startRow + r) * rowBytes
      for (let c = 0; c < sliceCols; c++) {
        const tileAddr = rowBase + (startCol + c) * tileBytes
        const line = (tick + r * 3 + c) % tileSize
        vram[tileAddr + plane + line] ^= mask
      }
    }
  }
}

function decodeTiles(
  vram: Uint8Array,
  palette: Uint32Array,
  image: ImageData,
  output: Uint32Array,
) {
  const stride = image.width
  const columns = stride / tileSize
  const totalTiles = vram.length / tileBytes
  for (let tile = 0; tile < totalTiles; tile++) {
    const tileAddress = tile * tileBytes
    const top = Math.floor(tile / columns) * tileSize
    const left = (tile % columns) * tileSize
    for (let row = 0; row < tileSize; row++) {
      const plane0 = vram[tileAddress + row]
      const plane1 = vram[tileAddress + tileSize + row]
      const plane2 = vram[tileAddress + tileSize * 2 + row]
      const plane3 = vram[tileAddress + tileSize * 3 + row]
      const destination = (top + row) * stride + left
      for (let x = 0; x < tileSize; x++) {
        const shift = tileSize - 1 - x
        const index =
          ((plane0 >> shift) & 1) |
          (((plane1 >> shift) & 1) << 1) |
          (((plane2 >> shift) & 1) << 2) |
          (((plane3 >> shift) & 1) << 3)
        output[destination + x] = palette[index]
      }
    }
  }
}

type ChrSurface = {
  canvas: HTMLCanvasElement
  context: CanvasRenderingContext2D
  image: ImageData
  output: Uint32Array
}

function createSurface(width: number, height: number): ChrSurface {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) {
    throw new Error('Could not initialize timeline CHR surface.')
  }
  const image = context.createImageData(width, height)
  return {
    canvas,
    context,
    image,
    output: new Uint32Array(image.data.buffer),
  }
}

export type TimelineChrBank = ReturnType<typeof createTimelineChrBank>

export function createTimelineChrBank(onSpriteLoad?: () => void) {
  const cleanSprites = new Map<
    'player-ship' | 'redacted' | 'fallback-orb',
    Uint8Array
  >()
  const spriteVrams = new Map<
    'player-ship' | 'redacted' | 'fallback-orb',
    Uint8Array
  >()
  for (const key of CHR_FALLBACK_KEYS) {
    cleanSprites.set(key, rasterizeChrSprite128(key))
    spriteVrams.set(key, new Uint8Array(spriteTileBytes))
  }
  const cleanOrbit = rasterizeOrbitRing128()
  const cleanFragments = rasterizeDustFragments()

  const orbitVram = new Uint8Array(spriteTileBytes)
  const fragmentVram = new Uint8Array(fragmentBankBytes)

  const fragmentSurface = createSurface(fragmentCount * tileSize, tileSize)
  const palette = new Uint32Array(16)
  const fragmentPalette = new Uint32Array(16)
  buildTintedPalette('#dffbff', '#22d3ee', fragmentPalette)

  const decodeCache = new Map<string, ChrSurface>()
  const animatedImages = new Map<TimelineAnimatedSpriteId, HTMLImageElement>()
  let vramEpoch = 0
  const cacheEpoch = new Map<string, number>()

  let lastFaultTick: number | null = -1
  let lastSettings: PortalChrFaultSettings = defaultPortalChrFaultSettings
  let lastBoostBucket = -1
  let currentBoostIntensity = 0

  function getAnimatedStrip(
    id: TimelineAnimatedSpriteId,
  ): HTMLImageElement | null {
    if (typeof Image === 'undefined') return null
    let img = animatedImages.get(id)
    if (!img) {
      const meta = TIMELINE_ANIMATED_SPRITES[id]
      img = new Image()
      img.decoding = 'async'
      if (onSpriteLoad) {
        img.addEventListener('load', onSpriteLoad, { once: true })
      }
      img.src = url(meta.src)
      animatedImages.set(id, img)
    }
    return img.complete && img.naturalWidth > 0 ? img : null
  }

  function updateVram(
    faultTick: number | null,
    settings: PortalChrFaultSettings,
    boostIntensity: number,
  ) {
    currentBoostIntensity = boostIntensity
    const boostBucket = Math.round(boostIntensity * 4)
    if (
      faultTick === lastFaultTick &&
      settings === lastSettings &&
      boostBucket === lastBoostBucket
    ) {
      return
    }
    lastFaultTick = faultTick
    lastSettings = settings
    lastBoostBucket = boostBucket
    vramEpoch += 1

    const corrupt =
      faultTick !== null &&
      (settings.addressRows > 0 ||
        settings.bitplaneRows > 0 ||
        boostIntensity > 0.25)

    CHR_FALLBACK_KEYS.forEach((key, idx) => {
      const clean = cleanSprites.get(key)
      const vram = spriteVrams.get(key)
      if (!clean || !vram) return
      vram.set(clean)
      if (key === 'player-ship') return
      const extraCorruption =
        key === 'redacted' ? Math.max(boostIntensity, 0.85) : boostIntensity
      if (corrupt || (faultTick !== null && key === 'redacted')) {
        applyTileFault(
          clean,
          vram,
          tilesPerEdge,
          tilesPerEdge,
          (faultTick ?? 0) + idx * 7,
          settings,
          extraCorruption,
        )
      }
    })

    orbitVram.set(cleanOrbit)
    if (
      corrupt &&
      (settings.addressRows > 6 ||
        settings.bitplaneRows > 6 ||
        boostIntensity > 0.55)
    ) {
      applyTileFault(
        cleanOrbit,
        orbitVram,
        tilesPerEdge,
        tilesPerEdge,
        (faultTick ?? 0) + 19,
        settings,
        boostIntensity * 0.5,
      )
    }

    fragmentVram.set(cleanFragments)
    if (corrupt && settings.bitplaneRows > 0) {
      applyTileFault(
        cleanFragments,
        fragmentVram,
        fragmentCount,
        1,
        (faultTick ?? 0) + 31,
        settings,
        boostIntensity,
      )
    }

    decodeTiles(
      fragmentVram,
      fragmentPalette,
      fragmentSurface.image,
      fragmentSurface.output,
    )
    fragmentSurface.context.putImageData(fragmentSurface.image, 0, 0)
  }

  function getCachedSurface(cacheKey: string): ChrSurface {
    let surface = decodeCache.get(cacheKey)
    if (!surface) {
      if (decodeCache.size >= maxDecodeCacheEntries) {
        const oldestKey = decodeCache.keys().next().value
        if (oldestKey) {
          decodeCache.delete(oldestKey)
          cacheEpoch.delete(oldestKey)
        }
      }
      surface = createSurface(spriteSize, spriteSize)
      decodeCache.set(cacheKey, surface)
    }
    return surface
  }

  function decodeBody(
    kind: TimelineChrSpriteKey,
    coreHex: string,
    glowHex: string,
  ): HTMLCanvasElement {
    const resolvedKey =
      kind === 'player-ship' || kind === 'redacted' ? kind : 'fallback-orb'
    const cacheKey = `b:${resolvedKey}:${coreHex}:${glowHex}`
    const surface = getCachedSurface(cacheKey)
    if (cacheEpoch.get(cacheKey) !== vramEpoch) {
      buildTintedPalette(coreHex, glowHex, palette, resolvedKey === 'redacted')
      const vram = spriteVrams.get(resolvedKey)
      if (vram) {
        decodeTiles(vram, palette, surface.image, surface.output)
        surface.context.putImageData(surface.image, 0, 0)
      }
      cacheEpoch.set(cacheKey, vramEpoch)
    }
    return surface.canvas
  }

  function decodeOrbit(glowHex: string): HTMLCanvasElement {
    const cacheKey = `o:${glowHex}`
    const surface = getCachedSurface(cacheKey)
    if (cacheEpoch.get(cacheKey) !== vramEpoch) {
      buildTintedPalette(glowHex, glowHex, palette)
      decodeTiles(orbitVram, palette, surface.image, surface.output)
      surface.context.putImageData(surface.image, 0, 0)
      cacheEpoch.set(cacheKey, vramEpoch)
    }
    return surface.canvas
  }

  function drawAnimatedSprite(
    ctx: CanvasRenderingContext2D,
    spriteId: TimelineAnimatedSpriteId,
    sizePx: number,
    animationTime: number,
    phase = 0,
    options?: { allowGlitch?: boolean },
  ): boolean {
    const img = getAnimatedStrip(spriteId)
    if (!img) return false

    const meta = TIMELINE_ANIMATED_SPRITES[spriteId]
    const frameIndex =
      ((Math.floor(animationTime * meta.fps + phase) % meta.frames) +
        meta.frames) %
      meta.frames
    const srcX = frameIndex * meta.frameSize
    const drawSize = Math.round(sizePx * (meta.scaleBoost ?? 1))
    const half = Math.round(-drawSize / 2)

    const prevSmooth = ctx.imageSmoothingEnabled
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(
      img,
      srcX,
      0,
      meta.frameSize,
      meta.frameSize,
      half,
      half,
      drawSize,
      drawSize,
    )

    // Subtle CHR scanline glitch slices when navbar fault sliders or horror corruption are elevated
    const faultLevel = Math.max(
      lastSettings.addressRows,
      lastSettings.bitplaneRows,
    )
    if (
      options?.allowGlitch !== false &&
      lastFaultTick !== null &&
      (faultLevel > 4 || currentBoostIntensity > 0.45)
    ) {
      const slices = faultLevel > 10 ? 3 : 1
      const tick = lastFaultTick + Math.round(phase * 13)
      for (let s = 0; s < slices; s++) {
        const bandFrac = (((tick * 17 + s * 43) % 76) + 12) / 100
        const bandH = Math.max(4, Math.round(meta.frameSize * 0.07))
        const srcY = Math.round(bandFrac * (meta.frameSize - bandH))
        const dstY = Math.round(half + bandFrac * drawSize)
        const dstH = Math.max(
          2,
          Math.round((bandH / meta.frameSize) * drawSize),
        )
        const shiftX =
          ((tick + s * 7) % 2 === 0 ? 1 : -1) *
          Math.max(2, Math.round(drawSize * 0.035))
        ctx.drawImage(
          img,
          srcX,
          srcY,
          meta.frameSize,
          bandH,
          half + shiftX,
          dstY,
          drawSize,
          dstH,
        )
      }
    }

    ctx.imageSmoothingEnabled = prevSmooth
    return true
  }

  function preloadSprites(ids: readonly TimelineAnimatedSpriteId[]) {
    for (const id of ids) {
      getAnimatedStrip(id)
    }
  }

  return {
    spriteSize,
    tileSize,
    fragmentCount,
    fragmentsCanvas: fragmentSurface.canvas,
    updateVram,
    decodeBody,
    decodeOrbit,
    drawAnimatedSprite,
    preloadSprites,
  }
}
