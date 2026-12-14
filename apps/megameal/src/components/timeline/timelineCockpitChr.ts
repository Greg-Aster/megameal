import {
  type PortalChrFaultSettings,
  defaultPortalChrFaultSettings,
  portalChrTileRows,
} from '../home/homeIntroChrSettings'
import { STAGE_METADATA } from './timelineLevelMechanics'
import type { TimelineShipState } from './timelineShipFlight'
import {
  TIMELINE_BRANCH_COLORS,
  TIMELINE_REALMS,
  type TimelineSpacetimeGraph,
} from './timelineSpacetimeGraph'

export type CockpitLayoutMode =
  | 'desktop'
  | 'mobile-portrait'
  | 'mobile-landscape'

const tileSize = 8
const planes = 4
const tileBytes = tileSize * planes
const chromeTiles = 4
const chromeWidth = chromeTiles * tileSize

function packRgba(r: number, g: number, b: number, a: number): number {
  return (
    ((a & 0xff) << 24) | ((b & 0xff) << 16) | ((g & 0xff) << 8) | (r & 0xff)
  )
}

function rasterizeHudTicks(): Uint8Array {
  const patterns = [
    [
      '44444400',
      '45500000',
      '45000000',
      '40000000',
      '40000000',
      '40000000',
      '00000000',
      '00000000',
    ],
    [
      '00444444',
      '00000554',
      '00000054',
      '00000004',
      '00000004',
      '00000004',
      '00000000',
      '00000000',
    ],
    [
      '00000000',
      '00000000',
      '40000000',
      '40000000',
      '40000000',
      '45000000',
      '45500000',
      '44444400',
    ],
    [
      '00000000',
      '00000000',
      '00000004',
      '00000004',
      '00000004',
      '00000054',
      '00000554',
      '00444444',
    ],
  ]

  const vram = new Uint8Array(chromeTiles * tileBytes)
  for (let tile = 0; tile < chromeTiles; tile++) {
    const address = tile * tileBytes
    const pattern = patterns[tile]
    for (let y = 0; y < tileSize; y++) {
      for (let x = 0; x < tileSize; x++) {
        const idx = Number(pattern[y][x])
        const bit = 1 << (7 - x)
        for (let plane = 0; plane < planes; plane++) {
          if ((idx >> plane) & 1) {
            vram[address + plane * tileSize + y] |= bit
          }
        }
      }
    }
  }
  return vram
}

export type TimelineCockpitChr = ReturnType<typeof createTimelineCockpitChr>

export function createTimelineCockpitChr() {
  const cleanChrome = rasterizeHudTicks()
  const vram = new Uint8Array(cleanChrome.length)
  const canvas = document.createElement('canvas')
  canvas.width = chromeWidth
  canvas.height = tileSize
  const maybeContext = canvas.getContext('2d')
  if (!maybeContext)
    throw new Error('Could not initialize cockpit CHR surface.')
  const context: CanvasRenderingContext2D = maybeContext
  const image = context.createImageData(chromeWidth, tileSize)
  const output = new Uint32Array(image.data.buffer)

  const palette = new Uint32Array(16)
  palette[0] = 0
  palette[1] = packRgba(34, 211, 238, 120)
  palette[2] = packRgba(56, 189, 248, 175)
  palette[3] = packRgba(103, 232, 249, 220)
  palette[4] = packRgba(103, 232, 249, 240)
  palette[5] = packRgba(254, 240, 138, 255)
  for (let i = 8; i < 16; i++) {
    const base = palette[i - 8]
    const a = (base >>> 24) & 0xff
    if (a === 0) {
      palette[i] = packRgba(251, 113, 133, 95)
    } else {
      const r = ((base & 0xff) ^ 0x66) & 0xff
      const g = (((base >>> 8) & 0xff) ^ 0x22) & 0xff
      const b = (((base >>> 16) & 0xff) ^ 0xcc) & 0xff
      palette[i] = packRgba(r, g, b, 245)
    }
  }

  let lastTick: number | null = -1
  let lastBucket = -1
  let lastSettings: PortalChrFaultSettings | undefined

  function updateChrome(
    faultTick: number | null,
    settings: PortalChrFaultSettings,
    corruptionIntensity: number,
  ) {
    const bucket = Math.round(corruptionIntensity * 5)
    if (
      faultTick === lastTick &&
      bucket === lastBucket &&
      settings === lastSettings
    ) {
      return
    }
    lastTick = faultTick
    lastBucket = bucket
    lastSettings = settings
    vram.set(cleanChrome)

    const custom =
      settings.addressRows !== defaultPortalChrFaultSettings.addressRows ||
      settings.bitplaneRows !== defaultPortalChrFaultSettings.bitplaneRows
    if (
      faultTick !== null &&
      (corruptionIntensity > 0.32 || custom || settings.bitplaneRows > 4)
    ) {
      const faultTile = (faultTick * 3) % chromeTiles
      const addr = faultTile * tileBytes
      const plane = (faultTick % 4) * tileSize
      const pin = tileBytes << (faultTick % 2)
      const strength = Math.max(
        corruptionIntensity,
        settings.bitplaneRows / portalChrTileRows,
      )
      if (strength > 0.45) {
        for (let row = 0; row < tileSize; row += 2) {
          vram[addr + plane + row] ^= faultTick % 2 ? 0xaa : 0x55
        }
      }
      if (strength > 0.65) {
        for (let b = 0; b < tileBytes; b++) {
          vram[addr + b] = cleanChrome[(addr + b) ^ (pin & 0x1f)] ?? 0
        }
      }
    }

    for (let tile = 0; tile < chromeTiles; tile++) {
      const tileAddress = tile * tileBytes
      const left = tile * tileSize
      for (let row = 0; row < tileSize; row++) {
        const p0 = vram[tileAddress + row]
        const p1 = vram[tileAddress + tileSize + row]
        const p2 = vram[tileAddress + tileSize * 2 + row]
        const p3 = vram[tileAddress + tileSize * 3 + row]
        const dest = row * chromeWidth + left
        for (let x = 0; x < tileSize; x++) {
          const shift = 7 - x
          const idx =
            ((p0 >> shift) & 1) |
            (((p1 >> shift) & 1) << 1) |
            (((p2 >> shift) & 1) << 2) |
            (((p3 >> shift) & 1) << 3)
          output[dest + x] = palette[idx]
        }
      }
    }
    context.putImageData(image, 0, 0)
  }

  function paintCockpitChrome(
    ctx: CanvasRenderingContext2D,
    options: {
      width: number
      height: number
      layoutMode: CockpitLayoutMode
      ship: TimelineShipState
      graph: TimelineSpacetimeGraph
      isBoosting: boolean
      autopilotEnabled: boolean
      corruptionIntensity: number
      eraAccent: string
      tunedInRealm?: number
      totalInRealm?: number
      relicsInRealm?: number
      totalRelicsInRealm?: number
      gateCharge?: number
      shield?: number
      maxShield?: number
      speedBoostTimer?: number
    },
  ) {
    const {
      width,
      height,
      layoutMode,
      ship,
      graph,
      isBoosting,
      autopilotEnabled,
      corruptionIntensity,
      eraAccent,
      tunedInRealm = 0,
      totalInRealm = 0,
      relicsInRealm = 0,
      totalRelicsInRealm = 0,
      gateCharge = 0,
      shield = 100,
      maxShield = 100,
      speedBoostTimer = 0,
    } = options
    const cx = Math.round(width / 2)
    const cy = Math.round(height / 2)
    const isPortrait = layoutMode === 'mobile-portrait'
    const isLandscapeMobile = layoutMode === 'mobile-landscape'
    const realm = TIMELINE_REALMS[ship.currentRealmId]

    ctx.save()
    ctx.imageSmoothingEnabled = false

    // 1. Minimal open-canopy CHR corner brackets (mobile portrait only — desktop/landscape uses the full SNES cockpit bezel)
    const pad = isPortrait ? 10 : 14
    if (isPortrait) {
      const bracketSize = 12
      ctx.globalAlpha = 0.55
      ctx.drawImage(canvas, 0, 0, tileSize, tileSize, pad, pad, bracketSize, bracketSize)
      ctx.drawImage(canvas, tileSize, 0, tileSize, tileSize, width - pad - bracketSize, pad, bracketSize, bracketSize)
      ctx.drawImage(canvas, tileSize * 2, 0, tileSize, tileSize, pad, height - pad - bracketSize, bracketSize, bracketSize)
      ctx.drawImage(canvas, tileSize * 3, 0, tileSize, tileSize, width - pad - bracketSize, height - pad - bracketSize, bracketSize, bracketSize)
    }

    // 2. Minimal visual top instrument cluster: Signal Pips + Gate Crystal + Segmented Shield Gauge (no walls of text)
    const topHudY = isPortrait
      ? 52
      : isLandscapeMobile
        ? 16
        : Math.max(20, Math.round(height * 0.078))
    const requiredSignals = Math.max(1, Math.min(3, totalInRealm || 3))
    const pipSize = 6
    const pipGap = 4
    const pipsW = requiredSignals * pipSize + (requiredSignals - 1) * pipGap
    const gateW = 10
    const clusterW = pipsW + 8 + gateW
    let cursorX = cx - Math.round(clusterW * 0.5)

    for (let i = 0; i < requiredSignals; i++) {
      const lit = i < tunedInRealm
      ctx.globalAlpha = lit ? 0.96 : 0.42
      ctx.fillStyle = lit ? '#fde047' : 'rgba(5, 8, 20, 0.85)'
      ctx.fillRect(cursorX, topHudY, pipSize, pipSize)
      ctx.strokeStyle = lit ? '#fef08a' : '#67e8f9'
      ctx.lineWidth = 1
      ctx.strokeRect(cursorX + 0.5, topHudY + 0.5, pipSize - 1, pipSize - 1)
      cursorX += pipSize + pipGap
    }

    // Warp Gate Charge Diamond Crystal
    const gateCx = cursorX + 4 + Math.round(gateW * 0.5)
    const gateCy = topHudY + Math.round(pipSize * 0.5)
    const gateR = 5
    const gateReady = gateCharge >= 1
    ctx.globalAlpha = gateReady ? 0.98 : 0.65
    ctx.beginPath()
    ctx.moveTo(gateCx, gateCy - gateR)
    ctx.lineTo(gateCx + gateR, gateCy)
    ctx.lineTo(gateCx, gateCy + gateR)
    ctx.lineTo(gateCx - gateR, gateCy)
    ctx.closePath()
    ctx.fillStyle = gateReady
      ? '#fde047'
      : gateCharge > 0.05
        ? 'rgba(103, 232, 249, 0.5)'
        : 'rgba(5, 8, 20, 0.85)'
    ctx.fill()
    ctx.strokeStyle = gateReady ? '#fffbeb' : '#c084fc'
    ctx.lineWidth = 1.2
    ctx.stroke()

    // Clean segmented 16-bit Shield Gauge (no "SHD 100%" text)
    const shieldRatio = Math.max(0, Math.min(1, shield / Math.max(1, maxShield)))
    const segments = 8
    const segW = isPortrait ? 8 : 10
    const segGap = 2
    const barW = segments * segW + (segments - 1) * segGap
    const barH = 5
    const barX = cx - Math.round(barW * 0.5)
    const barY = topHudY + 12
    const shieldColor =
      shieldRatio > 0.55
        ? '#67e8f9'
        : shieldRatio > 0.3
          ? '#facc15'
          : '#fb7185'
    const litSegments = Math.ceil(shieldRatio * segments)
    for (let s = 0; s < segments; s++) {
      const sx = barX + s * (segW + segGap)
      const isLit = s < litSegments
      ctx.globalAlpha = isLit ? 0.92 : 0.25
      ctx.fillStyle = isLit ? shieldColor : 'rgba(5, 8, 20, 0.85)'
      ctx.fillRect(sx, barY, segW, barH)
      ctx.strokeStyle = shieldColor
      ctx.lineWidth = 0.75
      ctx.strokeRect(sx + 0.5, barY + 0.5, segW - 1, barH - 1)
    }

    // Visual golden Overdrive bar directly beneath shield when boosted (zero text)
    if (speedBoostTimer > 0.05) {
      const boostRatio = Math.min(1, speedBoostTimer / 4.5)
      ctx.globalAlpha = 0.9
      ctx.fillStyle = '#fde047'
      ctx.fillRect(barX, barY + barH + 3, Math.max(4, Math.round(barW * boostRatio)), 2)
    }
    ctx.textAlign = 'center'

    // 3. Subtle center reticle in Spiral Vortex mode only (in 2D modes, the tiny survey vessel sits at center)
    if (realm.sceneMode === 'spiral-vortex') {
      ctx.save()
      ctx.translate(cx, cy)
      ctx.rotate(-ship.roll * 0.7)
      ctx.globalAlpha = 0.36
      ctx.strokeStyle = isBoosting ? '#facc15' : '#67e8f9'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.arc(0, 0, 14, 0, Math.PI * 2)
      ctx.stroke()
      ctx.fillStyle = '#dffbff'
      ctx.fillRect(-1, -1, 2, 2)
      ctx.restore()
    }

    // 4. Deep-Space Long-Range Sensor Scope (seated inside right canopy window on desktop)
    const radarR = isPortrait ? 22 : isLandscapeMobile ? 20 : 30
    const radarX = isPortrait ? width - pad - radarR - 6 : Math.round(width * 0.925) - radarR
    const radarY = isPortrait ? 118 : isLandscapeMobile ? 84 : Math.round(height * 0.23)
    ctx.globalAlpha = 0.68
    ctx.fillStyle = 'rgba(4, 7, 16, 0.72)'
    ctx.beginPath()
    ctx.arc(radarX, radarY, radarR, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = eraAccent
    ctx.lineWidth = 1
    ctx.stroke()

    const scopeRange = realm.sceneMode === 'spiral-vortex' ? 9500 : 12000
    // Plot faint blips for distant stars, portals & lurking horrors in this realm
    for (const node of graph.nodes) {
      if (node.realmId !== ship.currentRealmId) continue
      const dx = node.worldPos[0] - ship.pos[0]
      const dy =
        realm.sceneMode === 'spiral-vortex'
          ? node.worldPos[2] - ship.pos[2]
          : -(node.worldPos[1] - ship.pos[1])
      const dist = Math.hypot(dx, dy)
      const clampedDist = Math.min(scopeRange, dist)
      const scale = dist > 1 ? clampedDist / dist : 0
      const px = Math.round(radarX + ((dx * scale) / scopeRange) * (radarR - 4))
      const py = Math.round(radarY + ((dy * scale) / scopeRange) * (radarR - 4))
      ctx.globalAlpha = dist > scopeRange ? 0.42 : 0.92
      ctx.fillStyle = TIMELINE_BRANCH_COLORS[node.branchId]
      ctx.fillRect(px - 1, py - 1, 2, 2)
    }

    for (const portal of graph.portals) {
      if (portal.fromRealmId !== ship.currentRealmId) continue
      const dx = portal.pos[0] - ship.pos[0]
      const dy =
        realm.sceneMode === 'spiral-vortex'
          ? portal.pos[2] - ship.pos[2]
          : -(portal.pos[1] - ship.pos[1])
      const dist = Math.hypot(dx, dy)
      const scale = dist > 1 ? Math.min(scopeRange, dist) / dist : 0
      const px = Math.round(radarX + ((dx * scale) / scopeRange) * (radarR - 4))
      const py = Math.round(radarY + ((dy * scale) / scopeRange) * (radarR - 4))
      ctx.globalAlpha = 0.9
      ctx.fillStyle = '#e879f9'
      ctx.fillRect(px - 1, py - 1, 3, 3)
    }

    // Center ship pip on sensor scope
    ctx.globalAlpha = 1
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(radarX - 1, radarY - 1, 2, 2)

    // 5. Eerie horror / rift / banner messages
    if (ship.statusBanner && ship.statusBannerTimer > 0) {
      ctx.globalAlpha = Math.min(0.95, ship.statusBannerTimer * 1.2)
      ctx.font = 'bold 10px monospace'
      ctx.textAlign = 'center'
      ctx.fillStyle = ship.horrorProximity > 0.45 ? '#fb7185' : '#e879f9'
      ctx.fillText(ship.statusBanner, cx, cy - 42)
    }

    // 6. Subtle dimensional / horror CHR scanline tear accents
    if (ship.retrocausalJumpFlash > 0.02) {
      ctx.globalCompositeOperation = 'lighter'
      ctx.globalAlpha = ship.retrocausalJumpFlash * 0.2
      ctx.fillStyle = '#c084fc'
      ctx.fillRect(0, 0, width, height)
    }
    if (corruptionIntensity > 0.65 || ship.horrorProximity > 0.55) {
      ctx.globalAlpha = Math.min(
        0.16,
        (corruptionIntensity + ship.horrorProximity) * 0.12,
      )
      ctx.fillStyle = '#fb7185'
      const tearY = Math.floor((performance.now() * 0.17) % height)
      ctx.fillRect(0, tearY, width, 1)
    }

    ctx.restore()
  }

  return {
    updateChrome,
    paintCockpitChrome,
  }
}
