import type { TimelineStageRuntime } from './timelineLevelMechanics'
import type { TimelineProjectedWorld } from './timelineSceneRenderer'
import type { TimelineShipState } from './timelineShipFlight'
import type { Vec3 } from './timelineTemporalEffects'

export function shouldRenderStageNode(
  runtime: TimelineStageRuntime,
  ship: TimelineShipState,
  nodeIndex: number,
  isMapMode: boolean,
): { visible: boolean; alphaMultiplier: number } {
  if (isMapMode) return { visible: true, alphaMultiplier: 1 }
  if (ship.currentRealmId === 'primordial-seam') {
    const revealed = runtime.revealedNodes.has(nodeIndex)
    return { visible: true, alphaMultiplier: revealed ? 1 : 0.08 }
  }
  if (ship.currentRealmId === 'terminal-void') {
    return {
      visible: runtime.sonarVisibility > 0.06,
      alphaMultiplier: runtime.sonarVisibility,
    }
  }
  return { visible: true, alphaMultiplier: 1 }
}

export function paintStageWorldMechanics(
  ctx: CanvasRenderingContext2D,
  runtime: TimelineStageRuntime,
  options: {
    ship: TimelineShipState
    stageWidth: number
    stageHeight: number
    animationTime: number
    projectWorld: (pt: Vec3, parallax?: number) => TimelineProjectedWorld
  },
) {
  const { ship, stageWidth, stageHeight, animationTime, projectWorld } = options
  const realmId = ship.currentRealmId

  ctx.save()

  // --- Shared expanding 2D Scan / Sonar Pulse Ring ---
  if (runtime.pulseWaveActive) {
    const origin = projectWorld(
      [runtime.pulseWaveOrigin[0], runtime.pulseWaveOrigin[1], 0],
      1,
    )
    const rPx = runtime.pulseWaveRadius * origin.pixelsPerUnit
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.strokeStyle = realmId === 'terminal-void' ? '#5eead4' : '#67e8f9'
    ctx.lineWidth = 2
    ctx.globalAlpha = Math.max(0, 1 - runtime.pulseWaveRadius / 3400) * 0.85
    ctx.setLineDash([6, 4])
    ctx.beginPath()
    ctx.arc(
      Math.round(origin.x),
      Math.round(origin.y),
      Math.round(rPx),
      0,
      Math.PI * 2,
    )
    ctx.stroke()
    ctx.restore()
  }

  // --- STAGE I: Rippling Quantum Seam + Retrocausal Echo Wave ---
  if (realmId === 'primordial-seam') {
    const seamCenter = projectWorld([ship.pos[0], 0, 0], 1)
    if (seamCenter.y > -80 && seamCenter.y < stageHeight + 80) {
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      ctx.strokeStyle = '#67e8f9'
      ctx.lineWidth = 2
      ctx.globalAlpha = 0.52
      ctx.beginPath()
      for (let sx = 0; sx <= stageWidth; sx += 12) {
        const wy =
          Math.sin(sx * 0.03 + animationTime * 3.2 + ship.pos[0] * 0.01) * 8
        const sy = Math.round(seamCenter.y + wy)
        if (sx === 0) ctx.moveTo(sx, sy)
        else ctx.lineTo(sx, sy)
      }
      ctx.stroke()
      ctx.restore()
    }

    const echoPt = projectWorld([runtime.echoWaveX, 0, 0], 1)
    if (echoPt.x > -60 && echoPt.x < stageWidth + 60) {
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      ctx.strokeStyle = '#e879f9'
      ctx.lineWidth = 3
      ctx.globalAlpha = 0.65
      ctx.beginPath()
      ctx.moveTo(Math.round(echoPt.x), Math.round(seamCenter.y - 220))
      ctx.lineTo(Math.round(echoPt.x - 28), Math.round(seamCenter.y))
      ctx.lineTo(Math.round(echoPt.x), Math.round(seamCenter.y + 220))
      ctx.stroke()
      ctx.restore()
    }
  }

  // --- STAGE II & IV-C: 2D Pixel Monolith Pillars (Server Towers / W-Corp Spires) ---
  if (realmId === 'orbital-graveyard' || realmId === 'neon-abyss') {
    const isCorp = realmId === 'neon-abyss'
    for (const pillar of runtime.pillars) {
      const topEdge = projectWorld(
        [pillar.x, pillar.gapY + pillar.gapHalfH, 0],
        1,
      )
      const botEdge = projectWorld(
        [pillar.x, pillar.gapY - pillar.gapHalfH, 0],
        1,
      )
      const halfW = pillar.width * 0.5 * topEdge.pixelsPerUnit
      if (topEdge.x + halfW < -20 || topEdge.x - halfW > stageWidth + 20)
        continue

      const left = Math.round(topEdge.x - halfW)
      const w = Math.max(8, Math.round(halfW * 2))
      const upperBottom = Math.round(topEdge.y)
      const lowerTop = Math.round(botEdge.y)

      ctx.fillStyle = isCorp ? '#0c0a20' : '#091122'
      ctx.strokeStyle = isCorp ? '#facc15' : '#38bdf8'
      ctx.lineWidth = 1.5
      ctx.globalAlpha = 0.94

      if (upperBottom > 0) {
        ctx.fillRect(left, 0, w, upperBottom)
        ctx.strokeRect(left + 0.5, -2, w - 1, upperBottom + 2)
      }
      if (lowerTop < stageHeight) {
        ctx.fillRect(left, lowerTop, w, stageHeight - lowerTop)
        ctx.strokeRect(left + 0.5, lowerTop, w - 1, stageHeight - lowerTop + 2)
      }

      // Pixel server/skyscraper window LEDs
      ctx.fillStyle = isCorp ? '#f472b6' : '#67e8f9'
      ctx.globalAlpha = 0.72
      for (let py = 14; py < stageHeight; py += 18) {
        if (py > upperBottom - 8 && py < lowerTop + 8) continue
        if ((Math.floor(py / 18) + Math.floor(animationTime * 2)) % 3 === 0) {
          ctx.fillRect(left + 5, py, Math.max(3, w - 10), 3)
        }
      }
    }
  }

  // --- STAGE II: Sweeping Pioneer Singularity Light-Cones ---
  if (realmId === 'orbital-graveyard') {
    for (const cone of runtime.lightCones) {
      const origin = projectWorld([cone.x, cone.y, 0], 1)
      const rPx = cone.length * origin.pixelsPerUnit
      if (
        origin.x + rPx < 0 ||
        origin.x - rPx > stageWidth ||
        origin.y + rPx < 0 ||
        origin.y - rPx > stageHeight
      ) {
        continue
      }
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      ctx.fillStyle = 'rgba(56, 189, 248, 0.18)'
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.55)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(Math.round(origin.x), Math.round(origin.y))
      // Canvas Y is inverted vs world +Y, so negate angle
      ctx.arc(
        Math.round(origin.x),
        Math.round(origin.y),
        Math.round(rPx),
        -cone.angle - cone.halfSpread,
        -cone.angle + cone.halfSpread,
      )
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = '#fef08a'
      ctx.fillRect(Math.round(origin.x - 3), Math.round(origin.y - 3), 6, 6)
      ctx.restore()
    }
  }

  // --- STAGE III: Brown-Dwarf Gravity-Well Rings & Ballistic Trajectory Vector ---
  if (realmId === 'diaspora-vortex') {
    ctx.save()
    ctx.setLineDash([4, 6])
    ctx.strokeStyle = '#fb923c'
    for (const well of runtime.gravityWells) {
      const pt = projectWorld([well.x, well.y, 0], 1)
      const rOuter = well.wellRadius * pt.pixelsPerUnit
      if (pt.x + rOuter < 0 || pt.x - rOuter > stageWidth) continue
      ctx.globalAlpha = 0.24
      ctx.beginPath()
      ctx.arc(
        Math.round(pt.x),
        Math.round(pt.y),
        Math.round(rOuter),
        0,
        Math.PI * 2,
      )
      ctx.stroke()
      ctx.globalAlpha = 0.38
      ctx.beginPath()
      ctx.arc(
        Math.round(pt.x),
        Math.round(pt.y),
        Math.round(rOuter * 0.52),
        0,
        Math.PI * 2,
      )
      ctx.stroke()
    }
    // Ballistic drift vector from center ship
    const cx = stageWidth * 0.5
    const cy = stageHeight * 0.5
    ctx.strokeStyle = '#67e8f9'
    ctx.globalAlpha = 0.55
    ctx.beginPath()
    ctx.moveTo(cx, cy)
    ctx.lineTo(cx + ship.vel[0] * 0.14, cy - ship.vel[1] * 0.14)
    ctx.stroke()
    ctx.restore()
  }

  // --- STAGE IV-B: Violet Tachyon Shelters & Expanding Iron Supernova Wall! ---
  if (realmId === 'alpha-omega-rift') {
    for (const shelter of runtime.shelters) {
      const pt = projectWorld([shelter.x, shelter.y, 0], 1)
      const rPx = shelter.radius * pt.pixelsPerUnit
      if (pt.x + rPx < 0 || pt.x - rPx > stageWidth) continue
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      ctx.fillStyle = 'rgba(168, 85, 247, 0.16)'
      ctx.strokeStyle = '#e879f9'
      ctx.lineWidth = 2
      ctx.setLineDash([5, 3])
      ctx.beginPath()
      ctx.arc(
        Math.round(pt.x),
        Math.round(pt.y),
        Math.round(rPx),
        0,
        Math.PI * 2,
      )
      ctx.fill()
      ctx.stroke()
      ctx.font = 'bold 8px monospace'
      ctx.fillStyle = '#f0abfc'
      ctx.textAlign = 'center'
      ctx.fillText(
        'TACHYON SHELTER',
        Math.round(pt.x),
        Math.round(pt.y - rPx - 6),
      )
      ctx.restore()
    }

    if (runtime.supernovaActive) {
      const core = projectWorld([0, 0, 0], 1)
      const rPx = runtime.supernovaWaveRadius * core.pixelsPerUnit
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      ctx.strokeStyle = '#fef08a'
      ctx.lineWidth = 18
      ctx.globalAlpha = 0.88
      ctx.beginPath()
      ctx.arc(
        Math.round(core.x),
        Math.round(core.y),
        Math.round(rPx),
        0,
        Math.PI * 2,
      )
      ctx.stroke()
      ctx.strokeStyle = '#fb7185'
      ctx.lineWidth = 34
      ctx.globalAlpha = 0.45
      ctx.stroke()
      ctx.restore()
    }
  }

  // --- STAGE IV-C: Timed Laser Barriers & Quantum Sauce / Clean Plate Rifts ---
  if (realmId === 'neon-abyss') {
    for (const gate of runtime.laserGates) {
      const top = projectWorld([gate.x, gate.yMax, 0], 1)
      const bot = projectWorld([gate.x, gate.yMin, 0], 1)
      if (top.x < -20 || top.x > stageWidth + 20) continue
      const cycle = (animationTime + gate.phase) % gate.period
      const active = cycle < gate.period * 0.58
      ctx.save()
      ctx.strokeStyle = active ? '#fb7185' : 'rgba(251, 113, 133, 0.22)'
      ctx.lineWidth = active ? 4 : 1
      if (!active) ctx.setLineDash([3, 5])
      ctx.beginPath()
      ctx.moveTo(Math.round(top.x), Math.round(top.y))
      ctx.lineTo(Math.round(bot.x), Math.round(bot.y))
      ctx.stroke()
      ctx.restore()
    }

    for (const haz of runtime.sauceHazards) {
      const pt = projectWorld([haz.x, haz.y, 0], 1)
      const rPx =
        (haz.radius + Math.sin(animationTime * 3 + haz.phase) * 18) *
        pt.pixelsPerUnit
      if (pt.x + rPx < 0 || pt.x - rPx > stageWidth) continue
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      ctx.fillStyle = haz.isPurifier
        ? 'rgba(34, 211, 238, 0.2)'
        : 'rgba(232, 121, 249, 0.24)'
      ctx.strokeStyle = haz.isPurifier ? '#22d3ee' : '#e879f9'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(
        Math.round(pt.x),
        Math.round(pt.y),
        Math.round(rPx),
        0,
        Math.PI * 2,
      )
      ctx.fill()
      ctx.stroke()
      ctx.restore()
    }
  }

  // --- STAGE V: Total Heat-Death Darkness Veil ---
  if (realmId === 'terminal-void') {
    const darkness = Math.max(
      0,
      Math.min(0.92, 0.94 - runtime.sonarVisibility * 0.72),
    )
    if (darkness > 0.02) {
      ctx.fillStyle = `rgba(1, 2, 7, ${darkness.toFixed(3)})`
      ctx.fillRect(0, 0, stageWidth, stageHeight)
    }
  }

  ctx.restore()
}

export function paintStageHudOverlay(
  ctx: CanvasRenderingContext2D,
  runtime: TimelineStageRuntime,
  ship: TimelineShipState,
  stageWidth: number,
  stageHeight: number,
) {
  const cx = Math.round(stageWidth * 0.5)
  const realmId = ship.currentRealmId

  ctx.save()

  // 1. Bespoke per-stage mechanic telemetry gauge!
  ctx.font = 'bold 9px monospace'
  ctx.textAlign = 'center'

  if (realmId === 'quarnivor-wastes') {
    const barW = 112
    const barX = cx - barW / 2
    const barY = 42
    ctx.fillStyle = 'rgba(6, 10, 20, 0.8)'
    ctx.fillRect(barX, barY, barW, 8)
    ctx.strokeStyle = runtime.noiseSignature > 48 ? '#fb7185' : '#5eead4'
    ctx.strokeRect(barX + 0.5, barY + 0.5, barW - 1, 7)
    const fill = Math.round((runtime.noiseSignature / 100) * (barW - 4))
    ctx.fillStyle = runtime.noiseSignature > 48 ? '#fb7185' : '#facc15'
    ctx.fillRect(barX + 2, barY + 2, fill, 4)
    ctx.fillStyle = runtime.silentRunning ? '#5eead4' : '#cbd5e1'
    ctx.fillText(
      runtime.silentRunning
        ? 'SILENT RUNNING ENGAGED'
        : 'THRUST NOISE SIGNATURE',
      cx,
      barY + 18,
    )
  } else if (realmId === 'alpha-omega-rift') {
    const urgent = runtime.mirandaTimer <= 8.7 || runtime.supernovaActive
    ctx.fillStyle = runtime.inTachyonShelter
      ? '#d8b4fe'
      : urgent
        ? '#fb7185'
        : '#fef08a'
    ctx.font = 'bold 11px monospace'
    const label = runtime.supernovaActive
      ? 'IRON SUPERNOVA DETONATION!'
      : `SUPERNOVA T-${runtime.mirandaTimer.toFixed(1)}s · LOOP #${runtime.mirandaLoopCount}${runtime.inTachyonShelter ? ' [SHELTERED]' : ''}`
    ctx.fillText(label, cx, 48)
  } else if (realmId === 'neon-abyss' && runtime.sauceInvertTimer > 0) {
    ctx.fillStyle = '#e879f9'
    ctx.font = 'bold 10px monospace'
    ctx.fillText(
      `CONSUME THE DIP — CONTROLS INVERTED (${runtime.sauceInvertTimer.toFixed(1)}s)`,
      cx,
      48,
    )
  }

  // 2. Retro 16-bit Stage Intro Title Card when entering a new stage!
  if (runtime.stageBannerTimer > 0) {
    const alpha = Math.min(1, runtime.stageBannerTimer * 0.9)
    const boxW = Math.min(stageWidth - 32, 420)
    const boxH = 58
    const boxX = cx - Math.round(boxW / 2)
    const boxY = Math.round(stageHeight * 0.18)

    ctx.globalAlpha = alpha * 0.9
    ctx.fillStyle = '#050814'
    ctx.fillRect(boxX, boxY, boxW, boxH)
    ctx.strokeStyle = '#67e8f9'
    ctx.lineWidth = 1.5
    ctx.strokeRect(boxX + 0.5, boxY + 0.5, boxW - 1, boxH - 1)

    ctx.globalAlpha = alpha
    ctx.fillStyle = '#fef08a'
    ctx.font = 'bold 11px monospace'
    ctx.fillText(runtime.stageBannerTitle, cx, boxY + 19)

    ctx.fillStyle = '#67e8f9'
    ctx.font = '9px monospace'
    ctx.fillText(runtime.stageBannerSubtitle.toUpperCase(), cx, boxY + 34)

    ctx.fillStyle = '#e2e8f0'
    ctx.font = '8px monospace'
    ctx.fillText(runtime.stageBannerRule, cx, boxY + 48, boxW - 16)
  }

  ctx.restore()
}
