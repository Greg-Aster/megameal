import {
  type TimelineStageRuntime,
  creditStageNodeDecoded,
  resetStageRuntimeForNewGame,
} from './timelineLevelMechanics'
import {
  type TimelineCarouselInput,
  clamp,
} from './timelinePortalCarouselModel'
import {
  applyTimelineCameraDrag,
  isPointInsideTimelineShell,
  isTimelineInteractiveTarget,
  setTimelineMapZoom,
  updateTimelinePointer,
} from './timelinePortalPresentation'
import {
  type TimelineSaveSnapshot,
  persistTimelineUnlockedRealms,
  persistTimelineVisitedSlugs,
} from './timelinePortalProgress'
import { type TimelineShipState, placeShipAtNode } from './timelineShipFlight'
import type { TimelineRealmId, TimelineSpacetimeGraph } from './timelineSpacetimeGraph'

export const TIMELINE_CAROUSEL_CONSTANTS = {
  wheelMomentumDecay: 2.4,
  wheelMomentumMaxVelocity: 4.8,
  mouseWheelSensitivity: 1.15,
  mouseWheelMomentumImpulse: 3.6,
  mouseWheelMomentumMaxVelocity: 2.8,
  keyboardWheelStep: 0.82,
  pageWheelStep: 1.64,
  clickAwayDragThreshold: 7,
  cameraPanStep: 0.24,
  travelCameraPanLimit: 6.2,
  mapCameraPanLimit: 3.2,
  mapZoomMin: 0.26,
  mapZoomMax: 2.8,
  mapZoomStep: 1.16,
  mapOrbitLimit: 1,
  mapKeyboardOrbitStep: 0.18,
  backgroundVideoSrc: '/assets/banner/universbg0001-0121.webm',
  backgroundPosterSrc: '/assets/banner/posters/universe-poster.webp',
  backgroundVideoPlaybackRate: 0.25,
} as const

export const TIMELINE_KEY_WHEEL_STEPS: Record<string, number | undefined> = {
  ArrowDown: TIMELINE_CAROUSEL_CONSTANTS.keyboardWheelStep,
  ArrowRight: TIMELINE_CAROUSEL_CONSTANTS.keyboardWheelStep,
  PageDown: TIMELINE_CAROUSEL_CONSTANTS.pageWheelStep,
  ' ': TIMELINE_CAROUSEL_CONSTANTS.keyboardWheelStep,
  Spacebar: TIMELINE_CAROUSEL_CONSTANTS.keyboardWheelStep,
  ArrowUp: -TIMELINE_CAROUSEL_CONSTANTS.keyboardWheelStep,
  ArrowLeft: -TIMELINE_CAROUSEL_CONSTANTS.keyboardWheelStep,
  PageUp: -TIMELINE_CAROUSEL_CONSTANTS.pageWheelStep,
}

export function stepTimelineWheelMomentum(params: {
  virtualWheel: number
  wheelVelocity: number
  maxWheel: number
  delta: number
}): { virtualWheel: number; wheelVelocity: number } {
  const { maxWheel, delta } = params
  let { virtualWheel, wheelVelocity } = params

  if (Math.abs(wheelVelocity) > 0.001) {
    const nextWheel = clamp(virtualWheel + wheelVelocity * delta, 0, maxWheel)
    const hitScrollLimit =
      nextWheel === virtualWheel &&
      ((nextWheel <= 0 && wheelVelocity < 0) ||
        (nextWheel >= maxWheel && wheelVelocity > 0))

    virtualWheel = nextWheel
    wheelVelocity = hitScrollLimit
      ? 0
      : wheelVelocity *
        Math.exp(-TIMELINE_CAROUSEL_CONSTANTS.wheelMomentumDecay * delta)
  }

  return { virtualWheel, wheelVelocity }
}

export function getTimelineViewModeInstructions(
  isMapMode: boolean,
  autopilotEnabled: boolean,
  stageActionLabel = 'Pulse Scan',
): string {
  if (isMapMode) {
    return 'Deep-Space Star Chart. Pan, orbit & zoom across all 5 Acts; click any signal to jump.'
  }
  const formattedAction = stageActionLabel
    .toLowerCase()
    .replace(/\b\w/g, char => char.toUpperCase())
  return autopilotEnabled
    ? `Autopilot cruising the stage. Use WASD/Arrows or drag to fly · Space ${formattedAction}.`
    : `Manual flight: WASD/Arrows or drag to fly · Shift boost · Space ${formattedAction} · M overview.`
}

export function getTimelineContextualIdleHint(options: {
  step: number
  isMapMode: boolean
  originVisited: boolean
  lockedTitle: string | null
  gateCharge: number
  remainingSignals: number
}): string {
  const {
    step,
    isMapMode,
    originVisited,
    lockedTitle,
    gateCharge,
    remainingSignals,
  } = options
  if (isMapMode) {
    const mapHints = [
      'STAR CHART: Drag to orbit, scroll to zoom, and click any unlocked world to inspect its transmission.',
      'TIP: Press [M] to return to your survey cockpit, or open [☰ MENU] top-right for Save Passcodes & Site Nav.',
    ]
    return mapHints[step % mapHints.length]
  }
  const hints: string[] = []
  if (!originVisited) {
    hints.push('Open the book or press [E] to read The Beginning of Time.')
  } else if (lockedTitle) {
    hints.push(`Select “${lockedTitle}” or press [E] to read.`)
  }
  if (gateCharge >= 1) {
    hints.push('Gate charged. Follow the arrow to the next act.')
  } else {
    hints.push(`Follow the gold trail. Decode ${Math.max(1, remainingSignals)} more ${remainingSignals > 1 ? 'signals' : 'signal'} to charge the gate.`)
  }
  hints.push('Fly [WASD] · Scan [Space] · Boost [Shift]')
  hints.push('Open START [Esc] for save codes and settings.')
  return hints[step % hints.length]
}

export interface TimelineGestureControllerOptions {
  input: TimelineCarouselInput
  getShell: () => HTMLDivElement | null
  getIsMapMode: () => boolean
  startMedia: () => void
  pauseAutopilotPreserveBoost: () => void
  resetWheelVelocity: () => void
  applyPositionDelta: (deltaY: number, wheelDistance: number) => void
  onTravelDrag?: (
    deltaX: number,
    deltaY: number,
    width: number,
    height: number,
  ) => void
  onTravelSteer?: (steerX: number, steerY: number) => void
  clearSelectedStar: () => void
  onPanningChange: (panning: boolean) => void
}

export function createTimelineGestureController(
  options: TimelineGestureControllerOptions,
) {
  let panPointerId: number | null = null
  let lastPanClientX = 0
  let lastPanClientY = 0
  let panStartClientX = 0
  let panStartClientY = 0
  let hasDraggedScenePan = false
  let lastTouchCenterY: number | null = null
  let lastTouchPanClientX: number | null = null
  let lastTouchPanClientY: number | null = null
  let touchStartClientX: number | null = null
  let touchStartClientY: number | null = null

  const {
    clickAwayDragThreshold,
    mapCameraPanLimit,
    travelCameraPanLimit,
    mapOrbitLimit,
    mapZoomMin,
    mapZoomMax,
  } = TIMELINE_CAROUSEL_CONSTANTS

  function setPanPointerId(nextId: number | null) {
    panPointerId = nextId
    options.onPanningChange(nextId !== null)
  }

  function handleScenePointerDown(event: PointerEvent) {
    options.startMedia()
    const shell = options.getShell()
    if (
      !shell ||
      event.button !== 0 ||
      !event.isPrimary ||
      isTimelineInteractiveTarget(event.target)
    ) {
      return
    }

    options.pauseAutopilotPreserveBoost()
    event.preventDefault()
    event.stopPropagation()
    setPanPointerId(event.pointerId)
    lastPanClientX = event.clientX
    lastPanClientY = event.clientY
    panStartClientX = event.clientX
    panStartClientY = event.clientY
    hasDraggedScenePan = false
    options.input.active = true
    options.resetWheelVelocity()
    updateTimelinePointer(options.input, shell, event.clientX, event.clientY)
    shell.setPointerCapture(event.pointerId)
  }

  function handleScenePointerMove(event: PointerEvent) {
    if (panPointerId !== event.pointerId) return

    event.preventDefault()
    event.stopPropagation()
    const shell = options.getShell()
    const isMapMode = options.getIsMapMode()
    const deltaX = event.clientX - lastPanClientX
    const deltaY = event.clientY - lastPanClientY
    const totalDeltaX = event.clientX - panStartClientX
    const totalDeltaY = event.clientY - panStartClientY
    const totalDist = Math.hypot(totalDeltaX, totalDeltaY)
    if (totalDist >= clickAwayDragThreshold) {
      hasDraggedScenePan = true
    }
    lastPanClientX = event.clientX
    lastPanClientY = event.clientY
    updateTimelinePointer(options.input, shell, event.clientX, event.clientY)
    options.pauseAutopilotPreserveBoost()
    if (!isMapMode && options.onTravelSteer) {
      if (totalDist >= clickAwayDragThreshold) {
        options.onTravelSteer(totalDeltaX / totalDist, -totalDeltaY / totalDist)
      }
    } else if (!isMapMode && options.onTravelDrag && shell) {
      const bounds = shell.getBoundingClientRect()
      options.onTravelDrag(deltaX, deltaY, bounds.width, bounds.height)
    } else {
      applyTimelineCameraDrag(
        options.input,
        shell,
        deltaX,
        deltaY,
        isMapMode,
        isMapMode ? mapCameraPanLimit : travelCameraPanLimit,
        mapOrbitLimit,
      )
    }
  }

  function handleScenePointerUp(event: PointerEvent) {
    if (panPointerId !== event.pointerId) return

    try {
      options.getShell()?.releasePointerCapture(event.pointerId)
    } catch {
      // Pointer capture may already be released by the browser.
    }
    event.stopPropagation()
    options.onTravelSteer?.(0, 0)
    if (!hasDraggedScenePan) options.clearSelectedStar()
    setPanPointerId(null)
    hasDraggedScenePan = false
    options.input.active = false
  }

  function handlePointerMove(event: PointerEvent) {
    if (event.pointerType === 'touch') return
    updateTimelinePointer(
      options.input,
      options.getShell(),
      event.clientX,
      event.clientY,
    )
  }

  function handleTouchEnd() {
    options.onTravelSteer?.(0, 0)
    options.input.active = false
    lastTouchCenterY = null
    lastTouchPanClientX = null
    lastTouchPanClientY = null
    touchStartClientX = null
    touchStartClientY = null
  }

  function handleTouchStart(event: TouchEvent) {
    const shell = options.getShell()
    if (event.touches.length === 1) {
      const touch = event.touches[0]
      if (!isPointInsideTimelineShell(shell, touch.clientX, touch.clientY))
        return

      lastTouchCenterY = null
      lastTouchPanClientX = touch.clientX
      lastTouchPanClientY = touch.clientY
      touchStartClientX = touch.clientX
      touchStartClientY = touch.clientY
      options.input.active = true
      options.resetWheelVelocity()
      updateTimelinePointer(options.input, shell, touch.clientX, touch.clientY)
      return
    }

    if (event.touches.length < 2) {
      handleTouchEnd()
      return
    }

    const [touchA, touchB] = Array.from(event.touches)
    if (
      !isPointInsideTimelineShell(shell, touchA.clientX, touchA.clientY) &&
      !isPointInsideTimelineShell(shell, touchB.clientX, touchB.clientY)
    ) {
      return
    }

    lastTouchCenterY = (touchA.clientY + touchB.clientY) / 2
    lastTouchPanClientX = null
    lastTouchPanClientY = null
    touchStartClientX = null
    touchStartClientY = null
    options.onTravelSteer?.(0, 0)
    options.input.active = true
    options.resetWheelVelocity()
    updateTimelinePointer(
      options.input,
      shell,
      (touchA.clientX + touchB.clientX) / 2,
      lastTouchCenterY,
    )
  }

  function handleTouchMove(event: TouchEvent) {
    const shell = options.getShell()
    const isMapMode = options.getIsMapMode()
    if (
      event.touches.length === 1 &&
      lastTouchPanClientX !== null &&
      lastTouchPanClientY !== null
    ) {
      event.preventDefault()
      const touch = event.touches[0]
      const deltaX = touch.clientX - lastTouchPanClientX
      const deltaY = touch.clientY - lastTouchPanClientY
      lastTouchPanClientX = touch.clientX
      lastTouchPanClientY = touch.clientY
      updateTimelinePointer(options.input, shell, touch.clientX, touch.clientY)
      options.pauseAutopilotPreserveBoost()
      if (!isMapMode && options.onTravelSteer && touchStartClientX !== null && touchStartClientY !== null) {
        const totalDx = touch.clientX - touchStartClientX
        const totalDy = touch.clientY - touchStartClientY
        const totalDist = Math.hypot(totalDx, totalDy)
        if (totalDist >= clickAwayDragThreshold) {
          options.onTravelSteer(totalDx / totalDist, -totalDy / totalDist)
        }
      } else if (!isMapMode && options.onTravelDrag && shell) {
        const bounds = shell.getBoundingClientRect()
        options.onTravelDrag(deltaX, deltaY, bounds.width, bounds.height)
      } else {
        applyTimelineCameraDrag(
          options.input,
          shell,
          deltaX,
          deltaY,
          isMapMode,
          isMapMode ? mapCameraPanLimit : travelCameraPanLimit,
          mapOrbitLimit,
        )
      }
      return
    }

    if (event.touches.length < 2 || lastTouchCenterY === null) return

    event.preventDefault()
    const [touchA, touchB] = Array.from(event.touches)
    const touchCenterX = (touchA.clientX + touchB.clientX) / 2
    const touchCenterY = (touchA.clientY + touchB.clientY) / 2
    const deltaY = (touchCenterY - lastTouchCenterY) * 2.15
    const touchWheelDistance = Math.max(
      220,
      Math.min(window.innerHeight * 0.46, 360),
    )
    updateTimelinePointer(options.input, shell, touchCenterX, touchCenterY)
    if (isMapMode) {
      setTimelineMapZoom(
        options.input,
        options.input.mapZoom * Math.exp(-deltaY * 0.0026),
        mapZoomMin,
        mapZoomMax,
      )
    } else {
      options.applyPositionDelta(deltaY, touchWheelDistance)
    }
    lastTouchCenterY = touchCenterY
  }

  function reset() {
    options.onTravelSteer?.(0, 0)
    options.input.active = false
    lastTouchCenterY = null
    lastTouchPanClientX = null
    lastTouchPanClientY = null
    touchStartClientX = null
    touchStartClientY = null
    setPanPointerId(null)
    hasDraggedScenePan = false
  }

  return {
    handleScenePointerDown,
    handleScenePointerMove,
    handleScenePointerUp,
    handlePointerMove,
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
    reset,
  }
}

export function bindTimelineRuntimeLifecycle(options: {
  shell: HTMLDivElement | null
  getAutopilotEnabled: () => boolean
  pauseAutopilot: () => void
  enableAutopilot: () => void
  onPrefersReducedMotionChange: (prefers: boolean) => void
  onRuntimeActiveChange: (active: boolean) => void
}): () => void {
  const reducedMotionQuery = window.matchMedia(
    '(prefers-reduced-motion: reduce)',
  )
  let runtimeActive = true
  let prefersReducedMotion = reducedMotionQuery.matches
  let resumeAutopilotWhenActive = false

  function isRuntimeActive() {
    return document.visibilityState === 'visible' && runtimeActive
  }
  function suspendRuntime() {
    resumeAutopilotWhenActive ||= options.getAutopilotEnabled()
    options.pauseAutopilot()
  }
  function resumeRuntime() {
    if (resumeAutopilotWhenActive && !prefersReducedMotion) {
      resumeAutopilotWhenActive = false
      options.enableAutopilot()
    }
  }
  function syncRuntimeActivity() {
    if (isRuntimeActive()) resumeRuntime()
    else suspendRuntime()
  }
  function applyMotionPreference() {
    prefersReducedMotion = reducedMotionQuery.matches
    options.onPrefersReducedMotionChange(prefersReducedMotion)
    if (prefersReducedMotion) options.pauseAutopilot()
    else if (isRuntimeActive()) resumeRuntime()
  }

  const runtimeObserver = new IntersectionObserver(entries => {
    runtimeActive = entries.some(entry => entry.isIntersecting)
    options.onRuntimeActiveChange(runtimeActive)
    syncRuntimeActivity()
  })
  if (options.shell) runtimeObserver.observe(options.shell)
  reducedMotionQuery.addEventListener('change', applyMotionPreference)
  document.addEventListener('visibilitychange', syncRuntimeActivity)
  applyMotionPreference()

  return () => {
    runtimeObserver.disconnect()
    reducedMotionQuery.removeEventListener('change', applyMotionPreference)
    document.removeEventListener('visibilitychange', syncRuntimeActivity)
  }
}

export function bindTimelineWindowEvents(handlers: {
  onPointerMove: (event: PointerEvent) => void
  onTouchStart: (event: TouchEvent) => void
  onTouchMove: (event: TouchEvent) => void
  onTouchEnd: () => void
  onWheel: (event: WheelEvent) => void
  onKeyDown: (event: KeyboardEvent) => void
  onKeyUp: (event: KeyboardEvent) => void
  onResize: () => void
}): () => void {
  window.addEventListener('pointermove', handlers.onPointerMove)
  window.addEventListener('touchstart', handlers.onTouchStart, {
    passive: false,
  })
  window.addEventListener('touchmove', handlers.onTouchMove, { passive: false })
  window.addEventListener('touchend', handlers.onTouchEnd)
  window.addEventListener('touchcancel', handlers.onTouchEnd)
  window.addEventListener('wheel', handlers.onWheel, { passive: false })
  window.addEventListener('keydown', handlers.onKeyDown)
  window.addEventListener('keyup', handlers.onKeyUp)
  window.addEventListener('resize', handlers.onResize)

  return () => {
    window.removeEventListener('pointermove', handlers.onPointerMove)
    window.removeEventListener('touchstart', handlers.onTouchStart)
    window.removeEventListener('touchmove', handlers.onTouchMove)
    window.removeEventListener('touchend', handlers.onTouchEnd)
    window.removeEventListener('touchcancel', handlers.onTouchEnd)
    window.removeEventListener('wheel', handlers.onWheel)
    window.removeEventListener('keydown', handlers.onKeyDown)
    window.removeEventListener('keyup', handlers.onKeyUp)
    window.removeEventListener('resize', handlers.onResize)
  }
}

export function resetShipAndRuntimeAtOrigin(options: {
  ship: TimelineShipState
  stageRuntime: TimelineStageRuntime
  graph: TimelineSpacetimeGraph
  wipeSavedProgress: boolean
}): TimelineRealmId[] {
  const { ship, stageRuntime, graph, wipeSavedProgress } = options
  if (wipeSavedProgress) {
    resetStageRuntimeForNewGame(stageRuntime)
    persistTimelineUnlockedRealms(['primordial-seam'])
  } else {
    stageRuntime.enemyBolts = []
    stageRuntime.shield = stageRuntime.maxShield
    stageRuntime.activeRealmId = null
  }
  if (graph.nodes[0]) {
    placeShipAtNode(ship, graph, 0, true)
    ship.pos[0] = graph.nodes[0].worldPos[0] - 180
    ship.pos[1] = graph.nodes[0].worldPos[1]
  }
  return [...stageRuntime.unlockedRealms]
}

export function restorePasscodeIntoRuntime(options: {
  ship: TimelineShipState
  stageRuntime: TimelineStageRuntime
  graph: TimelineSpacetimeGraph
  snapshot: TimelineSaveSnapshot
  tunedIndexes: number[]
  reloadVisited: () => void
}): { unlockedRealms: TimelineRealmId[]; targetIndex: number } {
  const { ship, stageRuntime, graph, snapshot, tunedIndexes, reloadVisited } =
    options
  resetStageRuntimeForNewGame(stageRuntime)
  for (const r of snapshot.unlockedRealms) stageRuntime.unlockedRealms.add(r)
  for (const idx of tunedIndexes) {
    creditStageNodeDecoded(stageRuntime, idx, graph, snapshot.currentRealmId)
  }
  const unlockedRealms = [...stageRuntime.unlockedRealms]
  persistTimelineUnlockedRealms(unlockedRealms)
  persistTimelineVisitedSlugs(snapshot.visitedSlugs)
  reloadVisited()

  const targetNode =
    graph.nodes.find(
      n => n.realmId === snapshot.currentRealmId && !n.isRedacted,
    ) ?? graph.nodes[0]
  const targetIndex = targetNode ? targetNode.index : 0
  if (targetNode) {
    placeShipAtNode(ship, graph, targetIndex, true)
  }
  return { unlockedRealms, targetIndex }
}
