import {
  type PortalChrFaultSettings,
  defaultPortalChrFaultSettings,
  portalChrTileRows,
} from '../home/homeIntroChrSettings'
import type { TimelineBodyType } from './timelineSpacetimeGraph'

export type TimelineStarTextureVariant = 0 | 1 | 2 | 3
export type TimelineChrSpriteKey = TimelineBodyType | 'player-ship'

export const timelineStarTextureVariantCount = 4

const tileSize = 8
// High-resolution 128x128 2D CHR sprites (16x16 grid of 8x8 4-bitplane tiles)
// so colossal planets, brown dwarfs, and lurking space horrors render huge & crisp!
const spriteSize = 128
const tilesPerEdge = spriteSize / tileSize
const planes = 4
const tileBytes = tileSize * planes
const spriteTileBytes = tilesPerEdge * tilesPerEdge * tileBytes
const fragmentCount = 8
const fragmentBankBytes = fragmentCount * tileBytes
const maxDecodeCacheEntries = 56

const SPRITE_KEYS: readonly TimelineChrSpriteKey[] = [
  'singularity',
  'planet',
  'planet-giant',
  'brown-dwarf',
  'nebula',
  'black-hole',
  'citadel',
  'derelict',
  'beacon',
  'redacted',
  'leviathan',
  'void-tentacle',
  'spiral-rift',
  'player-ship',
]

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
      // Keep transparent background pixels clear so byte faults never bloom into huge boxes outside the planet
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

function rasterizeSprite128(kind: TimelineChrSpriteKey): Uint8Array {
  const indices = new Uint8Array(spriteSize * spriteSize)
  const center = spriteSize / 2 - 0.5

  for (let y = 0; y < spriteSize; y++) {
    for (let x = 0; x < spriteSize; x++) {
      const dx = x - center
      const dy = y - center
      const dist = Math.hypot(dx, dy)
      const angle = Math.atan2(dy, dx)
      const bayer = ((x & 1) ^ (y & 1)) * 0.5 + ((x >> 1) & 1) * 0.25
      let colorIndex = 0

      if (kind === 'brown-dwarf') {
        // Colossal brooding Brown Dwarf: heavy dark mass, turbulent storms & dim ember cracks
        const rWorld = 48
        if (dist <= rWorld) {
          const nx = dx / rWorld
          const ny = dy / rWorld
          const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny))
          const light = nx * -0.62 + ny * -0.35 + nz * 0.52
          const warp = Math.sin(nx * 5.2 + ny * 3.1) * 2.8
          const band = Math.sin((dy + warp) * 0.28) + Math.cos(dx * 0.14) * 0.4
          const stormSpot = Math.hypot((dx + 14) * 0.7, (dy - 8) * 1.2) < 9.5
          // Faint thermal fissures glowing in the night side
          const thermalCrack =
            light < -0.05 &&
            Math.abs(Math.sin(dx * 0.24 + Math.cos(dy * 0.19) * 2.2)) < 0.09
          if (thermalCrack) {
            colorIndex = 4
          } else if (stormSpot && light > -0.1) {
            colorIndex = dist < 44 ? 5 : 4
          } else if (light > 0.52) {
            colorIndex = band > 0.1 ? 5 : 4
          } else if (light > 0.18) {
            colorIndex = band > 0 ? 4 : 3
          } else if (light > -0.14) {
            colorIndex = light + bayer * 0.28 > 0.02 ? 3 : 2
          } else if (light > -0.36) {
            colorIndex = light + bayer * 0.22 > -0.25 ? 2 : 6
          } else {
            colorIndex = 6 // vast pitch-dark night hemisphere
          }
          // Subtle crimson/amber atmospheric limb
          if (dist > rWorld - 2.2 && light > -0.15) colorIndex = 5
        } else if (Math.abs(dist - 55) < 1.1 && (x + y) % 3 === 0) {
          // Subtle gravitational lensing arc around brown dwarf (Silent Ones lore!)
          colorIndex = 1
        }
      } else if (kind === 'planet-giant' || kind === 'planet') {
        const hasRing = kind === 'planet-giant'
        const rWorld = hasRing ? 38 : 44
        const ringY = dy * 2.9 + dx * 0.56
        const ringDist = Math.hypot(dx, ringY)
        const onRing =
          hasRing &&
          ringDist > 45 &&
          ringDist < 61 &&
          Math.abs(ringDist - 53.5) > 1.8

        if (dist <= rWorld) {
          const nx = dx / rWorld
          const ny = dy / rWorld
          const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny))
          const light = nx * -0.58 + ny * -0.4 + nz * 0.62
          const continent =
            Math.sin(nx * 4.4 + 0.8) * Math.cos(ny * 4.1 - 0.5) +
            Math.sin((nx + ny) * 7.2) * 0.35
          if (light > 0.62) {
            colorIndex = continent > 0.15 ? 5 : 4
          } else if (light > 0.22) {
            colorIndex = continent > 0.05 ? 4 : 3
          } else if (light > -0.15) {
            colorIndex = light + bayer * 0.25 > 0.02 ? 3 : 2
          } else {
            colorIndex = 6
          }
          if (dist > rWorld - 2.2 && light > -0.2) {
            colorIndex = light > 0.4 ? 7 : 5
          }
        } else if (dist < rWorld + 4) {
          colorIndex = 1
        }
        if (onRing && (dy > 0 || dist > rWorld)) {
          colorIndex = ringDist > 56 ? 5 : ringDist > 50 ? 4 : 3
        }
      } else if (kind === 'leviathan') {
        // Colossal Deep-Space Horror: serpentine silhouette, glowing eyes & abyssal maw tendrils
        const spineY = Math.sin(dx * 0.085) * 14 - 4
        const bodyThick = Math.max(0, 22 - Math.abs(dx + 6) * 0.36)
        const dySpine = dy - spineY
        const inCarapace = Math.abs(dx) < 54 && Math.abs(dySpine) < bodyThick
        // Jagged dorsal spines
        const dorsal =
          dySpine < -bodyThick + 4 &&
          dySpine > -bodyThick - 11 &&
          Math.abs(((dx + 64) % 14) - 7) < 3.2 &&
          Math.abs(dx) < 46
        // Trailing abyssal tendrils hanging into the dark below
        const tendrilWave = Math.sin(dy * 0.18 + dx * 0.1) * 4
        const inTendril =
          dy > spineY + bodyThick * 0.6 &&
          dy < 58 &&
          Math.abs(((dx + tendrilWave + 64) % 15) - 7.5) <
            Math.max(0.8, 3.2 - (dy - spineY) * 0.045) &&
          Math.abs(dx) < 42

        // Cluster of staring bioluminescent eyes near the head (left-front)
        const eye1 = Math.hypot(dx + 24, dySpine + 3) < 3.4
        const eye2 = Math.hypot(dx + 15, dySpine - 4) < 2.6
        const eye3 = Math.hypot(dx + 31, dySpine - 5) < 2.3
        const eye4 = Math.hypot(dx + 18, dySpine + 6) < 2.1

        if (eye1 || eye2 || eye3 || eye4) {
          colorIndex = 7
        } else if (inCarapace || dorsal) {
          const rim = Math.abs(dySpine) > bodyThick - 3.2 || dorsal
          if (rim && dySpine < 0) colorIndex = 4
          else if ((x + y) % 3 === 0 && dySpine < 0) colorIndex = 2
          else colorIndex = 6 // brooding near-black horror silhouette
        } else if (inTendril) {
          colorIndex = y % 4 === 0 ? 4 : 2
        } else if (
          Math.abs(dx) < 56 &&
          Math.abs(dySpine) < bodyThick + 6 &&
          bayer > 0.55
        ) {
          colorIndex = 1
        }
      } else if (kind === 'void-tentacle') {
        // Colossal writhing Eldritch Tentacle curling out of a dark dimensional tear
        const tNorm = y / spriteSize // 0 at tip (top), 1 at base (bottom)
        const sway = Math.sin(tNorm * Math.PI * 2.4) * (24 * (1 - tNorm * 0.35))
        const halfWidth = 2.2 + Math.pow(tNorm, 1.15) * 19
        const dxCurve = dx - sway
        // Dimensional rift pool at base
        const riftDist = Math.hypot(dx * 0.65, (dy - 52) * 2.4)
        if (riftDist < 32 && dy > 42) {
          colorIndex = riftDist < 16 ? 6 : riftDist < 24 ? 5 : 3
        } else if (y > 8 && y < 118 && Math.abs(dxCurve) <= halfWidth) {
          const sucker =
            dxCurve > halfWidth * 0.35 &&
            Math.abs((y % 11) - 5.5) < 2.8 &&
            tNorm > 0.18
          if (sucker) colorIndex = 7
          else if (dxCurve < -halfWidth * 0.45) colorIndex = 6
          else if (dxCurve < 0) colorIndex = 2
          else if (dxCurve < halfWidth * 0.6) colorIndex = 4
          else colorIndex = 5
        } else if (
          y > 8 &&
          y < 118 &&
          Math.abs(dxCurve) <= halfWidth + 3.5 &&
          bayer > 0.5
        ) {
          colorIndex = 1
        }
      } else if (kind === 'spiral-rift') {
        // Swirling 2D spacetime wormhole portal
        const arm = angle * 3 + dist * 0.19
        const spiral = Math.sin(arm)
        if (dist < 10) colorIndex = 6
        else if (dist < 14) colorIndex = 7
        else if (dist < 56 && spiral > 0.35 - (1 - dist / 56) * 0.4) {
          colorIndex = dist < 26 ? 5 : dist < 40 ? 4 : 2
        } else if (dist < 52 && bayer > 0.55) {
          colorIndex = 1
        }
      } else if (kind === 'black-hole') {
        const diskY = dy * 3.2 - dx * 0.42
        const diskDist = Math.hypot(dx, diskY)
        const swirl = Math.sin(angle * 5 + diskDist * 0.25)
        if (dist <= 22) colorIndex = 6
        else if (dist <= 26.5) colorIndex = dist < 24.5 ? 7 : 5
        else if (diskDist >= 26 && diskDist <= 61) {
          if (diskDist < 36) colorIndex = swirl > -0.2 ? 5 : 4
          else if (diskDist < 48) colorIndex = swirl > 0 ? 4 : 3
          else colorIndex = 2
        } else if (dist < 44) colorIndex = 1
      } else if (kind === 'nebula') {
        const c1 = Math.hypot(dx + 15, dy + 8)
        const c2 = Math.hypot(dx - 16, dy - 10)
        const c3 = Math.hypot(dx - 4, dy + 18)
        const c4 = Math.hypot(dx + 9, dy - 17)
        const density =
          Math.max(0, 1 - c1 / 46) +
          Math.max(0, 1 - c2 / 42) +
          Math.max(0, 1 - c3 / 36) +
          Math.max(0, 1 - c4 / 34)
        const dither = bayer * 0.35
        if (c1 < 4.5 || c2 < 3.8) colorIndex = 7
        else if (density + dither > 1.65) colorIndex = 5
        else if (density + dither > 1.15) colorIndex = 4
        else if (density + dither > 0.78) colorIndex = 3
        else if (density + dither > 0.44) colorIndex = 2
        else if (density + dither > 0.22) colorIndex = 1
      } else if (kind === 'citadel') {
        const ax = Math.abs(dx)
        const inSpire =
          ax < Math.max(3.5, 25 - Math.abs(dy) * 0.44) && Math.abs(dy) < 54
        const inCrown = Math.abs(dy + 14) < 8.5 && ax < 46
        const inMidDeck = Math.abs(dy - 8) < 5.5 && ax < 37
        const inLower = Math.abs(dy - 28) < 4.2 && ax < 24
        if (inSpire || inCrown || inMidDeck || inLower) {
          const lit = Math.floor(y) % 4 === 0 && Math.floor(x) % 3 === 0
          if (ax < 3.5) colorIndex = 7
          else if (lit) colorIndex = 5
          else colorIndex = dx < 0 ? 4 : 6
        } else if (dist < 54 && bayer > 0.6) {
          colorIndex = 1
        }
      } else if (kind === 'derelict') {
        const rx = dx * 0.86 - dy * 0.5
        const ry = dx * 0.5 + dy * 0.86
        const hull = Math.abs(rx) < 40 && Math.abs(ry) < 16
        const breach = Math.abs(rx - 6) < 5.5 && ry > -4
        const rib = Math.abs(rx + 24) < 3.2 && Math.abs(ry) < 42
        if ((hull && !breach) || rib) {
          if (Math.abs(ry) < 2.8) colorIndex = 5
          else if ((x + y) % 4 === 0) colorIndex = 4
          else colorIndex = ry > 3 ? 6 : 3
        }
      } else if (kind === 'beacon') {
        const manhattan = Math.abs(dx) + Math.abs(dy)
        if (manhattan <= 12) colorIndex = 7
        else if (manhattan <= 22) colorIndex = 4
        else if (
          (Math.abs(dx) < 2 || Math.abs(dy) < 2) &&
          dist < 52 &&
          Math.floor(dist) % 4 !== 0
        ) {
          colorIndex = 5
        } else if (Math.abs(dist - 36) < 2) {
          colorIndex = 3
        }
      } else if (kind === 'redacted') {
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
        // Crisp 16-bit 2D survey vessel facing right (+X), rotated dynamically to velocity!
        const ay = Math.abs(dy)
        const fuselage =
          dx > -24 && dx < 28 && ay < Math.max(2, 11 - (dx + 14) * 0.24)
        const wing = dx > -20 && dx < 6 && ay < 24 - (dx + 20) * 0.62
        const cockpitGlass = dx > 4 && dx < 18 && ay < 4.2
        if (cockpitGlass) colorIndex = 7
        else if (fuselage) colorIndex = dy < 0 ? 5 : 4
        else if (wing) colorIndex = ay > 18 ? 5 : 3
      } else {
        // 'singularity' — radiant multi-spike deep-space star
        if (dist <= 7.5) colorIndex = 7
        else if (dist <= 14) colorIndex = 5
        else if (dist <= 23) colorIndex = 3
        else if (dist <= 36) colorIndex = 2
        else if (dist <= 52) colorIndex = 1
        if (dist > 5 && dist <= 58) {
          const sector = (Math.PI * 2) / 6
          const rel = (((angle % sector) + sector) % sector) / sector
          const spike = Math.min(rel, 1 - rel) * dist * sector
          if (spike < 1.8) {
            colorIndex = Math.max(colorIndex, dist < 26 ? 7 : dist < 42 ? 5 : 4)
          }
        }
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
  // Keep byte glitches fine-grained relative to large planetary bodies while staying tunable via navbar sliders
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
            0.42 *
              Math.max(settings.addressRows, settings.bitplaneRows) /
              portalChrTileRows),
      ),
    ),
  )
  const startCol = (tick * 5) % Math.max(1, columns - sliceCols + 1)

  if (effectiveAddressRows > 0 && (fault !== 2 || custom || boostRows > 0)) {
    const startRow = Math.min(firstRow, Math.max(0, rows - effectiveAddressRows))
    for (let r = 0; r < effectiveAddressRows; r++) {
      const rowBase = (startRow + r) * rowBytes
      for (let c = 0; c < sliceCols; c++) {
        const tileAddr = rowBase + (startCol + c) * tileBytes
        // Corrupt only 2 scanlines inside each targeted tile for crisp micro-glitch seams
        const scanStart = ((tick + r + c) % 4) * 2
        for (let plane = 0; plane < planes; plane++) {
          for (let line = scanStart; line < Math.min(tileSize, scanStart + 2); line++) {
            const address = tileAddr + plane * tileSize + line
            const shorted = fault === 0 ? address & ~pin : address | pin
            vram[address] = clean[shorted % clean.length] ?? 0
          }
        }
      }
    }
  }

  if (effectiveBitplaneRows > 0 && (fault === 2 || custom || boostRows > 0)) {
    const startRow = Math.min(firstRow, Math.max(0, rows - effectiveBitplaneRows))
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

export function createTimelineChrBank() {
  const cleanSprites = new Map<TimelineChrSpriteKey, Uint8Array>()
  const spriteVrams = new Map<TimelineChrSpriteKey, Uint8Array>()
  for (const key of SPRITE_KEYS) {
    cleanSprites.set(key, rasterizeSprite128(key))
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
  let vramEpoch = 0
  const cacheEpoch = new Map<string, number>()

  let lastFaultTick: number | null = -1
  let lastSettings: PortalChrFaultSettings | undefined
  let lastBoostBucket = -1

  function updateVram(
    faultTick: number | null,
    settings: PortalChrFaultSettings,
    boostIntensity: number,
  ) {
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

    SPRITE_KEYS.forEach((key, idx) => {
      const clean = cleanSprites.get(key)
      const vram = spriteVrams.get(key)
      if (!clean || !vram) return
      vram.set(clean)
      if (key === 'player-ship') return
      const extraCorruption =
        key === 'redacted'
          ? Math.max(boostIntensity, 0.85)
          : key === 'leviathan' || key === 'void-tentacle'
            ? Math.max(boostIntensity, 0.48)
            : boostIntensity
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
    const cacheKey = `b:${kind}:${coreHex}:${glowHex}`
    const surface = getCachedSurface(cacheKey)
    if (cacheEpoch.get(cacheKey) !== vramEpoch) {
      const darkBody =
        kind === 'brown-dwarf' ||
        kind === 'planet-giant' ||
        kind === 'planet' ||
        kind === 'black-hole' ||
        kind === 'redacted' ||
        kind === 'leviathan' ||
        kind === 'void-tentacle' ||
        kind === 'citadel' ||
        kind === 'derelict'
      buildTintedPalette(coreHex, glowHex, palette, darkBody)
      const vram = spriteVrams.get(kind) ?? spriteVrams.get('singularity')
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

  return {
    spriteSize,
    tileSize,
    fragmentCount,
    fragmentsCanvas: fragmentSurface.canvas,
    updateVram,
    decodeBody,
    decodeOrbit,
  }
}
