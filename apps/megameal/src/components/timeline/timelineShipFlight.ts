import {
  TIMELINE_REALMS,
  type TimelineBranchId,
  type TimelineRealmId,
  type TimelineSceneMode,
  type TimelineSpacetimeGraph,
  type TimelineSpacetimeNode,
} from './timelineSpacetimeGraph'

export type ShipControlInput = {
  /** Horizontal input (-1 left, +1 right) */
  steerX: number
  /** Vertical input (-1 down, +1 up) */
  steerY: number
  /** Auxiliary depth/vertical input (Q/E in vortex mode) */
  auxY?: number
  /** All-stop retro-brake */
  braking?: boolean
  /** Whether warp boost is active */
  boosting: boolean
}

export type TimelineShipState = {
  currentRealmId: TimelineRealmId
  sceneMode: TimelineSceneMode
  pos: [number, number, number]
  vel: [number, number, number]
  /** 2D ship facing angle in sidescroller/fault-line modes */
  facingAngle: number
  yaw: number
  pitch: number
  roll: number
  speed: number
  horrorProximity: number
  cameraShake: number
  statusBanner: string
  statusBannerTimer: number
  activeBranchId: TimelineBranchId
  nearestNodeIndex: number
  nextWaypointIndex: number
  lockedRetrocausalNodeIndex: number | null
  retrocausalJumpFlash: number
  lastPortalJumpAt: number
  lastManualInputAt: number
  initialized: boolean
}

const CRUISE_SPEED_2D = 430
const BOOST_SPEED_2D = 980
const CRUISE_SPEED_VORTEX_Z = 480
const BOOST_SPEED_VORTEX_Z = 1120
const VORTEX_STRAFE_SPEED = 420
export const IDLE_AUTOPILOT_TIMEOUT_MS = 16_000

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

export function createShipCockpitHandlers(options: {
  ship: TimelineShipState
  control: ShipControlInput
  helm: ReturnType<typeof createShipKeyboardHelm>
  getGraph: () => TimelineSpacetimeGraph
  getMaxWheel: () => number
  getSelectedIndex: () => number
  getIsBoosting: () => boolean
  startMedia: () => void
  pauseAutopilotPreserveBoost: () => void
  onActionChange: (active: boolean) => void
  onRealmChange: (realmId: TimelineRealmId) => void
  onWheelJump: (index: number) => void
}) {
  const syncAction = () => options.onActionChange(Boolean(options.control.braking))
  return {
    steer(x: number, y: number) {
      if (x !== 0 || y !== 0) {
        options.startMedia()
        options.pauseAutopilotPreserveBoost()
      }
      options.helm.setTouchSteer(x, y, options.control)
    },
    nudge(x: number, y: number) {
      options.startMedia()
      options.pauseAutopilotPreserveBoost()
      applyShipDirectionalNudge(options.ship, x, y, options.getIsBoosting())
    },
    setAction(active: boolean) {
      if (active) {
        options.startMedia()
        options.pauseAutopilotPreserveBoost()
      }
      options.helm.setTouchAction(active, options.control)
      syncAction()
    },
    pulseAction() {
      options.startMedia()
      options.pauseAutopilotPreserveBoost()
      options.helm.pulseTouchAction(options.control, 150, syncAction)
      syncAction()
    },
    recenter() {
      options.pauseAutopilotPreserveBoost()
      const selected = options.getSelectedIndex()
      const targetIdx = clamp(
        selected >= 0 ? selected : options.ship.nearestNodeIndex,
        0,
        options.getMaxWheel(),
      )
      placeShipAtNode(options.ship, options.getGraph(), targetIdx, true)
      options.onRealmChange(options.ship.currentRealmId)
    },
    selectStage(realmId: TimelineRealmId) {
      const graph = options.getGraph()
      const firstNode = graph.nodes.find(n => n.realmId === realmId && !n.isRedacted)
      if (!firstNode) return
      options.pauseAutopilotPreserveBoost()
      placeShipAtNode(options.ship, graph, firstNode.index, true)
      options.onRealmChange(realmId)
      options.onWheelJump(firstNode.index)
    },
  }
}

export function createTimelineShipState(): TimelineShipState {
  return {
    currentRealmId: 'primordial-seam',
    sceneMode: 'fault-line',
    pos: [-420, 0, 0],
    vel: [0, 0, 0],
    facingAngle: 0,
    yaw: 0,
    pitch: 0,
    roll: 0,
    speed: 0,
    horrorProximity: 0,
    cameraShake: 0,
    statusBanner: '',
    statusBannerTimer: 0,
    activeBranchId: 'trunk',
    nearestNodeIndex: 0,
    nextWaypointIndex: 1,
    lockedRetrocausalNodeIndex: null,
    retrocausalJumpFlash: 0,
    lastPortalJumpAt: -10,
    lastManualInputAt: 0,
    initialized: false,
  }
}

export function createShipKeyboardHelm() {
  const held = new Set<string>()
  const touch = { steerX: 0, steerY: 0, throttle: 0, action: false }
  let actionPulseActive = false
  let actionPulseTimer: number | null = null

  function syncControl(control: ShipControlInput) {
    const keyX =
      (held.has('d') || held.has('arrowright') ? 1 : 0) -
      (held.has('a') || held.has('arrowleft') ? 1 : 0)
    const keyY =
      (held.has('w') || held.has('arrowup') ? 1 : 0) -
      (held.has('s') || held.has('arrowdown') ? 1 : 0)
    const auxY =
      (held.has('q') || held.has('r') ? 1 : 0) -
      (held.has('e') || held.has('f') ? 1 : 0)

    control.steerX = Math.abs(touch.steerX) > 0.01 ? touch.steerX : keyX
    control.steerY =
      Math.abs(touch.steerY) > 0.01
        ? touch.steerY
        : Math.abs(touch.throttle) > 0.01
          ? touch.throttle
          : keyY
    control.auxY = auxY
    control.braking = held.has(' ') || touch.action || actionPulseActive
  }

  function clearPulseTimer() {
    if (actionPulseTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(actionPulseTimer)
    }
    actionPulseTimer = null
    actionPulseActive = false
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
    setTouchAction(active: boolean, control: ShipControlInput) {
      if (active) clearPulseTimer()
      touch.action = active
      syncControl(control)
    },
    pulseTouchAction(
      control: ShipControlInput,
      durationMs = 150,
      onEnd?: () => void,
    ) {
      clearPulseTimer()
      actionPulseActive = true
      syncControl(control)
      if (typeof window !== 'undefined') {
        actionPulseTimer = window.setTimeout(() => {
          actionPulseTimer = null
          actionPulseActive = false
          syncControl(control)
          onEnd?.()
        }, durationMs)
      }
    },
    clear(control: ShipControlInput) {
      clearPulseTimer()
      held.clear()
      touch.steerX = 0
      touch.steerY = 0
      touch.throttle = 0
      touch.action = false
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
      Math.abs(control.steerY) < 0.01
    ) {
      onEngage()
    }
  }, 1500)
  return () => window.clearInterval(timer)
}

export function placeShipAtNode(
  ship: TimelineShipState,
  graph: TimelineSpacetimeGraph,
  nodeIndex: number,
  withStandOff = true,
) {
  const node = graph.nodes[nodeIndex] ?? graph.nodes[0]
  if (!node) return
  const realm = TIMELINE_REALMS[node.realmId]
  ship.currentRealmId = node.realmId
  ship.sceneMode = realm.sceneMode
  ship.activeBranchId = node.branchId
  ship.nearestNodeIndex = node.index
  ship.nextWaypointIndex = Math.min(graph.publishedCount - 1, nodeIndex + 1)

  if (realm.sceneMode === 'spiral-vortex') {
    ship.pos = [
      node.worldPos[0],
      node.worldPos[1],
      node.worldPos[2] + (withStandOff ? 520 : 280),
    ]
  } else {
    ship.pos = [
      node.worldPos[0] - (withStandOff ? 340 : 0),
      node.worldPos[1],
      0,
    ]
  }
  ship.vel = [0, 0, 0]
  ship.speed = 0
  ship.facingAngle = 0
  ship.roll = 0
  ship.initialized = true
}

export function applyShipDragSteer(
  ship: TimelineShipState,
  deltaX: number,
  deltaY: number,
  viewportWidth: number,
  viewportHeight: number,
) {
  const scaleX = (deltaX / Math.max(viewportWidth, 1)) * 1800
  const scaleY = -(deltaY / Math.max(viewportHeight, 1)) * 1400
  if (ship.sceneMode === 'spiral-vortex') {
    ship.vel[0] = clamp(ship.vel[0] + scaleX * 0.65, -620, 620)
    ship.vel[1] = clamp(ship.vel[1] + scaleY * 0.65, -620, 620)
  } else {
    ship.vel[0] = clamp(ship.vel[0] + scaleX, -900, 900)
    ship.vel[1] = clamp(ship.vel[1] + scaleY, -900, 900)
  }
  ship.lastManualInputAt = performance.now()
}

export function applyShipDirectionalNudge(
  ship: TimelineShipState,
  dirX: number,
  dirY: number,
  boosting: boolean,
) {
  const cap = boosting ? BOOST_SPEED_2D : CRUISE_SPEED_2D
  const strength = boosting ? 540 : 320
  ship.vel[0] = clamp(ship.vel[0] + dirX * strength, -cap, cap)
  ship.vel[1] = clamp(ship.vel[1] + dirY * strength, -cap, cap)
  ship.lastManualInputAt = performance.now()
}

export function applyShipImpulseThrust(
  ship: TimelineShipState,
  impulse: number,
  boosting: boolean,
) {
  if (ship.sceneMode === 'spiral-vortex') {
    const cap = boosting ? BOOST_SPEED_VORTEX_Z : CRUISE_SPEED_VORTEX_Z
    ship.vel[2] = clamp(ship.vel[2] - impulse * 34, -cap, cap * 0.75)
  } else {
    const cap = boosting ? BOOST_SPEED_2D : CRUISE_SPEED_2D
    const ca = Math.cos(ship.facingAngle)
    const sa = Math.sin(ship.facingAngle)
    ship.vel[0] = clamp(ship.vel[0] + ca * impulse * 30, -cap, cap)
    ship.vel[1] = clamp(ship.vel[1] + sa * impulse * 30, -cap, cap)
  }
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
  ship.statusBanner = `ENTERING ${TIMELINE_REALMS[target.realmId].name.toUpperCase()}`
  ship.statusBannerTimer = 2.8
  return target
}

export function findNearestNodeInRealm(
  ship: TimelineShipState,
  graph: TimelineSpacetimeGraph,
  publishedOnly = false,
): { node: TimelineSpacetimeNode | null; distance: number } {
  const limit = publishedOnly ? graph.publishedCount : graph.nodes.length
  let best: TimelineSpacetimeNode | null = null
  let bestDistSq = Number.POSITIVE_INFINITY

  for (let i = 0; i < limit; i++) {
    const node = graph.nodes[i]
    if (!node || node.realmId !== ship.currentRealmId) continue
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

export function stepDeepSpaceEnvironment(
  ship: TimelineShipState,
  graph: TimelineSpacetimeGraph,
  animationTime: number,
  delta: number,
) {
  ship.cameraShake = Math.max(0, ship.cameraShake - delta * 3.2)
  ship.statusBannerTimer = Math.max(0, ship.statusBannerTimer - delta)

  // 1. Check proximity to lurking Deep-Space Horrors (eerie corruption & gravitational tremor!)
  let maxHorror = 0
  for (let i = 0; i < graph.ambientEntities.length; i++) {
    const ent = graph.ambientEntities[i]
    if (
      ent.realmId !== ship.currentRealmId ||
      (ent.kind !== 'leviathan' && ent.kind !== 'void-tentacle')
    ) {
      continue
    }
    const px = ent.pos[0] + Math.sin(animationTime * 0.08 + ent.phase) * 240
    const py = ent.pos[1] + Math.cos(animationTime * 0.06 + ent.phase) * 160
    const dx =
      (ship.pos[0] * ent.parallax - px * ent.parallax) /
      Math.max(0.25, ent.parallax)
    const dy =
      (ship.pos[1] * ent.parallax - py * ent.parallax) /
      Math.max(0.25, ent.parallax)
    const dz = ship.sceneMode === 'spiral-vortex' ? ship.pos[2] - ent.pos[2] : 0
    const dist = Math.hypot(dx, dy, dz)
    const auraRange = ent.baseSize * 2.4
    if (dist < auraRange) {
      const strength = (1 - dist / auraRange) * ent.corruptionAura
      if (strength > maxHorror) maxHorror = strength
    }
  }

  // Straying far off the fault-line into the pitch-black Hunger Void also raises eerie dread
  if (ship.sceneMode === 'fault-line') {
    const voidDepth = Math.max(0, (Math.abs(ship.pos[1]) - 1500) / 2200)
    maxHorror = Math.max(maxHorror, clamp(voidDepth * 0.75, 0, 0.85))
  }
  ship.horrorProximity +=
    (maxHorror - ship.horrorProximity) * (1 - Math.exp(-delta * 2.5))
  if (ship.horrorProximity > 0.58 && ship.statusBannerTimer <= 0) {
    ship.cameraShake = Math.max(ship.cameraShake, 0.28)
    ship.statusBanner = 'SOMETHING VAST STIRS IN THE VOID'
    ship.statusBannerTimer = 2.6
  }

  // 2. Check physical Warp Zones between levels / eras / alternate timelines!
  if (animationTime - ship.lastPortalJumpAt > 3.0) {
    for (let i = 0; i < graph.portals.length; i++) {
      const portal = graph.portals[i]
      if (portal.fromRealmId !== ship.currentRealmId) continue
      const dx = ship.pos[0] - portal.pos[0]
      const dy = ship.pos[1] - portal.pos[1]
      const dz = ship.pos[2] - portal.pos[2]
      if (dx * dx + dy * dy + dz * dz < 250 * 250) {
        ship.lastPortalJumpAt = animationTime
        placeShipAtNode(ship, graph, portal.targetNodeIndex, true)
        ship.retrocausalJumpFlash = 1
        const destRealm = TIMELINE_REALMS[portal.toRealmId]
        ship.statusBanner = `WARP ZONE → ${destRealm.name.toUpperCase()} (${destRealm.physics.label})`
        ship.statusBannerTimer = 3.4
        break
      }
    }
  }
}

export function stepTimelineShipFlight(options: {
  ship: TimelineShipState
  graph: TimelineSpacetimeGraph
  control: ShipControlInput
  invertControls?: boolean
  delta: number
  autopilotActive: boolean
  autopilotTargetIndex: number
  autopilotPhase: 'manual' | 'travel' | 'dwell'
}) {
  const {
    ship,
    graph,
    control,
    invertControls = false,
    delta,
    autopilotActive,
    autopilotTargetIndex,
    autopilotPhase,
  } = options
  if (graph.nodes.length === 0) return

  if (!ship.initialized) {
    placeShipAtNode(ship, graph, 0, true)
  }

  const realm = TIMELINE_REALMS[ship.currentRealmId]
  ship.sceneMode = realm.sceneMode

  if (ship.retrocausalJumpFlash > 0) {
    ship.retrocausalJumpFlash = Math.max(
      0,
      ship.retrocausalJumpFlash - delta * 1.1,
    )
  }

  if (autopilotActive && autopilotTargetIndex >= 0) {
    const target = graph.nodes[autopilotTargetIndex] ?? graph.nodes[0]
    if (target) {
      // If autopilot chooses a star in another realm, warp through the spacetime rift cleanly!
      if (target.realmId !== ship.currentRealmId) {
        placeShipAtNode(ship, graph, target.index, true)
        ship.retrocausalJumpFlash = 0.85
        ship.statusBanner = `DRIFTING INTO ${TIMELINE_REALMS[target.realmId].name.toUpperCase()}`
        ship.statusBannerTimer = 2.6
        return
      }

      ship.nextWaypointIndex = target.index
      const standOffZ = realm.sceneMode === 'spiral-vortex' ? 480 : 0
      const goalX = target.worldPos[0]
      const goalY = target.worldPos[1]
      const goalZ = target.worldPos[2] + standOffZ
      const dx = goalX - ship.pos[0]
      const dy = goalY - ship.pos[1]
      const dz = goalZ - ship.pos[2]
      const dist = Math.hypot(dx, dy, dz)

      if (autopilotPhase === 'travel' && dist > 95) {
        const cap = control.boosting ? 1150 : 620
        const desiredSpeed = clamp(dist * 0.55, 110, cap)
        const inv = 1 / dist
        const tx = dx * inv * desiredSpeed
        const ty = dy * inv * desiredSpeed
        const tz = dz * inv * desiredSpeed
        const ease = 1 - Math.exp(-delta * 2.6)
        ship.vel[0] += (tx - ship.vel[0]) * ease
        ship.vel[1] += (ty - ship.vel[1]) * ease
        ship.vel[2] += (tz - ship.vel[2]) * ease
      } else {
        // Quiet, weightless drift in vast space when dwelling
        const damp = Math.exp(-delta * 3.2)
        ship.vel[0] *= damp
        ship.vel[1] *= damp
        ship.vel[2] *= damp
      }
    }
  } else {
    const hasInput =
      Math.abs(control.steerX) > 0.01 ||
      Math.abs(control.steerY) > 0.01 ||
      Math.abs(control.auxY ?? 0) > 0.01 ||
      Boolean(control.braking)
    if (hasInput) ship.lastManualInputAt = performance.now()

    if (control.braking) {
      // Pause / retro-brake: drift gently to stillness in the silent void
      const brake = Math.exp(-delta * 6.5)
      ship.vel[0] *= brake
      ship.vel[1] *= brake
      ship.vel[2] *= brake
    } else if (realm.sceneMode === 'spiral-vortex') {
      // Spiral Nebula Vortex: W/S plunges into/out of deep Z; A/D & Q/E glide across X/Y
      const maxZ = control.boosting
        ? BOOST_SPEED_VORTEX_Z
        : CRUISE_SPEED_VORTEX_Z
      const maxXY = control.boosting
        ? VORTEX_STRAFE_SPEED * 1.65
        : VORTEX_STRAFE_SPEED
      const accel = 1 - Math.exp(-delta * 3.4)

      if (Math.abs(control.steerX) > 0.01) {
        ship.vel[0] += (control.steerX * maxXY - ship.vel[0]) * accel
      } else {
        ship.vel[0] *= Math.exp(-delta * 1.8)
      }

      const vertInput =
        Math.abs(control.auxY ?? 0) > 0.01 ? control.auxY ?? 0 : 0
      if (Math.abs(vertInput) > 0.01) {
        ship.vel[1] += (vertInput * maxXY - ship.vel[1]) * accel
      } else {
        ship.vel[1] *= Math.exp(-delta * 1.8)
      }

      if (Math.abs(control.steerY) > 0.01) {
        ship.vel[2] += (-control.steerY * maxZ - ship.vel[2]) * accel
      } else {
        ship.vel[2] *= Math.exp(-delta * 1.3)
      }
    } else {
      // Per-level physics profile — every era & alternate timeline feels distinct to fly!
      const physics = realm.physics
      const invSign = invertControls ? -1 : 1
      const rawX = control.steerX * invSign
      const rawY = control.steerY * invSign

      if (physics.newtonian) {
        // Stage III: True low-drag Newtonian vacuum — weak ion thrusters + Brown-Dwarf slingshots!
        const thrust = control.boosting ? physics.accel * 2.2 : physics.accel
        ship.vel[0] = clamp(
          ship.vel[0] + rawX * thrust * delta,
          -physics.maxSpeed,
          physics.maxSpeed,
        )
        ship.vel[1] = clamp(
          ship.vel[1] + rawY * thrust * delta,
          -physics.maxSpeed,
          physics.maxSpeed,
        )
        const tinyDrag = Math.exp(-delta * physics.drag)
        ship.vel[0] *= tinyDrag
        ship.vel[1] *= tinyDrag
      } else {
        const maxV = control.boosting ? physics.boostSpeed : physics.maxSpeed
        const accel = 1 - Math.exp(-delta * physics.accel)
        if (Math.abs(rawX) > 0.01 || Math.abs(rawY) > 0.01) {
          const mag = Math.max(1, Math.hypot(rawX, rawY))
          const tx = (rawX / mag) * maxV
          const ty = (rawY / mag) * maxV
          ship.vel[0] += (tx - ship.vel[0]) * accel
          ship.vel[1] += (ty - ship.vel[1]) * accel
        } else {
          const glide = Math.exp(-delta * physics.drag)
          ship.vel[0] *= glide
          ship.vel[1] *= glide
        }

        // Stage IV-B: Opposing Alpha (+X) and Omega (-X) temporal shear currents across the seam!
        if (physics.shearCurrentX) {
          const shearDir = ship.pos[1] >= 0 ? 1 : -1
          const shearStrength =
            physics.shearCurrentX *
            Math.min(1, 0.35 + Math.abs(ship.pos[1]) / 1600)
          ship.vel[0] = clamp(
            ship.vel[0] + shearDir * shearStrength * delta * 2.4,
            -maxV * 1.2,
            maxV * 1.2,
          )
        }
      }
      ship.vel[2] = 0
    }
  }

  ship.pos[0] = clamp(
    ship.pos[0] + ship.vel[0] * delta,
    -realm.boundsX * 0.75,
    realm.boundsX * 0.75,
  )
  ship.pos[1] = clamp(
    ship.pos[1] + ship.vel[1] * delta,
    -realm.boundsY * 0.75,
    realm.boundsY * 0.75,
  )
  ship.pos[2] =
    realm.sceneMode === 'spiral-vortex'
      ? clamp(ship.pos[2] + ship.vel[2] * delta, -realm.boundsZ, 1200)
      : 0

  ship.speed = Math.hypot(ship.vel[0], ship.vel[1], ship.vel[2])
  if (Math.hypot(ship.vel[0], ship.vel[1]) > 12) {
    ship.facingAngle = Math.atan2(-ship.vel[1], ship.vel[0])
  }
  const targetRoll = clamp(-ship.vel[0] / 950, -0.28, 0.28)
  ship.roll += (targetRoll - ship.roll) * (1 - Math.exp(-delta * 4.5))
  ship.yaw =
    clamp(ship.pos[0] / Math.max(1, realm.boundsX * 0.5), -1, 1) * Math.PI
  ship.pitch = clamp(ship.pos[1] / Math.max(1, realm.boundsY * 0.5), -0.8, 0.8)

  const nearestInRealm = findNearestNodeInRealm(ship, graph, true)
  if (nearestInRealm.node) {
    ship.nearestNodeIndex = nearestInRealm.node.index
    ship.activeBranchId = nearestInRealm.node.branchId
  }

  const nearestAny = findNearestNodeInRealm(ship, graph, false)
  if (
    nearestAny.node &&
    nearestAny.node.retrocausalTargetIndex !== null &&
    nearestAny.distance < 480
  ) {
    ship.lockedRetrocausalNodeIndex = nearestAny.node.index
  } else {
    ship.lockedRetrocausalNodeIndex = null
  }
}
