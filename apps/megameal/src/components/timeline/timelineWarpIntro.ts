import type { TimelineShipState } from './timelineShipFlight'
import { placeShipAtNode } from './timelineShipFlight'
import type { TimelineSpacetimeGraph } from './timelineSpacetimeGraph'
import type { TimelineChrBank } from './timelineStarChr'

export type TimelineIntroPhase =
  | 'warp-tunnel'
  | 'big-bang'
  | 'flash-reveal'
  | 'autopilot-approach'
  | 'await-takeover'
  | 'done'

export type TimelineBezelMode = 'cockpit' | 'hidden' | 'map'

export type TimelineIntroState = {
  phase: TimelineIntroPhase
  elapsed: number
  warpProgress: number
  whiteFlashOpacity: number
  bezelMode: TimelineBezelMode
}

export function createInitialIntroState(
  isBannerPresentation: boolean,
): TimelineIntroState {
  if (isBannerPresentation) {
    return {
      phase: 'done',
      elapsed: 0,
      warpProgress: 1,
      whiteFlashOpacity: 0,
      bezelMode: 'hidden',
    }
  }
  return {
    phase: 'warp-tunnel',
    elapsed: 0,
    warpProgress: 0,
    whiteFlashOpacity: 0,
    bezelMode: 'cockpit',
  }
}

export function completeIntroState(state: TimelineIntroState): TimelineIntroState {
  return {
    ...state,
    phase: 'done',
    warpProgress: 1,
    whiteFlashOpacity: 0,
    bezelMode: 'map',
  }
}

export function enterIntroFlashReveal(options: {
  intro: TimelineIntroState
  ship: TimelineShipState
  graph: TimelineSpacetimeGraph
}): TimelineIntroState {
  const { intro, ship, graph } = options
  if (graph.nodes[0]) {
    placeShipAtNode(ship, graph, 0, true)
    ship.pos[0] = graph.nodes[0].worldPos[0] - 1320
    ship.pos[1] = graph.nodes[0].worldPos[1] - 240
    ship.vel[0] = 420
    ship.vel[1] = 75
    ship.facingAngle = Math.atan2(-ship.vel[1], ship.vel[0])
  }
  return {
    ...intro,
    phase: 'flash-reveal',
    elapsed: 0,
    warpProgress: 1,
    whiteFlashOpacity: 1,
    bezelMode: 'map',
  }
}

export function stepTimelineIntroSequence(options: {
  intro: TimelineIntroState
  dt: number
  ship: TimelineShipState
  graph: TimelineSpacetimeGraph
  autopilotEnabled: boolean
  autopilotPhase: string
  onStartBigBangVideo: () => void
  onCrescendoFallback: () => void
  onStartFirstStopAutopilot: () => void
  onArriveFirstStop: () => void
}): TimelineIntroState {
  const { intro, dt, ship, graph } = options
  const elapsed = intro.elapsed + dt

  if (intro.phase === 'warp-tunnel') {
    const warpProgress = Math.min(1, elapsed / 2.8)
    if (elapsed >= 2.8) {
      options.onStartBigBangVideo()
      return {
        ...intro,
        phase: 'big-bang',
        elapsed: 0,
        warpProgress: 1,
        bezelMode: 'hidden',
      }
    }
    return { ...intro, elapsed, warpProgress }
  }

  if (intro.phase === 'big-bang') {
    if (elapsed >= 4.9) {
      options.onCrescendoFallback()
    }
    return { ...intro, elapsed }
  }

  if (intro.phase === 'flash-reveal') {
    const whiteFlashOpacity = elapsed >= 0.16 ? 0 : intro.whiteFlashOpacity
    if (elapsed >= 1.15) {
      options.onStartFirstStopAutopilot()
      return {
        ...intro,
        phase: 'autopilot-approach',
        elapsed: 0,
        whiteFlashOpacity: 0,
        bezelMode: 'map',
      }
    }
    return { ...intro, elapsed, whiteFlashOpacity }
  }

  if (intro.phase === 'autopilot-approach') {
    const origin = graph.nodes[0]
    const dist = origin
      ? Math.hypot(origin.worldPos[0] - ship.pos[0], origin.worldPos[1] - ship.pos[1])
      : 0
    if (
      (options.autopilotEnabled && options.autopilotPhase === 'dwell') ||
      dist <= 480 ||
      elapsed >= 4.2
    ) {
      if (origin) placeShipAtNode(ship, graph, 0, true)
      options.onArriveFirstStop()
      return {
        ...intro,
        phase: 'await-takeover',
        elapsed: 0,
        whiteFlashOpacity: 0,
        bezelMode: 'map',
      }
    }
    return { ...intro, elapsed }
  }

  return intro
}

export function paintFirstPersonWarpTunnel(
  ctx: CanvasRenderingContext2D,
  chrBank: TimelineChrBank,
  options: {
    stageWidth: number
    stageHeight: number
    animationTime: number
    progress: number
  },
) {
  const { stageWidth, stageHeight, animationTime, progress } = options
  const cx = Math.round(stageWidth * 0.5)
  const cy = Math.round(stageHeight * 0.48)
  const maxR = Math.hypot(stageWidth, stageHeight) * 0.65

  ctx.save()
  ctx.imageSmoothingEnabled = false

  ctx.fillStyle = '#02040a'
  ctx.fillRect(0, 0, stageWidth, stageHeight)

  const coreGlow = ctx.createRadialGradient(
    cx,
    cy,
    4,
    cx,
    cy,
    maxR * (0.48 + progress * 0.35),
  )
  coreGlow.addColorStop(0, 'rgba(254, 249, 195, 0.92)')
  coreGlow.addColorStop(0.14, 'rgba(56, 189, 248, 0.48)')
  coreGlow.addColorStop(0.38, 'rgba(168, 85, 247, 0.24)')
  coreGlow.addColorStop(0.72, 'rgba(15, 23, 42, 0.12)')
  coreGlow.addColorStop(1, 'rgba(2, 4, 10, 0)')
  ctx.fillStyle = coreGlow
  ctx.fillRect(0, 0, stageWidth, stageHeight)

  const ringCount = 11
  const speed = 1.65 + progress * 1.4
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < ringCount; i++) {
    const t = (animationTime * speed + i / ringCount) % 1
    const r = Math.pow(t, 2.35) * maxR
    if (r < 6) continue
    const twist = animationTime * 0.65 + (1 - t) * 1.4
    const sides = 8
    ctx.strokeStyle =
      i % 3 === 0 ? '#fef08a' : i % 2 === 0 ? '#38bdf8' : '#e879f9'
    ctx.lineWidth = Math.max(1, Math.round(1 + t * 3.4))
    ctx.globalAlpha = Math.min(0.85, t * 1.15) * (1 - t * 0.18)
    ctx.beginPath()
    for (let s = 0; s <= sides; s++) {
      const ang = twist + (s / sides) * Math.PI * 2
      const px = cx + Math.cos(ang) * r * 1.18
      const py = cy + Math.sin(ang) * r * 0.82
      if (s === 0) ctx.moveTo(Math.round(px), Math.round(py))
      else ctx.lineTo(Math.round(px), Math.round(py))
    }
    ctx.stroke()
  }

  const streakCount = 44
  for (let i = 0; i < streakCount; i++) {
    const seed = (i * 97.31) % 1
    const angle = (i / streakCount) * Math.PI * 2 + Math.sin(i * 1.7) * 0.08
    const t = (animationTime * (1.9 + (i % 5) * 0.25) + seed) % 1
    const r0 = Math.pow(t, 2.2) * maxR * 0.72
    const r1 = Math.pow(Math.min(1, t + 0.16 + progress * 0.1), 2.2) * maxR
    if (r1 < 10) continue
    ctx.strokeStyle = i % 4 === 0 ? '#fde047' : i % 3 === 0 ? '#f472b6' : '#bae6fd'
    ctx.lineWidth = t > 0.6 ? 2 : 1
    ctx.globalAlpha = Math.min(0.92, t * 1.3)
    ctx.beginPath()
    ctx.moveTo(
      Math.round(cx + Math.cos(angle) * r0),
      Math.round(cy + Math.sin(angle) * r0 * 0.78),
    )
    ctx.lineTo(
      Math.round(cx + Math.cos(angle) * r1),
      Math.round(cy + Math.sin(angle) * r1 * 0.78),
    )
    ctx.stroke()
  }

  ctx.globalCompositeOperation = 'source-over'
  const diveT = Math.max(0, (progress - 0.68) / 0.32)
  const bankRoll = Math.sin(animationTime * 2.4) * 0.16 * (1 - diveT * 0.5)
  const bobX = Math.sin(animationTime * 1.9) * stageWidth * 0.035 * (1 - diveT)
  const bobY = Math.cos(animationTime * 2.7) * stageHeight * 0.02 * (1 - diveT)
  const baseShipPx = Math.round(Math.min(stageWidth, stageHeight) * 0.24)
  const shipPx = Math.max(18, Math.round(baseShipPx * (1 - diveT * 0.72)))
  const shipX = Math.round(cx + bobX)
  const shipY = Math.round(cy + stageHeight * 0.13 * (1 - diveT * 0.92) + bobY)

  ctx.save()
  ctx.translate(shipX, shipY)
  ctx.rotate(bankRoll)
  ctx.globalAlpha = Math.max(0, 1 - diveT * 0.85)
  chrBank.drawAnimatedSprite(
    ctx,
    'player-ship-aft',
    shipPx,
    animationTime * 1.8,
    0,
    { allowGlitch: false },
  )
  ctx.restore()

  if (progress > 0.76) {
    const exitFlash = Math.min(1, (progress - 0.76) / 0.24)
    ctx.fillStyle = `rgba(255, 255, 255, ${(exitFlash * exitFlash * 0.88).toFixed(3)})`
    ctx.fillRect(0, 0, stageWidth, stageHeight)
  }

  ctx.restore()
}
