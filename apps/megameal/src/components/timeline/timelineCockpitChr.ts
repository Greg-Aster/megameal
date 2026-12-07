import {
  type PortalChrFaultSettings,
  defaultPortalChrFaultSettings,
  portalChrTileRows,
} from '../home/homeIntroChrSettings'
import type { TimelineCourseObject } from './timelineCourseObjects'
import type { TimelineShipState } from './timelineShipFlight'
import {
  TIMELINE_BRANCH_COLORS,
  TIMELINE_BRANCH_NAMES,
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
  // 4 open-canopy holographic pixel-art corner/bracket 8x8 CHR tiles (transparent background!)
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
      courseObjects: TimelineCourseObject[]
      isBoosting: boolean
      autopilotEnabled: boolean
      corruptionIntensity: number
      eraAccent: string
    },
  ) {
    const {
      width,
      height,
      layoutMode,
      ship,
      graph,
      courseObjects,
      isBoosting,
      autopilotEnabled,
      corruptionIntensity,
      eraAccent,
    } = options
    const cx = Math.round(width / 2)
    const cy = Math.round(height / 2)
    const isPortrait = layoutMode === 'mobile-portrait'
    const isLandscapeMobile = layoutMode === 'mobile-landscape'

    ctx.save()
    ctx.imageSmoothingEnabled = false

    // 1. Open-canopy holographic CHR corner brackets (NO dark side walls!)
    const pad = isPortrait ? 10 : 14
    const bracketSize = isPortrait ? 14 : 18
    ctx.globalAlpha = 0.72
    ctx.drawImage(
      canvas,
      0,
      0,
      tileSize,
      tileSize,
      pad,
      pad,
      bracketSize,
      bracketSize,
    )
    ctx.drawImage(
      canvas,
      tileSize,
      0,
      tileSize,
      tileSize,
      width - pad - bracketSize,
      pad,
      bracketSize,
      bracketSize,
    )
    ctx.drawImage(
      canvas,
      tileSize * 2,
      0,
      tileSize,
      tileSize,
      pad,
      height - pad - bracketSize,
      bracketSize,
      bracketSize,
    )
    ctx.drawImage(
      canvas,
      tileSize * 3,
      0,
      tileSize,
      tileSize,
      width - pad - bracketSize,
      height - pad - bracketSize,
      bracketSize,
      bracketSize,
    )

    // Subtle open-canopy glass arc ticks (no opaque black edges)
    ctx.strokeStyle = isBoosting ? '#facc15' : eraAccent
    ctx.globalAlpha = 0.24
    ctx.lineWidth = 1
    const arcInset = isPortrait ? 14 : 24
    ctx.beginPath()
    ctx.moveTo(arcInset, Math.round(height * 0.28))
    ctx.lineTo(arcInset - 4, Math.round(height * 0.5))
    ctx.lineTo(arcInset, Math.round(height * 0.72))
    ctx.moveTo(width - arcInset, Math.round(height * 0.28))
    ctx.lineTo(width - arcInset + 4, Math.round(height * 0.5))
    ctx.lineTo(width - arcInset, Math.round(height * 0.72))
    ctx.stroke()

    // 2. Top pixel heading / compass tape + Next Waypoint distance readout
    const tapeW = isPortrait
      ? Math.round(width * 0.56)
      : Math.round(width * 0.34)
    const tapeLeft = cx - Math.round(tapeW / 2)
    const tapeTop = isPortrait ? 10 : 12
    ctx.globalAlpha = 0.72
    ctx.fillStyle = 'rgba(7, 11, 22, 0.72)'
    ctx.fillRect(tapeLeft, tapeTop, tapeW, 14)
    ctx.strokeStyle = eraAccent
    ctx.strokeRect(tapeLeft + 0.5, tapeTop + 0.5, tapeW - 1, 13)

    const headingDeg =
      ((Math.round((ship.yaw * 180) / Math.PI) % 360) + 360) % 360
    ctx.fillStyle = '#67e8f9'
    const tickSpacing = 14
    const offsetPx = ((ship.yaw * 180) / Math.PI) * 0.9
    ctx.save()
    ctx.beginPath()
    ctx.rect(tapeLeft + 2, tapeTop + 1, tapeW - 4, 12)
    ctx.clip()
    for (let t = -10; t <= 10; t++) {
      const tx = Math.round(cx + t * tickSpacing - (offsetPx % tickSpacing))
      const major = t % 2 === 0
      ctx.fillRect(tx, tapeTop + (major ? 2 : 6), 1, major ? 7 : 3)
    }
    ctx.restore()
    ctx.fillStyle = isBoosting ? '#facc15' : '#f8fafc'
    ctx.fillRect(cx - 1, tapeTop + 11, 3, 3)

    // Branch + Heading + Waypoint distance strip
    const nextNode =
      graph.nodes[ship.nextWaypointIndex] ?? graph.nodes[ship.nearestNodeIndex]
    const distAu = nextNode
      ? Math.round(
          Math.hypot(
            nextNode.worldPos[0] - ship.pos[0],
            nextNode.worldPos[1] - ship.pos[1],
            nextNode.worldPos[2] - ship.pos[2],
          ),
        )
      : 0
    ctx.globalAlpha = 0.92
    ctx.fillStyle = TIMELINE_BRANCH_COLORS[ship.activeBranchId]
    ctx.font = 'bold 9px monospace'
    ctx.textAlign = 'center'
    const branchTag = TIMELINE_BRANCH_NAMES[ship.activeBranchId].toUpperCase()
    const statusLabel = `${branchTag} · HDG ${String(headingDeg).padStart(3, '0')}° · NEXT ${distAu} AU${autopilotEnabled ? ' · AUTO' : ''}`
    ctx.fillText(statusLabel, cx, tapeTop + 26)

    // 3. Center starfighter pixel crosshair + banking horizon pitch bars
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(-ship.roll * 0.85)
    const pitchPx = Math.round(ship.pitch * 44)
    ctx.globalAlpha = 0.44
    ctx.strokeStyle =
      ship.shieldFlash > 0.1
        ? '#fb7185'
        : isBoosting || ship.ringBoostFlash > 0.1
          ? '#facc15'
          : '#67e8f9'
    ctx.lineWidth = 1.25
    ctx.beginPath()
    ctx.moveTo(-44, pitchPx)
    ctx.lineTo(-18, pitchPx)
    ctx.lineTo(-18, pitchPx + 5)
    ctx.moveTo(44, pitchPx)
    ctx.lineTo(18, pitchPx)
    ctx.lineTo(18, pitchPx + 5)
    ctx.stroke()
    // Center bore-sight pip
    ctx.globalAlpha = 0.72
    ctx.fillStyle = isBoosting ? '#facc15' : '#dffbff'
    ctx.fillRect(-1, -1, 3, 3)
    ctx.fillRect(-12, 0, 5, 1)
    ctx.fillRect(8, 0, 5, 1)
    ctx.fillRect(0, -10, 1, 5)
    ctx.fillRect(0, 6, 1, 5)
    ctx.restore()

    // 4. Mini Chrono-Radar (positioned cleanly below the top-right ACCESSED pill!)
    const radarR = isPortrait ? 24 : isLandscapeMobile ? 26 : 38
    const radarX = width - pad - radarR - 10
    const radarY = isPortrait ? 78 : isLandscapeMobile ? 68 : 102
    ctx.globalAlpha = 0.78
    ctx.fillStyle = 'rgba(6, 10, 20, 0.76)'
    ctx.beginPath()
    ctx.arc(radarX, radarY, radarR, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = eraAccent
    ctx.lineWidth = 1.25
    ctx.stroke()
    ctx.globalAlpha = 0.25
    ctx.beginPath()
    ctx.moveTo(radarX - radarR + 4, radarY)
    ctx.lineTo(radarX + radarR - 4, radarY)
    ctx.moveTo(radarX, radarY - radarR + 4)
    ctx.lineTo(radarX, radarY + radarR - 4)
    ctx.stroke()

    const cosY = Math.cos(ship.yaw)
    const sinY = Math.sin(ship.yaw)
    const radarRange = 220

    // Plot nearby course hazards & rings on radar
    for (const obj of courseObjects) {
      if (obj.collected) continue
      const dx = obj.pos[0] - ship.pos[0]
      const dz = obj.pos[2] - ship.pos[2]
      if (Math.abs(dx) > radarRange || Math.abs(dz) > radarRange) continue
      const rx = dx * cosY + dz * sinY
      const rz = -dx * sinY + dz * cosY
      if (rx * rx + rz * rz > radarRange * radarRange) continue
      const px = Math.round(radarX + (rx / radarRange) * (radarR - 4))
      const py = Math.round(radarY + (rz / radarRange) * (radarR - 4))
      ctx.globalAlpha = obj.kind === 'asteroid' ? 0.55 : 0.9
      ctx.fillStyle =
        obj.kind === 'boost-ring'
          ? '#facc15'
          : obj.kind === 'shard'
            ? '#5eead4'
            : obj.kind === 'hazard-drone'
              ? '#fb7185'
              : '#94a3b8'
      ctx.fillRect(
        px,
        py,
        obj.kind === 'asteroid' ? 1 : 2,
        obj.kind === 'asteroid' ? 1 : 2,
      )
    }

    // Plot destination nodes on radar (clamped to rim if further than radarRange)
    const nodeRange = 460
    for (const node of graph.nodes) {
      const dx = node.worldPos[0] - ship.pos[0]
      const dz = node.worldPos[2] - ship.pos[2]
      const rx = dx * cosY + dz * sinY
      const rz = -dx * sinY + dz * cosY
      const dist = Math.hypot(rx, rz)
      if (dist > nodeRange) continue
      const px = Math.round(radarX + (rx / nodeRange) * (radarR - 4))
      const py = Math.round(radarY + (rz / nodeRange) * (radarR - 4))
      ctx.globalAlpha = 0.96
      ctx.fillStyle = TIMELINE_BRANCH_COLORS[node.branchId]
      ctx.fillRect(px - 1, py - 1, 3, 3)
    }
    ctx.globalAlpha = 1
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(radarX - 1, radarY - 1, 3, 3)

    // 5. Left-side Speed, Shield & Shards pixel bars (open & translucent)
    if (!isPortrait) {
      const gaugeX = pad + 10
      const gaugeY = Math.round(height * 0.34)
      const gaugeH = Math.round(height * 0.26)
      ctx.globalAlpha = 0.74
      ctx.fillStyle = 'rgba(7, 11, 22, 0.72)'
      // Speed bar
      ctx.fillRect(gaugeX, gaugeY, 9, gaugeH)
      ctx.strokeStyle = '#38bdf8'
      ctx.strokeRect(gaugeX + 0.5, gaugeY + 0.5, 8, gaugeH - 1)
      const speedNorm = Math.min(1, Math.abs(ship.speed) / 48)
      const fillH = Math.round(speedNorm * (gaugeH - 4))
      ctx.fillStyle = isBoosting ? '#facc15' : '#38bdf8'
      ctx.fillRect(gaugeX + 2, gaugeY + gaugeH - 2 - fillH, 5, fillH)

      // Shield bar
      const shieldX = gaugeX + 14
      ctx.fillStyle = 'rgba(7, 11, 22, 0.72)'
      ctx.fillRect(shieldX, gaugeY, 8, gaugeH)
      ctx.strokeStyle = ship.shield < 35 ? '#fb7185' : '#5eead4'
      ctx.strokeRect(shieldX + 0.5, gaugeY + 0.5, 7, gaugeH - 1)
      const shieldH = Math.round((ship.shield / 100) * (gaugeH - 4))
      ctx.fillStyle = ship.shield < 35 ? '#fb7185' : '#5eead4'
      ctx.fillRect(shieldX + 2, gaugeY + gaugeH - 2 - shieldH, 4, shieldH)

      // Shards & Rings score tally
      ctx.globalAlpha = 0.9
      ctx.font = 'bold 9px monospace'
      ctx.textAlign = 'left'
      ctx.fillStyle = '#5eead4'
      ctx.fillText(
        `SHARDS ${ship.shardsCollected}`,
        gaugeX,
        gaugeY + gaugeH + 14,
      )
      ctx.fillStyle = '#fef08a'
      ctx.fillText(`RINGS  ${ship.ringsPassed}`, gaugeX, gaugeY + gaugeH + 26)
    }

    // 6. Arcade callouts (SHIELD HIT / RING SURGE / SHARD ACQUIRED)
    if (ship.statusBanner && ship.statusBannerTimer > 0) {
      ctx.globalAlpha = Math.min(1, ship.statusBannerTimer * 1.6)
      ctx.font = 'bold 11px monospace'
      ctx.textAlign = 'center'
      ctx.fillStyle =
        ship.shieldFlash > 0.1
          ? '#fb7185'
          : ship.ringBoostFlash > 0.1
            ? '#fef08a'
            : '#5eead4'
      ctx.fillText(ship.statusBanner, cx, cy - 34)
    }

    // 7. Shield impact / Ring boost / Retrocausal jump edge flashes (no dark edges!)
    if (ship.shieldFlash > 0.02) {
      ctx.globalCompositeOperation = 'lighter'
      ctx.globalAlpha = ship.shieldFlash * 0.35
      ctx.strokeStyle = '#fb7185'
      ctx.lineWidth = 8
      ctx.strokeRect(4, 4, width - 8, height - 8)
    }
    if (ship.ringBoostFlash > 0.02) {
      ctx.globalCompositeOperation = 'lighter'
      ctx.globalAlpha = ship.ringBoostFlash * 0.25
      ctx.strokeStyle = '#fef08a'
      ctx.lineWidth = 6
      ctx.strokeRect(4, 4, width - 8, height - 8)
    }
    if (ship.retrocausalJumpFlash > 0.02) {
      ctx.globalCompositeOperation = 'lighter'
      ctx.globalAlpha = ship.retrocausalJumpFlash * 0.42
      ctx.fillStyle = '#c084fc'
      ctx.fillRect(0, 0, width, height)
      ctx.fillStyle = '#67e8f9'
      for (let i = 0; i < 6; i++) {
        const barY = Math.floor(
          (i * 73 + ship.retrocausalJumpFlash * 310) % height,
        )
        ctx.fillRect(0, barY, width, 3)
      }
    }

    // Subtle CHR corruption glitch scanline flickers when corruption is high
    if (corruptionIntensity > 0.65 && ship.shieldFlash > 0.05) {
      ctx.globalAlpha = 0.22
      ctx.fillStyle = '#e879f9'
      ctx.fillRect(0, Math.round(height * 0.42), width, 2)
    }

    ctx.restore()
  }

  return {
    updateChrome,
    paintCockpitChrome,
  }
}
