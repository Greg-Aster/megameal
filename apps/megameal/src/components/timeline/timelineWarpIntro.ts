import type { TimelineProjectedWorld } from './timelineSceneRenderer'
import type { TimelineShipState } from './timelineShipFlight'
import { placeShipAtNode } from './timelineShipFlight'
import type { TimelineSpacetimeGraph } from './timelineSpacetimeGraph'
import type { TimelineChrBank } from './timelineStarChr'
import type { Vec3 } from './timelineTemporalEffects'

export type TimelineIntroPhase =
  | 'big-bang'
  | 'warp-tunnel'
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
    phase: 'big-bang',
    elapsed: 0,
    warpProgress: 0,
    whiteFlashOpacity: 0,
    bezelMode: 'hidden',
  }
}

export function enterIntroWarpTunnel(
  intro: TimelineIntroState,
): TimelineIntroState {
  return {
    ...intro,
    phase: 'warp-tunnel',
    elapsed: 0,
    warpProgress: 0,
    whiteFlashOpacity: 1,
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
    ship.pos[0] -= WORMHOLE_EMERGE_TRAVEL_UNITS
    ship.vel = [0, 0, 0]
    ship.speed = 0
    ship.facingAngle = 0
    ship.retrocausalJumpFlash = 1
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
  onCrescendoFallback: () => void
  onFinishWarpTunnel: () => void
  onStartFirstStopAutopilot: () => void
  onArriveFirstStop: () => void
}): TimelineIntroState {
  const { intro, dt, ship, graph } = options
  const elapsed = intro.elapsed + dt

  if (intro.phase === 'big-bang') {
    if (elapsed >= 4.9) {
      options.onCrescendoFallback()
      return enterIntroWarpTunnel(intro)
    }
    return { ...intro, elapsed }
  }

  if (intro.phase === 'warp-tunnel') {
    const warpProgress = Math.min(1, elapsed / 2.8)
    const whiteFlashOpacity =
      elapsed >= 0.28 ? 0 : Math.max(0, 1 - elapsed / 0.28)
    if (elapsed >= 2.8) {
      options.onFinishWarpTunnel()
      return enterIntroFlashReveal({ intro, ship, graph })
    }
    return { ...intro, elapsed, warpProgress, whiteFlashOpacity }
  }

  if (intro.phase === 'flash-reveal') {
    const whiteFlashOpacity = elapsed >= 0.28 ? 0 : Math.max(0, 1 - elapsed / 0.28)
    if (elapsed >= WORMHOLE_EMERGE_END_SEC) {
      if (graph.nodes[0]) placeShipAtNode(ship, graph, 0, true)
      options.onArriveFirstStop()
      return {
        ...intro,
        phase: 'await-takeover',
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
    throat: HTMLImageElement | null
  },
) {
  const { stageWidth, stageHeight, animationTime, progress } = options
  const cx = Math.round(stageWidth * 0.5)
  const cy = Math.round(stageHeight * 0.5)
  const throat = options.throat
  ctx.save()
  ctx.imageSmoothingEnabled = false
  ctx.fillStyle = '#02040a'
  ctx.fillRect(0, 0, stageWidth, stageHeight)

  // The 5 × 6 sheet follows the existing flight clock, including pause and skip.
  if (throat?.naturalWidth) {
    const columns = 5
    const rows = 6
    const count = columns * rows
    const frame = Math.min(count - 1, Math.floor(progress * count))
    const width = throat.naturalWidth / columns
    const height = throat.naturalHeight / rows
    const scale = Math.max(stageWidth / width, stageHeight / height)
    const w = Math.ceil(width * scale)
    const h = Math.ceil(height * scale)
    ctx.drawImage(
      throat,
      (frame % columns) * width, Math.floor(frame / columns) * height, width, height,
      cx - Math.round(w / 2), cy - Math.round(h / 2), w, h,
    )
  }

  // Project dust past the camera. The near end of each trail accelerates out of frame.
  const focal = Math.min(stageWidth, stageHeight)
  const travel = progress * (1.4 + progress * 1.7)
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 112; i++) {
    const phase = (i * 0.618034 + travel) % 1
    const depth = 1.04 - phase
    const angle = i * 2.39996
    const r = focal * (0.045 + ((i * 0.319) % 1) * 0.13)
    const x = Math.cos(angle) * r
    const y = Math.sin(angle) * r
    const tail = depth + 0.012 + 0.024 * progress
    ctx.strokeStyle = i % 7 === 0 ? '#ffe6a0' : i % 3 === 0 ? '#8ddbee' : '#86aaff'
    ctx.lineWidth = depth < 0.19 ? 2 : 1
    ctx.globalAlpha = phase * phase * 0.8
    ctx.beginPath()
    ctx.moveTo(Math.round(cx + x / tail), Math.round(cy + y / tail))
    ctx.lineTo(Math.round(cx + x / depth), Math.round(cy + y / depth))
    ctx.stroke()
  }
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
  const diveT = Math.max(0, (progress - 0.68) / 0.32)
  const bankRoll = Math.sin(animationTime * 2.4) * 0.16 * (1 - diveT * 0.5)
  const bobX = Math.sin(animationTime * 1.9) * stageWidth * 0.035 * (1 - diveT)
  const bobY = Math.cos(animationTime * 2.7) * stageHeight * 0.02 * (1 - diveT)
  const baseShipPx = Math.round(Math.min(stageWidth, stageHeight) * 0.27)
  const shipPx = Math.max(18, Math.round(baseShipPx * (1 - diveT * 0.72)))
  const shipX = Math.round(cx + bobX)
  const shipY = Math.round(cy + stageHeight * 0.14 * (1 - diveT * 0.92) + bobY)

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

export type TimelineWormholeExitState = {
  active: boolean
  elapsed: number
  anchorPos: Vec3
  destPos: Vec3
  exitDir: [number, number]
}

const WORMHOLE_DILATE_SEC = 0.26
const WORMHOLE_EMERGE_END_SEC = 1.35
const WORMHOLE_TOTAL_SEC = 2.25
const WORMHOLE_EMERGE_TRAVEL_UNITS = 210

export function createWormholeExitState(): TimelineWormholeExitState {
  return {
    active: false,
    elapsed: 0,
    anchorPos: [0, 0, 0],
    destPos: [0, 0, 0],
    exitDir: [1, 0],
  }
}

export function stepWormholeExitSequence(options: {
  state: TimelineWormholeExitState
  introPhase: TimelineIntroPhase
  delta: number
  ship: TimelineShipState
  graph: TimelineSpacetimeGraph
}): {
  shipScale: number
  shipAlpha: number
  shipWarpWake: number
} {
  const { state, introPhase, delta, ship, graph } = options

  if (introPhase === 'warp-tunnel' || introPhase === 'big-bang') {
    state.active = false
    state.elapsed = 0
    return { shipScale: 1, shipAlpha: 0.98, shipWarpWake: 0 }
  }

  if (introPhase === 'flash-reveal' && !state.active) {
    if (graph.nodes[0]) {
      placeShipAtNode(ship, graph, 0, true)
    }
    const destX = ship.pos[0]
    const destY = ship.pos[1]
    const destZ = ship.pos[2]
    const anchorX = destX - WORMHOLE_EMERGE_TRAVEL_UNITS

    state.active = true
    state.elapsed = 0
    state.destPos = [destX, destY, destZ]
    state.anchorPos = [anchorX, destY, destZ]
    state.exitDir = [1, 0]

    ship.pos[0] = anchorX
    ship.pos[1] = destY
    ship.pos[2] = destZ
    ship.facingAngle = 0
    ship.vel = [0, 0, 0]
    ship.speed = 0
  }

  if (!state.active) {
    return { shipScale: 1, shipAlpha: 0.98, shipWarpWake: 0 }
  }

  state.elapsed += delta
  if (introPhase === 'flash-reveal' && state.elapsed > WORMHOLE_EMERGE_END_SEC) {
    state.elapsed = WORMHOLE_EMERGE_END_SEC
  }
  if (state.elapsed >= WORMHOLE_TOTAL_SEC) {
    state.active = false
    return { shipScale: 1, shipAlpha: 0.98, shipWarpWake: 0 }
  }

  // Sub-phase 1 (0..0.26s): Wormhole tears open at the origin berth before the ship breaches
  if (state.elapsed < WORMHOLE_DILATE_SEC && introPhase === 'flash-reveal') {
    ship.pos[0] = state.anchorPos[0]
    ship.pos[1] = state.anchorPos[1]
    return { shipScale: 0.22, shipAlpha: 0, shipWarpWake: 0 }
  }

  // Sub-phase 2 (0.26..1.35s): Ship emerges out of the wormhole and decelerates gently to rest at origin
  if (
    state.elapsed < WORMHOLE_EMERGE_END_SEC &&
    introPhase === 'flash-reveal'
  ) {
    const span = WORMHOLE_EMERGE_END_SEC - WORMHOLE_DILATE_SEC
    const emergeT = Math.min(1, Math.max(0, (state.elapsed - WORMHOLE_DILATE_SEC) / span))
    const easeOut = 1 - Math.pow(1 - emergeT, 3)
    const dist = WORMHOLE_EMERGE_TRAVEL_UNITS * easeOut
    ship.pos[0] = state.anchorPos[0] + dist
    ship.pos[1] = state.destPos[1]
    ship.facingAngle = 0

    const decelSpeed = (3 * WORMHOLE_EMERGE_TRAVEL_UNITS * Math.pow(1 - emergeT, 2)) / span
    ship.vel[0] = decelSpeed
    ship.vel[1] = 0
    ship.speed = decelSpeed

    const baseGrow = 0.24 + 0.76 * (1 - Math.pow(1 - emergeT, 2.8))
    const breachPop = Math.sin(emergeT * Math.PI) * 0.1
    const shipScale = baseGrow + breachPop
    const shipAlpha = Math.min(0.98, 0.18 + Math.min(1, emergeT / 0.18) * 0.8)
    const shipWarpWake = Math.max(0, 1 - emergeT * 0.9)
    return { shipScale, shipAlpha, shipWarpWake }
  }

  // Sub-phase 3 (1.35..2.25s): Ship rests stationary at origin while the wormhole seals behind it
  if (introPhase === 'await-takeover') {
    ship.pos[0] = state.destPos[0]
    ship.pos[1] = state.destPos[1]
    ship.vel = [0, 0, 0]
    ship.speed = 0
  }
  const residualWake = Math.max(
    0,
    (1 - (state.elapsed - WORMHOLE_EMERGE_END_SEC) / 0.35) * 0.2,
  )
  return { shipScale: 1, shipAlpha: 0.98, shipWarpWake: residualWake }
}

export function paintIntroWormholeExit(
  ctx: CanvasRenderingContext2D,
  chrBank: TimelineChrBank,
  state: TimelineWormholeExitState,
  options: {
    stageWidth: number
    stageHeight: number
    animationTime: number
    projectWorld: (point: Vec3, parallax?: number) => TimelineProjectedWorld
  },
) {
  if (!state.active) return
  const { stageWidth, stageHeight, animationTime, projectWorld } = options
  const projected = projectWorld(state.anchorPos, 1)
  if (
    !projected.visible ||
    Math.abs(projected.ndcX) > 1.5 ||
    Math.abs(projected.ndcY) > 1.5
  ) {
    return
  }

  const wx = Math.round(projected.x)
  const wy = Math.round(projected.y)
  const elapsed = state.elapsed

  let openScale = 1
  if (elapsed < WORMHOLE_DILATE_SEC) {
    const t = Math.max(0, elapsed / WORMHOLE_DILATE_SEC)
    openScale =
      t < 0.72 ? (t / 0.72) * 1.14 : 1.14 - ((t - 0.72) / 0.28) * 0.14
  } else if (elapsed < WORMHOLE_EMERGE_END_SEC) {
    openScale = 1 + Math.sin((elapsed - WORMHOLE_DILATE_SEC) * 10.5) * 0.045
  } else {
    const collapseT = Math.min(
      1,
      (elapsed - WORMHOLE_EMERGE_END_SEC) /
        (WORMHOLE_TOTAL_SEC - WORMHOLE_EMERGE_END_SEC),
    )
    openScale = Math.pow(1 - collapseT, 1.65)
  }

  const baseSize = Math.min(
    156,
    Math.max(96, Math.round(Math.min(stageWidth, stageHeight) * 0.26)),
  )
  const vortexSize = Math.max(8, Math.round(baseSize * openScale))
  const gateRadius = Math.max(6, Math.round(vortexSize * 0.56))

  ctx.save()
  ctx.imageSmoothingEnabled = false

  if (openScale > 0.04) {
    // 1. Event-horizon radial corona echoing the warp-tunnel palette
    const breachBoost =
      elapsed >= 0.22 && elapsed <= 1.05
        ? Math.sin(((elapsed - 0.22) / 0.83) * Math.PI) * 0.24
        : 0
    ctx.save()
    ctx.translate(wx, wy)
    ctx.globalCompositeOperation = 'lighter'
    const coronaR = Math.max(12, Math.round(gateRadius * 1.48))
    const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, coronaR)
    grad.addColorStop(
      0,
      `rgba(255, 248, 220, ${Math.min(0.85, 0.42 + breachBoost).toFixed(3)})`,
    )
    grad.addColorStop(
      0.42,
      `rgba(141, 219, 238, ${Math.min(0.65, 0.28 + breachBoost * 0.8).toFixed(3)})`,
    )
    grad.addColorStop(0.76, 'rgba(134, 170, 255, 0.14)')
    grad.addColorStop(1, 'rgba(3, 5, 13, 0)')
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.arc(0, 0, coronaR, 0, Math.PI * 2)
    ctx.fill()

    // 2. Counter-rotating SNES Warp Gate containment ring + 4 cardinal breach brackets
    ctx.rotate(-animationTime * 0.85 - elapsed * 0.7)
    ctx.strokeStyle = breachBoost > 0.08 ? '#ffe6a0' : '#8ddbee'
    ctx.lineWidth = 2
    ctx.globalAlpha = Math.min(0.95, (0.64 + breachBoost) * Math.min(1, openScale * 1.4))
    ctx.setLineDash([7, 5])
    ctx.beginPath()
    ctx.arc(0, 0, gateRadius, 0, Math.PI * 2)
    ctx.stroke()

    ctx.setLineDash([])
    ctx.lineWidth = 1.6
    const innerR = gateRadius * 0.84
    const outerR = gateRadius * 1.14
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2
      ctx.beginPath()
      ctx.moveTo(Math.cos(a) * innerR, Math.sin(a) * innerR)
      ctx.lineTo(Math.cos(a) * outerR, Math.sin(a) * outerR)
      ctx.stroke()
    }
    ctx.restore()

    // 3. Animated 16-bit swirling vortex sprite + glowing white-gold throat aperture
    ctx.save()
    ctx.translate(wx, wy)
    ctx.rotate(animationTime * 1.35 + elapsed * elapsed * 0.55)
    ctx.globalAlpha = Math.min(0.98, openScale * 1.25)
    const drewVortex = chrBank.drawAnimatedSprite(
      ctx,
      'singularity-vortex',
      vortexSize,
      animationTime * 1.5,
      0.35,
      { allowGlitch: false },
    )
    if (!drewVortex) {
      const fallback = chrBank.decodeBody('spiral-rift', '#8ddbee', '#ffe6a0')
      ctx.drawImage(
        fallback,
        Math.round(-vortexSize / 2),
        Math.round(-vortexSize / 2),
        vortexSize,
        vortexSize,
      )
    }
    ctx.restore()

    if (elapsed < 1.35) {
      const throatAlpha =
        (1 - Math.max(0, (elapsed - 0.35) / 1.0)) * Math.min(1, openScale * 1.2)
      const coreR = Math.max(3, Math.round(vortexSize * 0.13))
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      ctx.globalAlpha = throatAlpha * 0.88
      ctx.fillStyle = '#ffe6a0'
      ctx.beginPath()
      ctx.arc(wx, wy, coreR + 3, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.arc(wx, wy, coreR, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }
  }

  // 4. Breach shockwave ring & warp-tunnel dust streaks jetting along the ship's exit vector
  if (elapsed >= 0.25 && elapsed <= 1.55) {
    const dirScreenX = state.exitDir[0]
    const dirScreenY = -state.exitDir[1]
    const perpX = -dirScreenY
    const perpY = dirScreenX

    ctx.save()
    ctx.globalCompositeOperation = 'lighter'

    if (elapsed <= 0.96) {
      const shockT = (elapsed - 0.25) / 0.71
      const shockR = Math.round(12 + shockT * baseSize * 0.92)
      ctx.strokeStyle = shockT < 0.45 ? '#ffe6a0' : '#8ddbee'
      ctx.lineWidth = shockT < 0.35 ? 2.5 : 1.5
      ctx.globalAlpha = (1 - shockT) * 0.82
      ctx.beginPath()
      ctx.arc(wx, wy, shockR, 0, Math.PI * 2)
      ctx.stroke()
    }

    const wakeFade =
      elapsed < 1.15 ? 1 : Math.max(0, 1 - (elapsed - 1.15) / 0.4)
    for (let i = 0; i < 10; i++) {
      const cycle = ((elapsed * 2.6 + i * 0.137) % 1)
      const lateral = ((i % 5) - 2) * (6 + (i % 3) * 3) * openScale
      const startDist = 6 + cycle * baseSize * 0.78
      const streakLen = (14 + (i % 4) * 7) * (1 - cycle * 0.35)
      const sx = Math.round(wx + dirScreenX * startDist + perpX * lateral)
      const sy = Math.round(wy + dirScreenY * startDist + perpY * lateral)
      const ex = Math.round(sx + dirScreenX * streakLen)
      const ey = Math.round(sy + dirScreenY * streakLen)

      ctx.strokeStyle =
        i % 4 === 0 ? '#ffe6a0' : i % 2 === 0 ? '#8ddbee' : '#86aaff'
      ctx.lineWidth = i % 3 === 0 ? 2 : 1
      ctx.globalAlpha = Math.sin(cycle * Math.PI) * 0.82 * wakeFade
      ctx.beginPath()
      ctx.moveTo(sx, sy)
      ctx.lineTo(ex, ey)
      ctx.stroke()
    }
    ctx.restore()
  }

  // 5. Crisp 16-bit singularity slit flash as the wormhole pinches shut behind the ship
  const pinchStart = WORMHOLE_TOTAL_SEC - 0.38
  if (elapsed >= pinchStart) {
    const pinchT = Math.min(1, (elapsed - pinchStart) / 0.38)
    const flare = Math.sin(pinchT * Math.PI)
    const halfSpan = Math.max(4, Math.round(baseSize * 0.44 * (1 - pinchT * 0.55)))
    const spike = Math.max(2, Math.round(14 * flare))
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = flare * 0.92
    ctx.fillStyle = '#ffe6a0'
    ctx.fillRect(wx - halfSpan, wy - 1, halfSpan * 2, 2)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(wx - Math.round(halfSpan * 0.55), wy - 1, Math.round(halfSpan * 1.1), 2)
    ctx.fillRect(wx - 1, wy - spike, 2, spike * 2)
    ctx.restore()
  }

  ctx.restore()
}
