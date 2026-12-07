import type { TimelineAutopilotPhase } from './timelinePortalFlight'

export type Vec3 = [number, number, number]

export type TimelineTemporalTarget = {
  x: number
  y: number
  z: number
  scale: number
}

export type ProjectedPoint = {
  x: number
  y: number
  pixelsPerUnit: number
  visible: boolean
}

export type TimelineTemporalState = {
  temporalTime: number
  currentStrength: number
  arrivalProgress: number
  eraRiftProgress: number
  observedAutopilotPhase: TimelineAutopilotPhase
  observedEraAccent: string
}

const warpRingIndexes = Array.from({ length: 12 }, (_, index) => index)
const timeEchoIndexes = [0, 1, 2]
const eraRiftIndexes = [0, 1]
const flareIndexes = [0, 1]

function clamp01(value: number) {
  return Math.min(1, Math.max(0, value))
}

export function createTimelineTemporalState(): TimelineTemporalState {
  return {
    temporalTime: 0,
    currentStrength: 0,
    arrivalProgress: 1,
    eraRiftProgress: 1,
    observedAutopilotPhase: 'manual',
    observedEraAccent: '',
  }
}

export function syncTimelineTemporalTriggers(
  state: TimelineTemporalState,
  autopilotPhase: TimelineAutopilotPhase,
  eraAccent: string,
  motionEnabled: boolean,
) {
  let triggered = false
  if (autopilotPhase !== state.observedAutopilotPhase) {
    if (autopilotPhase === 'dwell') {
      state.arrivalProgress = motionEnabled ? 0 : 1
    }
    state.observedAutopilotPhase = autopilotPhase
    triggered = true
  }
  if (eraAccent !== state.observedEraAccent) {
    if (state.observedEraAccent) {
      state.eraRiftProgress = motionEnabled ? 0 : 1
    }
    state.observedEraAccent = eraAccent
    triggered = true
  }
  return triggered
}

export function stepTimelineTemporalState(
  state: TimelineTemporalState,
  delta: number,
  effectStrength: number,
  viewMode: 'travel' | 'map',
  motionEnabled: boolean,
) {
  const frameDelta = Math.min(delta, 0.05)
  const targetStrength =
    motionEnabled && viewMode === 'travel' ? clamp01(effectStrength) : 0
  const strengthEase = 1 - Math.exp(-frameDelta * 5.6)
  state.currentStrength +=
    (targetStrength - state.currentStrength) * strengthEase
  if (state.currentStrength < 0.001 && targetStrength === 0) {
    state.currentStrength = 0
  }
  if (state.currentStrength > 0) state.temporalTime += frameDelta
  if (state.arrivalProgress < 1) {
    state.arrivalProgress = clamp01(state.arrivalProgress + frameDelta / 1.65)
  }
  if (state.eraRiftProgress < 1) {
    state.eraRiftProgress = clamp01(state.eraRiftProgress + frameDelta / 2.05)
  }

  return (
    state.currentStrength > 0 ||
    Math.abs(targetStrength - state.currentStrength) > 0.002 ||
    state.arrivalProgress < 1 ||
    state.eraRiftProgress < 1
  )
}

function getWarpRing(
  state: TimelineTemporalState,
  index: number,
  cameraPosition: Vec3,
  eraAccent: string,
  portraitMobile: boolean,
) {
  const count = portraitMobile ? 8 : warpRingIndexes.length
  const progress =
    (index / count +
      state.temporalTime * (0.12 + state.currentStrength * 0.16)) %
    1
  const radius = (2.2 + progress * 3.2) * (portraitMobile ? 0.78 : 1)
  return {
    position: [
      cameraPosition[0] +
        Math.sin(index * 1.7 + state.temporalTime * 0.32) * progress * 0.28,
      cameraPosition[1] +
        Math.cos(index * 1.3 + state.temporalTime * 0.26) * progress * 0.2,
      cameraPosition[2] - 3.8 - progress * 38,
    ] as Vec3,
    radius,
    rotation:
      index * 0.47 + state.temporalTime * (index % 2 === 0 ? 0.11 : -0.08),
    opacity:
      state.currentStrength *
      Math.sin(progress * Math.PI) *
      (index % 3 === 0 ? 0.16 : 0.09),
    color:
      index % 3 === 0 ? eraAccent : index % 2 === 0 ? '#67e8f9' : '#c084fc',
  }
}

function getTimeEcho(
  state: TimelineTemporalState,
  index: number,
  targetWorldPosition: Vec3 | null,
  targetScale: number,
) {
  const progress =
    (state.temporalTime * 0.24 + index / timeEchoIndexes.length) % 1
  const radius = targetScale * (1.08 + progress * 1.15)
  return {
    position: targetWorldPosition
      ? ([
          targetWorldPosition[0],
          targetWorldPosition[1],
          targetWorldPosition[2] + index * 0.08,
        ] as Vec3)
      : ([0, 0, -100] as Vec3),
    radius,
    opacity: state.currentStrength * (1 - progress) * 0.14,
  }
}

function getArrivalPulse(state: TimelineTemporalState, targetScale: number) {
  const eased = 1 - Math.pow(1 - state.arrivalProgress, 3)
  const radius = targetScale * (1.15 + eased * 3.6)
  return {
    radius,
    opacity:
      Math.sin(state.arrivalProgress * Math.PI) *
      (1 - state.arrivalProgress) *
      0.34,
  }
}

function getEraRift(
  state: TimelineTemporalState,
  index: number,
  cameraPosition: Vec3,
  portraitMobile: boolean,
) {
  const progress = clamp01(state.eraRiftProgress - index * 0.12)
  const radius = 1.8 + progress * (portraitMobile ? 9 : 14)
  return {
    position: [
      cameraPosition[0],
      cameraPosition[1],
      cameraPosition[2] - 7 - index * 0.8,
    ] as Vec3,
    radius,
    opacity:
      Math.sin(progress * Math.PI) *
      (1 - progress) *
      (index === 0 ? 0.38 : 0.22),
  }
}

function getBackgroundFlare(
  state: TimelineTemporalState,
  index: number,
  cameraPosition: Vec3,
  portraitMobile: boolean,
) {
  const cycle = (state.temporalTime * 0.045 + (index === 0 ? 0.18 : 0.62)) % 1
  const pulse = cycle < 0.075 ? Math.sin((cycle / 0.075) * Math.PI) : 0
  const horizontalOffset = (index === 0 ? -1 : 1) * (portraitMobile ? 3.1 : 7.2)
  const verticalOffset = index === 0 ? 3.6 : -2.8
  const radius = 0.55 + pulse * 2.6
  return {
    position: [
      cameraPosition[0] + horizontalOffset,
      cameraPosition[1] + verticalOffset,
      cameraPosition[2] - 22 - index * 7,
    ] as Vec3,
    radius,
    opacity: pulse * state.currentStrength * 0.28,
  }
}

function strokeRetroRing(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
  opacity: number,
  lineWidth: number,
  dashed = false,
) {
  if (opacity <= 0.004 || radius < 1.5 || radius > 2400) return
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = clamp01(opacity)
  ctx.strokeStyle = color
  ctx.lineWidth = Math.max(1, lineWidth)
  if (dashed) ctx.setLineDash([4, 4])
  ctx.beginPath()
  ctx.arc(Math.round(x), Math.round(y), Math.round(radius), 0, Math.PI * 2)
  ctx.stroke()
  ctx.restore()
}

export function paintTimelineTemporalEffects(
  ctx: CanvasRenderingContext2D,
  state: TimelineTemporalState,
  options: {
    cameraPosition: Vec3
    target: TimelineTemporalTarget | null
    railPosition: Vec3
    sceneScale: number
    autopilotPhase: TimelineAutopilotPhase
    eraAccent: string
    viewMode: 'travel' | 'map'
    motionEnabled: boolean
    portraitMobile: boolean
    projectWorld: (worldPoint: Vec3) => ProjectedPoint
  },
) {
  if (options.viewMode !== 'travel' || !options.motionEnabled) return

  const targetWorldPosition: Vec3 | null = options.target
    ? [
        (options.railPosition[0] + options.target.x) * options.sceneScale,
        (options.railPosition[1] + options.target.y) * options.sceneScale,
        (options.railPosition[2] + options.target.z) * options.sceneScale,
      ]
    : null
  const targetScale = options.target?.scale ?? 1

  for (const index of warpRingIndexes) {
    if (options.portraitMobile && index >= 8) continue
    const ring = getWarpRing(
      state,
      index,
      options.cameraPosition,
      options.eraAccent,
      options.portraitMobile,
    )
    const projected = options.projectWorld(ring.position)
    if (!projected.visible) continue
    strokeRetroRing(
      ctx,
      projected.x,
      projected.y,
      ring.radius * projected.pixelsPerUnit,
      ring.color,
      ring.opacity,
      1.25,
      index % 2 === 1,
    )
  }

  if (state.currentStrength > 0.05) {
    for (const index of flareIndexes) {
      const flare = getBackgroundFlare(
        state,
        index,
        options.cameraPosition,
        options.portraitMobile,
      )
      const projected = options.projectWorld(flare.position)
      if (!projected.visible) continue
      strokeRetroRing(
        ctx,
        projected.x,
        projected.y,
        flare.radius * projected.pixelsPerUnit,
        index === 0 ? '#fef08a' : '#f0abfc',
        flare.opacity,
        2,
      )
    }
  }

  if (targetWorldPosition && options.autopilotPhase === 'travel') {
    for (const index of timeEchoIndexes) {
      const echo = getTimeEcho(state, index, targetWorldPosition, targetScale)
      const projected = options.projectWorld(echo.position)
      if (!projected.visible) continue
      strokeRetroRing(
        ctx,
        projected.x,
        projected.y,
        echo.radius * projected.pixelsPerUnit,
        index % 2 === 0 ? options.eraAccent : '#f0abfc',
        echo.opacity,
        1.5,
      )
    }
  }

  if (targetWorldPosition && state.arrivalProgress < 1) {
    const arrival = getArrivalPulse(state, targetScale)
    const projected = options.projectWorld(targetWorldPosition)
    if (projected.visible) {
      strokeRetroRing(
        ctx,
        projected.x,
        projected.y,
        arrival.radius * projected.pixelsPerUnit,
        '#f8fafc',
        arrival.opacity,
        2.25,
      )
    }
  }

  if (state.eraRiftProgress < 1) {
    for (const index of eraRiftIndexes) {
      const rift = getEraRift(
        state,
        index,
        options.cameraPosition,
        options.portraitMobile,
      )
      const projected = options.projectWorld(rift.position)
      if (!projected.visible) continue
      strokeRetroRing(
        ctx,
        projected.x,
        projected.y,
        rift.radius * projected.pixelsPerUnit,
        index === 0 ? options.eraAccent : '#f0abfc',
        rift.opacity,
        2,
        index === 1,
      )
    }
  }
}
