import type { TimelineCourseLayout } from './timelineCourseObjects'
import type {
  TimelineBranchId,
  TimelineSpacetimeGraph,
  TimelineSpacetimeNode,
} from './timelineSpacetimeGraph'

export type ShipControlInput = {
  /** Horizontal turn input (-1 left, +1 right) */
  steerX: number
  /** Vertical pitch input (-1 pitch down, +1 pitch up) */
  steerY: number
  /** Forward/reverse throttle (-1 reverse, +1 forward) */
  throttle: number
  /** Vertical 6DOF thruster strafe (-1 down, +1 up) */
  strafeY?: number
  /** All-stop retro-brake */
  braking?: boolean
  /** Whether boost is currently active */
  boosting: boolean
}

export type TimelineShipState = {
  pos: [number, number, number]
  yaw: number
  pitch: number
  roll: number
  speed: number
  shield: number
  shieldFlash: number
  ringBoostFlash: number
  ringBoostSpeed: number
  cameraShake: number
  shardsCollected: number
  ringsPassed: number
  statusBanner: string
  statusBannerTimer: number
  activeBranchId: TimelineBranchId
  nearestNodeIndex: number
  nextWaypointIndex: number
  lockedRetrocausalNodeIndex: number | null
  retrocausalJumpFlash: number
  lastManualInputAt: number
  initialized: boolean
}

const STANDOFF_DISTANCE = 24
// Paced so traversing a full branch takes minutes of real piloting, with boost/rings for bursts
const BASE_MAX_SPEED = 24
const BOOST_MAX_SPEED = 46
const YAW_TURN_RATE = 1.65
const PITCH_TURN_RATE = 1.25
const MAX_PITCH = 1.05
export const IDLE_AUTOPILOT_TIMEOUT_MS = 14_000

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

function wrapAngle(angle: number) {
  let wrapped = angle
  while (wrapped > Math.PI) wrapped -= Math.PI * 2
  while (wrapped < -Math.PI) wrapped += Math.PI * 2
  return wrapped
}

export function createTimelineShipState(): TimelineShipState {
  return {
    pos: [0, 1.5, -18],
    yaw: 0,
    pitch: 0,
    roll: 0,
    speed: 0,
    shield: 100,
    shieldFlash: 0,
    ringBoostFlash: 0,
    ringBoostSpeed: 0,
    cameraShake: 0,
    shardsCollected: 0,
    ringsPassed: 0,
    statusBanner: '',
    statusBannerTimer: 0,
    activeBranchId: 'trunk',
    nearestNodeIndex: 0,
    nextWaypointIndex: 1,
    lockedRetrocausalNodeIndex: null,
    retrocausalJumpFlash: 0,
    lastManualInputAt: 0,
    initialized: false,
  }
}

export function createShipKeyboardHelm() {
  const held = new Set<string>()
  const touch = { steerX: 0, steerY: 0, throttle: 0 }

  function syncControl(control: ShipControlInput) {
    const keySteerX =
      (held.has('d') || held.has('arrowright') ? 1 : 0) -
      (held.has('a') || held.has('arrowleft') ? 1 : 0)
    const keySteerY = (held.has('q') ? 1 : 0) - (held.has('e') ? 1 : 0)
    const keyThrottle =
      (held.has('w') || held.has('arrowup') ? 1 : 0) -
      (held.has('s') || held.has('arrowdown') ? 1 : 0)
    const keyStrafeY = (held.has('r') ? 1 : 0) - (held.has('f') ? 1 : 0)
    control.steerX = Math.abs(touch.steerX) > 0.01 ? touch.steerX : keySteerX
    control.steerY = Math.abs(touch.steerY) > 0.01 ? touch.steerY : keySteerY
    control.throttle =
      Math.abs(touch.throttle) > 0.01 ? touch.throttle : keyThrottle
    control.strafeY = keyStrafeY
    control.braking = held.has(' ')
  }

  return {
    onKeyDown(key: string, control: ShipControlInput) {
      const k = key.toLowerCase()
      if (
        k === 'w' ||
        k === 'a' ||
        k === 's' ||
        k === 'd' ||
        k === 'q' ||
        k === 'e' ||
        k === 'r' ||
        k === 'f' ||
        k === ' ' ||
        k === 'arrowup' ||
        k === 'arrowdown' ||
        k === 'arrowleft' ||
        k === 'arrowright'
      ) {
        held.add(k)
        syncControl(control)
        return true
      }
      return false
    },
    onKeyUp(key: string, control: ShipControlInput) {
      const k = key.toLowerCase()
      if (held.delete(k)) {
        syncControl(control)
        return true
      }
      return false
    },
    setTouchSteer(x: number, y: number, control: ShipControlInput) {
      touch.steerX = x
      touch.steerY = y
      syncControl(control)
    },
    setTouchThrottle(value: number, control: ShipControlInput) {
      touch.throttle = value
      syncControl(control)
    },
    clear(control: ShipControlInput) {
      held.clear()
      touch.steerX = 0
      touch.steerY = 0
      touch.throttle = 0
      syncControl(control)
    },
  }
}

export function startShipIdleAutopilotMonitor(options: {
  ship: TimelineShipState
  control: ShipControlInput
  canEngage: () => boolean
  onEngage: () => void
}) {
  const timer = window.setInterval(() => {
    const { ship, control, canEngage, onEngage } = options
    if (
      canEngage() &&
      ship.lastManualInputAt > 0 &&
      performance.now() - ship.lastManualInputAt > IDLE_AUTOPILOT_TIMEOUT_MS &&
      Math.abs(control.steerX) < 0.01 &&
      Math.abs(control.steerY) < 0.01 &&
      Math.abs(control.throttle) < 0.01
    ) {
      onEngage()
    }
  }, 1500)
  return () => window.clearInterval(timer)
}

export function getShipForwardVector(
  yaw: number,
  pitch: number,
): [number, number, number] {
  const cosPitch = Math.cos(pitch)
  return [Math.sin(yaw) * cosPitch, Math.sin(pitch), -Math.cos(yaw) * cosPitch]
}

export function placeShipAtNode(
  ship: TimelineShipState,
  graph: TimelineSpacetimeGraph,
  nodeIndex: number,
  faceNext = true,
) {
  const node = graph.nodes[nodeIndex] ?? graph.nodes[0]
  if (!node) return
  const outgoingEdge = graph.edges.find(
    e =>
      e.fromIndex === node.index &&
      (e.kind === 'causal' || e.kind === 'branch'),
  )
  const nextNode =
    (outgoingEdge ? graph.nodes[outgoingEdge.toIndex] : null) ??
    graph.nodes[Math.min(graph.publishedCount - 1, nodeIndex + 1)] ??
    node

  let dirX = nextNode.worldPos[0] - node.worldPos[0]
  let dirY = nextNode.worldPos[1] - node.worldPos[1]
  let dirZ = nextNode.worldPos[2] - node.worldPos[2]
  const len = Math.hypot(dirX, dirY, dirZ)
  if (!faceNext || len < 0.05) {
    dirX = 0
    dirY = 0
    dirZ = -1
  } else {
    dirX /= len
    dirY /= len
    dirZ /= len
  }

  ship.pos = [
    node.worldPos[0] - dirX * STANDOFF_DISTANCE,
    node.worldPos[1] - dirY * STANDOFF_DISTANCE + 1.2,
    node.worldPos[2] - dirZ * STANDOFF_DISTANCE,
  ]
  ship.yaw = Math.atan2(dirX, -dirZ)
  ship.pitch = clamp(Math.asin(clamp(dirY, -0.85, 0.85)), -MAX_PITCH, MAX_PITCH)
  ship.roll = 0
  ship.speed = 0
  ship.activeBranchId = node.branchId
  ship.nearestNodeIndex = node.index
  ship.nextWaypointIndex = nextNode.index
  ship.initialized = true
}

export function applyShipDragSteer(
  ship: TimelineShipState,
  deltaX: number,
  deltaY: number,
  viewportWidth: number,
  viewportHeight: number,
) {
  const yawDelta = (deltaX / Math.max(viewportWidth, 1)) * 2.4
  const pitchDelta = -(deltaY / Math.max(viewportHeight, 1)) * 1.85
  ship.yaw = wrapAngle(ship.yaw + yawDelta)
  ship.pitch = clamp(ship.pitch + pitchDelta, -MAX_PITCH, MAX_PITCH)
  ship.roll = clamp(ship.roll - yawDelta * 1.4, -0.45, 0.45)
  ship.lastManualInputAt = performance.now()
}

export function applyShipImpulseThrust(
  ship: TimelineShipState,
  impulse: number,
  boosting: boolean,
) {
  const maxSpeed = boosting ? BOOST_MAX_SPEED : BASE_MAX_SPEED
  ship.speed = clamp(ship.speed + impulse * 1.4, -maxSpeed * 0.65, maxSpeed)
  ship.lastManualInputAt = performance.now()
}

export function triggerRetrocausalJump(
  ship: TimelineShipState,
  graph: TimelineSpacetimeGraph,
  targetIndex: number,
): TimelineSpacetimeNode | null {
  const target = graph.nodes[targetIndex]
  if (!target) return null
  placeShipAtNode(ship, graph, targetIndex, true)
  ship.retrocausalJumpFlash = 1
  ship.statusBanner = 'RETROCAUSAL JUMP COMPLETE'
  ship.statusBannerTimer = 2.4
  return target
}

export function findNearestNode(
  ship: TimelineShipState,
  graph: TimelineSpacetimeGraph,
  publishedOnly = false,
): { node: TimelineSpacetimeNode | null; distance: number } {
  const limit = publishedOnly ? graph.publishedCount : graph.nodes.length
  let best: TimelineSpacetimeNode | null = null
  let bestDistSq = Number.POSITIVE_INFINITY

  for (let i = 0; i < limit; i++) {
    const node = graph.nodes[i]
    if (!node) continue
    const dx = node.worldPos[0] - ship.pos[0]
    const dy = node.worldPos[1] - ship.pos[1]
    const dz = node.worldPos[2] - ship.pos[2]
    const d2 = dx * dx + dy * dy + dz * dz
    if (d2 < bestDistSq) {
      bestDistSq = d2
      best = node
    }
  }
  return { node: best, distance: Math.sqrt(bestDistSq) }
}

function setBanner(ship: TimelineShipState, text: string, duration = 1.6) {
  ship.statusBanner = text
  ship.statusBannerTimer = duration
}

export function stepCourseInteractions(
  ship: TimelineShipState,
  course: TimelineCourseLayout,
  animationTime: number,
  delta: number,
  autopilotActive: boolean,
) {
  // Smooth shield regen and flash decays
  ship.shield = Math.min(100, ship.shield + delta * 3.8)
  ship.shieldFlash = Math.max(0, ship.shieldFlash - delta * 2.2)
  ship.ringBoostFlash = Math.max(0, ship.ringBoostFlash - delta * 1.8)
  ship.ringBoostSpeed = Math.max(0, ship.ringBoostSpeed - delta * 12)
  ship.cameraShake = Math.max(0, ship.cameraShake - delta * 4.5)
  ship.statusBannerTimer = Math.max(0, ship.statusBannerTimer - delta)

  // 1. Real 3D Tunnel Tube slipstream & wall-graze containment
  for (let tIdx = 0; tIdx < course.tunnels.length; tIdx++) {
    const tunnel = course.tunnels[tIdx]
    const bdx = ship.pos[0] - tunnel.boundingCenter[0]
    const bdy = ship.pos[1] - tunnel.boundingCenter[1]
    const bdz = ship.pos[2] - tunnel.boundingCenter[2]
    const br = tunnel.boundingRadius + 18
    if (bdx * bdx + bdy * bdy + bdz * bdz > br * br) continue

    for (let s = 0; s < tunnel.sections.length - 1; s++) {
      const a = tunnel.sections[s]
      const b = tunnel.sections[s + 1]
      const sx = b.center[0] - a.center[0]
      const sy = b.center[1] - a.center[1]
      const sz = b.center[2] - a.center[2]
      const segLenSq = sx * sx + sy * sy + sz * sz
      if (segLenSq < 0.01) continue
      const proj =
        ((ship.pos[0] - a.center[0]) * sx +
          (ship.pos[1] - a.center[1]) * sy +
          (ship.pos[2] - a.center[2]) * sz) /
        segLenSq
      if (proj < 0 || proj > 1) continue

      const cx = a.center[0] + sx * proj
      const cy = a.center[1] + sy * proj
      const cz = a.center[2] + sz * proj
      const rx = ship.pos[0] - cx
      const ry = ship.pos[1] - cy
      const rz = ship.pos[2] - cz
      const radialDist = Math.hypot(rx, ry, rz)
      if (radialDist < a.radius - 2.6) {
        // Inside clear hollow tunnel core — gentle slipstream boost
        ship.ringBoostSpeed = Math.max(ship.ringBoostSpeed, 8)
      } else if (
        radialDist < a.radius + 2.4 &&
        !autopilotActive &&
        animationTime - tunnel.lastHitAt > 0.75
      ) {
        tunnel.lastHitAt = animationTime
        ship.shield = Math.max(12, ship.shield - 8)
        ship.shieldFlash = 0.85
        ship.cameraShake = 0.75
        ship.speed *= 0.78
        // Nudge ship cleanly inward toward the tunnel centerline
        const inv = radialDist > 0.01 ? 1 / radialDist : 1
        ship.pos[0] -= rx * inv * 3.2
        ship.pos[1] -= ry * inv * 3.2
        ship.pos[2] -= rz * inv * 3.2
        setBanner(ship, 'TUNNEL WALL GRAZE!', 1.2)
      }
      break
    }
  }

  // 2. 3D Course objects (Boost Rings, Asteroids, Chrono-Shards, Patrol Drones)
  const objects = course.objects
  for (let i = 0; i < objects.length; i++) {
    const obj = objects[i]
    if (obj.collected) continue

    if (obj.kind === 'hazard-drone' && obj.orbitRadius > 0) {
      const a = animationTime * 0.9 + obj.phase
      obj.pos[0] = obj.basePos[0] + Math.cos(a) * obj.orbitRadius
      obj.pos[1] = obj.basePos[1] + Math.sin(a * 2) * (obj.orbitRadius * 0.45)
    }

    const dx = ship.pos[0] - obj.pos[0]
    const dy = ship.pos[1] - obj.pos[1]
    const dz = ship.pos[2] - obj.pos[2]
    const distSq = dx * dx + dy * dy + dz * dz
    const maxCheck = obj.radius + 6
    if (distSq > maxCheck * maxCheck) continue

    const dist = Math.sqrt(distSq)
    const cooldown = animationTime - obj.triggeredAt

    if (obj.kind === 'shard' && dist < obj.radius + 4.2) {
      obj.collected = true
      ship.shardsCollected += 1
      ship.shield = Math.min(100, ship.shield + 18)
      ship.ringBoostFlash = Math.max(ship.ringBoostFlash, 0.7)
      setBanner(ship, `CHRONO SHARD +1 (${ship.shardsCollected})`, 1.8)
    } else if (
      obj.kind === 'boost-ring' &&
      dist < obj.innerRadius + 2.2 &&
      cooldown > 2.2
    ) {
      obj.triggeredAt = animationTime
      ship.ringsPassed += 1
      ship.ringBoostSpeed = 22
      ship.ringBoostFlash = 1
      ship.shield = Math.min(100, ship.shield + 12)
      setBanner(ship, `CHRONO RING SURGE! x${ship.ringsPassed}`, 1.7)
    } else if (
      (obj.kind === 'asteroid' || obj.kind === 'hazard-drone') &&
      dist < obj.radius + 2.4 &&
      cooldown > 1.3 &&
      !autopilotActive
    ) {
      obj.triggeredAt = animationTime
      ship.shield = Math.max(
        8,
        ship.shield - (obj.kind === 'hazard-drone' ? 20 : 14),
      )
      ship.shieldFlash = 1
      ship.cameraShake = 1
      ship.speed *= 0.45
      const inv = dist > 0.01 ? 1 / dist : 1
      ship.pos[0] += dx * inv * 4.5
      ship.pos[1] += dy * inv * 4.5
      ship.pos[2] += dz * inv * 4.5
      setBanner(
        ship,
        obj.kind === 'hazard-drone'
          ? 'SPORK DRONE IMPACT!'
          : 'ASTEROID HULL IMPACT!',
        1.5,
      )
    }
  }
}

export function stepTimelineShipFlight(options: {
  ship: TimelineShipState
  graph: TimelineSpacetimeGraph
  control: ShipControlInput
  delta: number
  autopilotActive: boolean
  autopilotTargetIndex: number
  autopilotPhase: 'manual' | 'travel' | 'dwell'
}) {
  const {
    ship,
    graph,
    control,
    delta,
    autopilotActive,
    autopilotTargetIndex,
    autopilotPhase,
  } = options
  if (graph.nodes.length === 0) return

  if (!ship.initialized) {
    placeShipAtNode(ship, graph, 0, true)
  }

  if (ship.retrocausalJumpFlash > 0) {
    ship.retrocausalJumpFlash = Math.max(
      0,
      ship.retrocausalJumpFlash - delta * 1.4,
    )
  }

  const maxSpeed =
    (control.boosting ? BOOST_MAX_SPEED : BASE_MAX_SPEED) + ship.ringBoostSpeed

  if (autopilotActive && autopilotTargetIndex >= 0) {
    const target = graph.nodes[autopilotTargetIndex] ?? graph.nodes[0]
    if (target) {
      ship.nextWaypointIndex = target.index
      const toX = target.worldPos[0] - ship.pos[0]
      const toY = target.worldPos[1] - ship.pos[1]
      const toZ = target.worldPos[2] - ship.pos[2]
      const dist = Math.hypot(toX, toY, toZ)

      if (dist > 0.05) {
        const desiredYaw = Math.atan2(toX, -toZ)
        const desiredPitch = clamp(
          Math.asin(clamp(toY / dist, -0.9, 0.9)),
          -MAX_PITCH,
          MAX_PITCH,
        )
        const yawError = wrapAngle(desiredYaw - ship.yaw)
        const pitchError = desiredPitch - ship.pitch
        const turnEase = 1 - Math.exp(-delta * 3.2)
        ship.yaw = wrapAngle(ship.yaw + yawError * turnEase)
        ship.pitch = clamp(
          ship.pitch + pitchError * turnEase,
          -MAX_PITCH,
          MAX_PITCH,
        )
        const targetRoll = clamp(-yawError * 0.65, -0.38, 0.38)
        ship.roll += (targetRoll - ship.roll) * (1 - Math.exp(-delta * 4.5))
      }

      if (autopilotPhase === 'travel' && dist > STANDOFF_DISTANCE) {
        const cruiseCap = control.boosting ? 76 : 48
        const desiredSpeed = clamp(
          (dist - STANDOFF_DISTANCE) * 0.72,
          10,
          cruiseCap,
        )
        ship.speed += (desiredSpeed - ship.speed) * (1 - Math.exp(-delta * 3.6))
      } else {
        ship.speed *= Math.exp(-delta * 4.2)
      }
    }
  } else {
    const hasManualInput =
      Math.abs(control.steerX) > 0.01 ||
      Math.abs(control.steerY) > 0.01 ||
      Math.abs(control.throttle) > 0.01 ||
      Math.abs(control.strafeY ?? 0) > 0.01 ||
      Boolean(control.braking)
    if (hasManualInput) ship.lastManualInputAt = performance.now()

    const yawChange = control.steerX * YAW_TURN_RATE * delta
    const pitchChange = control.steerY * PITCH_TURN_RATE * delta
    ship.yaw = wrapAngle(ship.yaw + yawChange)
    ship.pitch = clamp(ship.pitch + pitchChange, -MAX_PITCH, MAX_PITCH)

    const targetRoll = clamp(-control.steerX * 0.38, -0.45, 0.45)
    ship.roll += (targetRoll - ship.roll) * (1 - Math.exp(-delta * 5.2))

    if (control.braking) {
      ship.speed *= Math.exp(-delta * 8.5)
      if (Math.abs(ship.speed) < 0.08) ship.speed = 0
    } else if (Math.abs(control.throttle) > 0.01) {
      const targetSpeed = control.throttle * maxSpeed
      ship.speed += (targetSpeed - ship.speed) * (1 - Math.exp(-delta * 4.2))
    } else if (ship.ringBoostSpeed > 1) {
      ship.speed +=
        (ship.ringBoostSpeed - ship.speed) * (1 - Math.exp(-delta * 3.5))
    } else {
      // Gentle Wing Commander/Elite flight-assist inertial glide damping
      ship.speed *= Math.exp(-delta * 1.35)
      if (Math.abs(ship.speed) < 0.05) ship.speed = 0
    }

    // 6DOF vertical thruster strafe (R / F)
    if (Math.abs(control.strafeY ?? 0) > 0.01) {
      ship.pos[1] += (control.strafeY ?? 0) * 14 * delta
    }
  }

  const [fx, fy, fz] = getShipForwardVector(ship.yaw, ship.pitch)
  ship.pos = [
    clamp(ship.pos[0] + fx * ship.speed * delta, -3600, 3600),
    clamp(ship.pos[1] + fy * ship.speed * delta, -1800, 1800),
    clamp(ship.pos[2] + fz * ship.speed * delta, -6800, 400),
  ]

  const nearestPublished = findNearestNode(ship, graph, true)
  if (nearestPublished.node) {
    ship.nearestNodeIndex = nearestPublished.node.index
    ship.activeBranchId = nearestPublished.node.branchId
    if (!autopilotActive) {
      const nextEdge = graph.edges.find(
        e =>
          e.fromIndex === nearestPublished.node?.index &&
          (e.kind === 'causal' || e.kind === 'branch'),
      )
      ship.nextWaypointIndex = nextEdge
        ? nextEdge.toIndex
        : Math.min(graph.publishedCount - 1, nearestPublished.node.index + 1)
    }
  }

  const nearestAny = findNearestNode(ship, graph, false)
  if (
    nearestAny.node &&
    nearestAny.node.retrocausalTargetIndex !== null &&
    nearestAny.distance < 48
  ) {
    ship.lockedRetrocausalNodeIndex = nearestAny.node.index
  } else {
    ship.lockedRetrocausalNodeIndex = null
  }
}
