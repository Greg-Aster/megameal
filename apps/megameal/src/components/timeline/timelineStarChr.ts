import {
  type PortalChrFaultSettings,
  defaultPortalChrFaultSettings,
  portalChrTileRows,
} from '../home/homeIntroChrSettings'
import type { TimelineBodyType } from './timelineSpacetimeGraph'

export type TimelineStarTextureVariant = 0 | 1 | 2 | 3
export type TimelineChrSpriteKey = TimelineBodyType

export const timelineStarTextureVariantCount = 4

const tileSize = 8
// Doubled resolution: 64x64 pixel sprites (8x8 grid of 8x8 4-bitplane CHR tiles)
const spriteSize = 64
const tilesPerEdge = spriteSize / tileSize
const planes = 4
const tileBytes = tileSize * planes
const spriteTileBytes = tilesPerEdge * tilesPerEdge * tileBytes
const fragmentCount = 8
const fragmentBankBytes = fragmentCount * tileBytes
const maxDecodeCacheEntries = 64

const SPRITE_KEYS: readonly TimelineChrSpriteKey[] = [
  'singularity',
  'planet',
  'nebula',
  'black-hole',
  'citadel',
  'derelict',
  'beacon',
  'redacted',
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
  darkVoid = false,
): void {
  const [cr, cg, cb] = parseHexRgb(coreHex)
  const [gr, gg, gb] = parseHexRgb(glowHex)
  out[0] = 0
  out[1] = packRgba(gr, gg, gb, 58)
  out[2] = packRgba(
    mixChannel(gr, cr, 0.25),
    mixChannel(gg, cg, 0.25),
    mixChannel(gb, cb, 0.25),
    152,
  )
  out[3] = packRgba(
    mixChannel(gr, cr, 0.55),
    mixChannel(gg, cg, 0.55),
    mixChannel(gb, cb, 0.55),
    210,
  )
  out[4] = packRgba(cr, cg, cb, 245)
  out[5] = packRgba(
    mixChannel(cr, 255, 0.65),
    mixChannel(cg, 255, 0.65),
    mixChannel(cb, 255, 0.65),
    255,
  )
  out[6] = darkVoid
    ? packRgba(10, 8, 18, 255)
    : packRgba(
        mixChannel(gr, 255, 0.35),
        mixChannel(gg, 255, 0.35),
        mixChannel(gb, 255, 0.35),
        180,
      )
  out[7] = packRgba(255, 255, 255, 255)
  for (let i = 8; i < 16; i++) {
    const base = out[i - 8]
    const a = (base >>> 24) & 0xff
    if (a === 0) {
      out[i] = packRgba(gr, gg, gb, 118)
    } else {
      const r = (base & 0xff) ^ 0x55
      const g = ((base >>> 8) & 0xff) ^ 0x33
      const b = ((base >>> 16) & 0xff) ^ 0xaa
      out[i] = packRgba(r, g, b, Math.min(255, a + 45))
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

function rasterizeSprite64(kind: TimelineChrSpriteKey): Uint8Array {
  const indices = new Uint8Array(spriteSize * spriteSize)
  const center = spriteSize / 2 - 0.5

  for (let y = 0; y < spriteSize; y++) {
    for (let x = 0; x < spriteSize; x++) {
      const dx = x - center
      const dy = y - center
      const dist = Math.hypot(dx, dy)
      const angle = Math.atan2(dy, dx)
      const bayer = ((x & 1) ^ (y & 1)) * 0.5
      let colorIndex = 0

      if (kind === 'planet') {
        // High-detail 64x64 ringed planet with atmospheric bands, craters & specular rim
        const ringY = dy * 2.75 + dx * 0.58
        const ringDist = Math.hypot(dx, ringY)
        const onRing =
          ringDist > 22.5 && ringDist < 30.2 && Math.abs(ringDist - 26.2) > 0.9
        if (dist <= 18.5) {
          const light = dx * -0.58 + dy * -0.42
          const band =
            Math.sin(dy * 0.45 + Math.sin(dx * 0.22) * 1.1) +
            Math.cos(dx * 0.35 - dy * 0.25) * 0.35
          const crater =
            Math.hypot(dx + 5.5, dy - 3.5) < 3.4 ||
            Math.hypot(dx - 4.2, dy + 6.2) < 2.5
          if (light > 6.5) colorIndex = band > 0 ? 5 : 4
          else if (light > -1.5) colorIndex = crater ? 3 : band > 0.15 ? 4 : 3
          else if (light > -8.5) colorIndex = light + bayer * 3 > -5 ? 2 : 6
          else colorIndex = 6
          // Crisp lit atmospheric crescent rim
          if (dist > 16.8 && light > -3.5) colorIndex = light > 4 ? 7 : 5
        } else if (dist < 22.2) {
          colorIndex = 1
        }
        if (onRing && (dy > 0 || dist > 18.5)) {
          colorIndex = ringDist > 27.5 ? 5 : ringDist > 24.5 ? 4 : 3
        }
      } else if (kind === 'black-hole') {
        // High-detail 64x64 event horizon + swirling skewed accretion disk + relativistic halo
        const diskY = dy * 3.1 - dx * 0.42
        const diskDist = Math.hypot(dx, diskY)
        const swirl = Math.sin(angle * 4 + diskDist * 0.45)
        if (dist <= 11.2) {
          colorIndex = 6
        } else if (dist <= 13.8) {
          colorIndex = dist < 12.6 ? 7 : 5
        } else if (diskDist >= 13.5 && diskDist <= 30.5) {
          if (diskDist < 18.5) colorIndex = swirl > -0.2 ? 5 : 4
          else if (diskDist < 24.5) colorIndex = swirl > 0 ? 4 : 3
          else colorIndex = 2
        } else if (dist < 23.5) {
          colorIndex = 1
        }
      } else if (kind === 'nebula') {
        const c1 = Math.hypot(dx + 7.5, dy + 4.2)
        const c2 = Math.hypot(dx - 8.2, dy - 5.1)
        const c3 = Math.hypot(dx - 2, dy + 9.2)
        const c4 = Math.hypot(dx + 3.5, dy - 8.5)
        const density =
          Math.max(0, 1 - c1 / 23) +
          Math.max(0, 1 - c2 / 21) +
          Math.max(0, 1 - c3 / 18) +
          Math.max(0, 1 - c4 / 17)
        const dither = bayer * 0.35
        if (c1 < 2.8 || c2 < 2.4) colorIndex = 7
        else if (density + dither > 1.65) colorIndex = 5
        else if (density + dither > 1.15) colorIndex = 4
        else if (density + dither > 0.78) colorIndex = 3
        else if (density + dither > 0.44) colorIndex = 2
        else if (density + dither > 0.22) colorIndex = 1
      } else if (kind === 'citadel') {
        const ax = Math.abs(dx)
        const inSpire =
          ax < Math.max(2, 13 - Math.abs(dy) * 0.44) && Math.abs(dy) < 27
        const inCrown = Math.abs(dy + 7) < 4.4 && ax < 23
        const inMidDeck = Math.abs(dy - 4) < 3 && ax < 18.5
        const inLower = Math.abs(dy - 14) < 2.2 && ax < 12
        if (inSpire || inCrown || inMidDeck || inLower) {
          const windowRow = Math.floor(y) % 3 === 0 && Math.floor(x) % 2 === 0
          if (ax < 2.2) colorIndex = 7
          else if (windowRow) colorIndex = 5
          else colorIndex = dx < 0 ? 4 : 3
        } else if (dist < 28) {
          colorIndex = 1
        }
      } else if (kind === 'derelict') {
        const rx = dx * 0.86 - dy * 0.5
        const ry = dx * 0.5 + dy * 0.86
        const hull = Math.abs(rx) < 20 && Math.abs(ry) < 8.5
        const breach = Math.abs(rx - 3) < 2.8 && ry > -2
        const rib = Math.abs(rx + 12) < 1.8 && Math.abs(ry) < 22
        const dish = Math.hypot(rx - 14, ry + 7) < 4.2
        if ((hull && !breach) || rib || dish) {
          if (Math.abs(ry) < 1.6) colorIndex = 5
          else if ((Math.floor(x) + Math.floor(y)) % 3 === 0) colorIndex = 4
          else colorIndex = ry > 2 ? 2 : 3
        } else if (dist < 24) {
          colorIndex = 1
        }
      } else if (kind === 'beacon') {
        const manhattan = Math.abs(dx) + Math.abs(dy)
        if (manhattan <= 7.5) colorIndex = 7
        else if (manhattan <= 13.5) colorIndex = 4
        else if (
          (Math.abs(dx) < 1.4 || Math.abs(dy) < 1.4) &&
          dist < 28 &&
          Math.floor(dist) % 3 !== 0
        ) {
          colorIndex = 5
        } else if (Math.abs(dist - 21) < 1.4) {
          colorIndex = 3
        } else if (Math.abs(dist - 26) < 1.1) {
          colorIndex = 2
        }
      } else if (kind === 'redacted') {
        const ax = Math.abs(dx)
        const ay = Math.abs(dy)
        const inBox = ax <= 22 && ay <= 22
        const border = inBox && (ax >= 18.5 || ay >= 18.5)
        const innerFrame =
          inBox && (Math.abs(ax - 13) < 1.3 || Math.abs(ay - 13) < 1.3)
        const diag = inBox && Math.abs(ax - ay) <= 2.4
        const scan = Math.floor(y) % 2 === 0
        if (border || diag) colorIndex = scan ? 7 : 5
        else if (innerFrame) colorIndex = 4
        else if (inBox) colorIndex = scan ? 6 : 2
        else if (
          ax <= 27 &&
          ay <= 27 &&
          (Math.floor(x) + Math.floor(y)) % 4 === 0
        ) {
          colorIndex = 3
        }
      } else {
        // 'singularity' — 64x64 radiant multi-spike star bloom
        if (dist <= 4.6) colorIndex = 7
        else if (dist <= 8.2) colorIndex = 5
        else if (dist <= 12.8) colorIndex = 3
        else if (dist <= 18.5) colorIndex = 2
        else if (dist <= 27.5) colorIndex = 1
        if (dist > 3 && dist <= 29.5) {
          const sector = (Math.PI * 2) / 6
          const rel = (((angle % sector) + sector) % sector) / sector
          const spike = Math.min(rel, 1 - rel) * dist * sector
          if (spike < 1.25) {
            colorIndex = Math.max(colorIndex, dist < 14 ? 7 : dist < 22 ? 5 : 4)
          }
        }
      }

      indices[y * spriteSize + x] = colorIndex
    }
  }

  return encodeIndicesToTiles(indices, spriteSize, spriteSize)
}

function rasterizeOrbitRing64(): Uint8Array {
  const indices = new Uint8Array(spriteSize * spriteSize)
  const center = spriteSize / 2 - 0.5

  for (let y = 0; y < spriteSize; y++) {
    for (let x = 0; x < spriteSize; x++) {
      const dx = x - center
      const dy = y - center
      const dist = Math.hypot(dx, dy)
      const angle = Math.atan2(dy, dx)
      let colorIndex = 0

      if (Math.abs(dist - 26.2) < 1.3) {
        const dash = Math.floor(((angle + Math.PI) / (Math.PI * 2)) * 20)
        if (dash % 2 === 0) colorIndex = 4
      } else if (Math.abs(dist - 18.2) < 0.9) {
        colorIndex = 2
      } else if (dist > 22 && dist < 29.5) {
        colorIndex = 1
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
  const boostRows = boostIntensity > 0.2 ? Math.round(boostIntensity * 3) : 0
  const effectiveAddressRows = Math.min(
    rows,
    Math.round(((settings.addressRows + boostRows) * rows) / portalChrTileRows),
  )
  const effectiveBitplaneRows = Math.min(
    rows,
    Math.round(
      ((settings.bitplaneRows + boostRows) * rows) / portalChrTileRows,
    ),
  )
  if (effectiveAddressRows === 0 && effectiveBitplaneRows === 0) return

  const firstRow = (tick * 3) % Math.max(1, rows)
  const pin = tileBytes << (tick % 3)
  const fault = tick % 3

  if (effectiveAddressRows > 0 && (fault !== 2 || custom || boostRows > 0)) {
    const start =
      Math.min(firstRow, Math.max(0, rows - effectiveAddressRows)) * rowBytes
    const end = Math.min(vram.length, start + effectiveAddressRows * rowBytes)
    for (let address = start; address < end; address++) {
      const shorted = fault === 0 ? address & ~pin : address | pin
      vram[address] = clean[shorted % clean.length] ?? 0
    }
  }

  if (effectiveBitplaneRows > 0 && (fault === 2 || custom || boostRows > 0)) {
    const start =
      Math.min(firstRow, Math.max(0, rows - effectiveBitplaneRows)) * rowBytes
    const end = Math.min(vram.length, start + effectiveBitplaneRows * rowBytes)
    const plane = (tick % 4) * tileSize
    const mask = tick % 2 ? 0xff : 0x5a
    for (let address = start; address < end; address += tileBytes) {
      for (let row = 0; row < tileSize; row += 2) {
        vram[address + plane + row] ^= mask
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
    cleanSprites.set(key, rasterizeSprite64(key))
    spriteVrams.set(key, new Uint8Array(spriteTileBytes))
  }
  const cleanOrbit = rasterizeOrbitRing64()
  const cleanFragments = rasterizeDustFragments()

  const orbitVram = new Uint8Array(spriteTileBytes)
  const fragmentVram = new Uint8Array(fragmentBankBytes)

  const fragmentSurface = createSurface(fragmentCount * tileSize, tileSize)
  const palette = new Uint32Array(16)
  const fragmentPalette = new Uint32Array(16)
  buildTintedPalette('#dffbff', '#22d3ee', fragmentPalette)

  // Per-fault-tick decoded 64x64 sprite cache so 60+ sprites/frame stay effortless 60fps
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
        boostIntensity > 0.2)

    SPRITE_KEYS.forEach((key, idx) => {
      const clean = cleanSprites.get(key)
      const vram = spriteVrams.get(key)
      if (!clean || !vram) return
      vram.set(clean)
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
    if (corrupt) {
      applyTileFault(
        cleanOrbit,
        orbitVram,
        tilesPerEdge,
        tilesPerEdge,
        (faultTick ?? 0) + 19,
        settings,
        boostIntensity,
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
      const darkVoid =
        kind === 'black-hole' || kind === 'planet' || kind === 'redacted'
      buildTintedPalette(coreHex, glowHex, palette, darkVoid)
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
