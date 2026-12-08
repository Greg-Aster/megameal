<script lang="ts">
import { onDestroy, onMount, tick } from 'svelte'
import TimelineBackgroundMedia from './TimelineBackgroundMedia.svelte'
import TimelineCockpitControls from './TimelineCockpitControls.svelte'
import TimelineConstellationOverlay from './TimelineConstellationOverlay.svelte'
import TimelineFlightHud from './TimelineFlightHud.svelte'
import TimelinePortalNavigation from './TimelinePortalNavigation.svelte'
import TimelinePortalCarouselScene from './TimelinePortalCarouselScene.svelte'
import TimelineSelectedRecord from './TimelineSelectedRecord.svelte'
import { getTimelineEraMedia } from './timelineEraMedia'
import {
  type TimelineCarouselInput,
  type TimelinePortalEraConfig,
  type TimelinePortalEvent,
  clamp,
  createTimelinePortalModel,
  getActiveTimelineEraSegment,
  getEraMarkerColor,
  getSelectedCardWidth,
  getStatusWidth,
  getTimelineDockWidth,
  getTimelineRecordHref,
  getTimelineSideMargin,
} from './timelinePortalCarouselModel'
import {
  getDesktopSelectedCardStyle,
  getSelectedTimelineGuideLine,
  getTimelineSelectedCardAnchor,
  getTimelineStarControlStyle,
  getVisibleTimelineConstellationLines,
  createTimelineCameraController,
  isTimelineInteractiveTarget,
  isPointInsideTimelineShell,
  isTimelineShellVisible,
  setTimelineMapZoom,
  type TimelineStarScreenPosition,
  updateTimelinePointer,
} from './timelinePortalPresentation'
import {
  TIMELINE_CAROUSEL_CONSTANTS,
  bindTimelineRuntimeLifecycle,
  bindTimelineWindowEvents,
  createTimelineGestureController,
  getTimelineViewModeInstructions,
} from './timelinePortalCarouselHelpers'
import { createTimelineFlightController } from './timelinePortalFlight'
import {
  type ShipControlInput,
  applyShipDragSteer,
  applyShipImpulseThrust,
  createShipCockpitHandlers,
  createShipKeyboardHelm,
  createTimelineShipState,
  placeShipAtNode,
  startShipIdleAutopilotMonitor,
  triggerRetrocausalJump,
} from './timelineShipFlight'
import { STAGE_METADATA } from './timelineLevelMechanics'
import {
  type TimelineRealmId,
  buildTimelineSpacetimeGraph,
} from './timelineSpacetimeGraph'

export let events: TimelinePortalEvent[] = []
export let eraConfig: TimelinePortalEraConfig = {}

type TimelineViewMode = 'travel' | 'map'

type TimelineStarPositionEvent = CustomEvent<{
  positions: TimelineStarScreenPosition[]
}>

export let initialViewMode: TimelineViewMode = 'travel'
export let presentation: 'full' | 'banner' = 'full'

let shell: HTMLDivElement | null = null
let timelineBackgroundMedia: TimelineBackgroundMedia | null = null
let isPanningScene = false
let virtualWheel = 0
let selectedScreenIndex = -1
let hoveredStarIndex = -1
let portraitMobile = false
let viewportWidth = 1440
let viewportHeight = 900
let projectedStarPositions: TimelineStarScreenPosition[] = []
let selectedCardAnchor: { x: number; y: number } | null = null
let selectedGuideLineFrame = 0
let hasInitializedBeginningPosition = false
let hasMounted = false
let prefersReducedMotion = false
let runtimeActive = true
let currentRealmId: TimelineRealmId = 'primordial-seam'
let lockedRetrocausalNodeIndex: number | null = null
let selectedRedactedIndex = -1
const {
  cameraPanStep,
  travelCameraPanLimit,
  mapCameraPanLimit,
  mapZoomMin,
  mapZoomMax,
  mapZoomStep,
  mapOrbitLimit,
  mapKeyboardOrbitStep,
} = TIMELINE_CAROUSEL_CONSTANTS
const manualBoostMultiplier = 2.15
const ship = createTimelineShipState()
const shipControl: ShipControlInput = { steerX: 0, steerY: 0, boosting: false }
const shipHelm = createShipKeyboardHelm()
let isActionActive = false
const input: TimelineCarouselInput = {
  x: 0, y: 0, panX: 0, panY: 0, dragX: 0, dragY: 0,
  wheel: 0, mapZoom: 1, mapOrbitX: 0, mapOrbitY: 0, active: false,
}
let viewMode: TimelineViewMode = initialViewMode

const timelineFlight = createTimelineFlightController({
  getPosition: () => virtualWheel,
  setPosition: position => {
    virtualWheel = position
    updateScrollDrivenWheel()
  },
  getCameraPan: () => ({ x: input.panX, y: input.panY }),
  setCameraPan: (x, y) => {
    input.panX = clamp(x, -travelCameraPanLimit, travelCameraPanLimit)
    input.panY = clamp(y, -travelCameraPanLimit, travelCameraPanLimit)
  },
  getTargetScreenPosition: getAutopilotTargetScreenPosition,
  getCandidateIndexes: getAutopilotCandidateIndexes,
  getNextOrderedTargetIndex: getNextAutopilotTargetIndex,
  getMaxPosition: () => maxWheel,
  getIsMapMode: () => isMapMode,
  getIsPortraitMobile: () => portraitMobile,
  getPrefersReducedMotion: () => prefersReducedMotion,
  selectTarget: selectAutopilotTarget,
  startMedia: () => timelineBackgroundMedia?.start(),
})

const timelineCameraController = createTimelineCameraController({
  input,
  isMapMode: () => isMapMode,
  pause: () => pauseAutopilot({ preserveBoost: true }),
  panStep: cameraPanStep,
  getPanLimit: () => isMapMode ? mapCameraPanLimit : travelCameraPanLimit,
  minimumMapZoom: mapZoomMin,
  maximumMapZoom: mapZoomMax,
  mapZoomStep,
  mapOrbitLimit,
  mapOrbitStep: mapKeyboardOrbitStep,
})

$: timelineModel = createTimelinePortalModel(events, eraConfig)
$: sortedEvents = timelineModel.events
$: screens = timelineModel.screens
$: spacetimeGraph = buildTimelineSpacetimeGraph(sortedEvents)
$: eraSegments = timelineModel.eraSegments
$: maxWheel = Math.max(0, screens.length - 1)
$: displayedScreenIndex = selectedScreenIndex >= 0 || isMapMode ? selectedScreenIndex : Math.round(clamp(input.wheel, 0, maxWheel))
$: selectedScreen = displayedScreenIndex >= 0 ? sortedEvents[displayedScreenIndex] : null
$: selectedScreenView = displayedScreenIndex >= 0 ? screens[displayedScreenIndex] : null
$: activeTimelineEvent = sortedEvents[Math.round(clamp(input.wheel, 0, maxWheel))] ?? null
$: activeEraSegment = getActiveTimelineEraSegment(input.wheel, eraSegments)
$: activeEraAccent = getEraMarkerColor(activeEraSegment?.key ?? 'unknown')
$: activeEraMedia = getTimelineEraMedia(activeEraSegment?.key)
$: isBoosting = $timelineFlight.isBoosting
$: shipControl.boosting = isBoosting
$: autopilotEnabled = $timelineFlight.autopilotEnabled
$: autopilotPhase = $timelineFlight.autopilotPhase
$: isAutopilotTraveling = autopilotEnabled && autopilotPhase === 'travel'
$: travelEffectStrength = isBoosting ? 1 : isAutopilotTraveling ? 0.58 : 0
$: activeRetrocausalNode = lockedRetrocausalNodeIndex !== null
  ? spacetimeGraph.nodes[lockedRetrocausalNodeIndex] ?? null
  : selectedScreenIndex >= 0 && spacetimeGraph.nodes[selectedScreenIndex]?.retrocausalTargetIndex !== null
    ? spacetimeGraph.nodes[selectedScreenIndex] ?? null
    : null
$: selectedRedactedNode = selectedRedactedIndex >= 0 ? spacetimeGraph.nodes[selectedRedactedIndex] ?? null : null
$: visitedSlugSet = new Set($timelineFlight.visitedSlugs)
$: visitedScreenIndexes = sortedEvents.reduce<number[]>((indexes, event, index) => {
  if (visitedSlugSet.has(event.slug)) indexes.push(index)
  return indexes
}, [])
$: lockOnIndex = hoveredStarIndex >= 0 ? hoveredStarIndex : selectedScreenIndex >= 0 ? selectedScreenIndex : Math.round(clamp(input.wheel, 0, maxWheel))
$: lockOnEvent = sortedEvents[lockOnIndex] ?? null
$: lockOnScreen = screens[lockOnIndex] ?? null
$: lockOnPosition = projectedStarPositions.find(p => p.index === lockOnIndex && p.size > 0) ?? null
$: lockOnIsVisited = Boolean(lockOnEvent && visitedSlugSet.has(lockOnEvent.slug))
$: timelineDockWidth = getTimelineDockWidth(viewportWidth)
$: timelineSideLaneWidth = Math.max(0, (viewportWidth - timelineDockWidth) / 2)
$: timelineSideMargin = getTimelineSideMargin(viewportWidth)
$: selectedCardWidth = getSelectedCardWidth(timelineSideLaneWidth, timelineSideMargin)
$: selectedStatusWidth = getStatusWidth(timelineSideLaneWidth)
$: timelineDockStyle = portraitMobile
  ? `bottom: max(0.75rem, calc(env(safe-area-inset-bottom) + 0.75rem)); width: ${timelineDockWidth}px`
  : `width: ${timelineDockWidth}px`
$: selectedStarPosition = displayedScreenIndex >= 0
  ? projectedStarPositions.find(p => p.index === displayedScreenIndex && p.size > 0) ?? null
  : null
$: selectedCardStyle = portraitMobile ? '' : getDesktopSelectedCardStyle(selectedStarPosition, selectedCardWidth, viewportHeight)
$: selectedStatusStyle = portraitMobile
  ? 'display: none'
  : `top: auto; bottom: 1rem; right: 1rem; width: ${selectedStatusWidth}px; min-width: 0; max-width: calc(100% - 2rem); text-align: right`
$: visibleStarControls = projectedStarPositions
  .map(position => ({ ...position, node: spacetimeGraph.nodes[position.index], screen: screens[position.index] }))
  .filter(({ node, visible }) => !!node && visible)
  .sort((a, b) => a.size - b.size)
$: constellationControls = projectedStarPositions
  .map(position => ({ ...position, screen: screens[position.index] }))
  .filter(position => !!position.screen && position.size > 0)
$: constellationLines = getVisibleTimelineConstellationLines(constellationControls, displayedScreenIndex)
$: selectedGuideLine = getSelectedTimelineGuideLine(selectedCardAnchor, displayedScreenIndex, projectedStarPositions, screens)
$: isMapMode = viewMode === 'map'
$: isBannerPresentation = presentation === 'banner'
$: viewModeLabel = isMapMode ? 'Complete overview' : 'First-person chronology'
$: viewModeInstructions = getTimelineViewModeInstructions(
  isMapMode,
  autopilotEnabled,
  STAGE_METADATA[currentRealmId].actionLabel,
)
$: if (!hasInitializedBeginningPosition && screens.length > 0) {
  initializeBeginningPosition()
}
$: if (isMapMode) pauseAutopilot()
$: if (
  hasMounted &&
  !isBannerPresentation &&
  activeEraSegment?.key &&
  activeEraSegment.key !== $timelineFlight.activeEraKey
) {
  timelineFlight.enterEra(activeEraSegment.key, activeEraSegment.displayName)
}

function syncViewportMode() {
  if (typeof window === 'undefined') return
  viewportWidth = window.innerWidth
  viewportHeight = window.innerHeight
  portraitMobile = window.innerWidth <= 760 && window.innerHeight > window.innerWidth
}

function updateScrollDrivenWheel() {
  input.wheel = clamp(virtualWheel, 0, maxWheel)
}

function pauseAutopilot({ preserveBoost = false } = {}) {
  timelineFlight.pauseAutopilot({ preserveBoost })
}

function toggleBoost() {
  if (!isBannerPresentation) timelineFlight.toggleBoost()
}

function toggleAutopilot() {
  if (isBannerPresentation) return
  timelineFlight.toggleAutopilot(selectedScreenIndex)
}

function applyPositionDelta(deltaY: number, wheelDistance: number) {
  pauseAutopilot({ preserveBoost: true })
  const impulse = -(deltaY / Math.max(wheelDistance, 1)) * 18 * (isBoosting ? manualBoostMultiplier : 1)
  applyShipImpulseThrust(ship, impulse, isBoosting)
}

const gestureController = createTimelineGestureController({
  input,
  getShell: () => shell,
  getIsMapMode: () => isMapMode,
  startMedia: () => timelineBackgroundMedia?.start(),
  pauseAutopilotPreserveBoost: () => pauseAutopilot({ preserveBoost: true }),
  resetWheelVelocity: () => {},
  applyPositionDelta,
  onTravelDrag: (deltaX, deltaY, width, height) => applyShipDragSteer(ship, deltaX, deltaY, width, height),
  clearSelectedStar,
  onPanningChange: panning => { isPanningScene = panning },
})

function handleTouchStart(event: TouchEvent) {
  timelineBackgroundMedia?.start()
  if (isTimelineInteractiveTarget(event.target)) return
  if (isBannerPresentation && event.touches.length < 2) {
    return gestureController.handleTouchEnd()
  }
  gestureController.handleTouchStart(event)
}

function handleWheel(event: WheelEvent) {
  if (
    isBannerPresentation ||
    !shell ||
    (!isPointInsideTimelineShell(shell, event.clientX, event.clientY) &&
      !isTimelineShellVisible(shell))
  ) return

  timelineBackgroundMedia?.start()
  pauseAutopilot({ preserveBoost: true })
  event.preventDefault()
  updateTimelinePointer(input, shell, event.clientX, event.clientY)
  if (isMapMode) {
    setTimelineMapZoom(
      input,
      input.mapZoom * Math.exp(-event.deltaY * 0.0018),
      mapZoomMin,
      mapZoomMax,
    )
    return
  }

  const viewportHeight = Math.max(window.innerHeight, 1)
  const impulse =
    -(event.deltaY / viewportHeight) *
    28 *
    (isBoosting ? manualBoostMultiplier : 1)
  applyShipImpulseThrust(ship, impulse, isBoosting)
}

function handleKeyboardScroll(event: KeyboardEvent) {
  if (
    event.key === 'Shift' &&
    !isBannerPresentation &&
    !isMapMode &&
    !prefersReducedMotion &&
    !isTimelineInteractiveTarget(event.target) &&
    isTimelineShellVisible(shell)
  ) {
    timelineFlight.setBoostKeyHeld(true)
    return
  }

  if (
    isBannerPresentation ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    isTimelineInteractiveTarget(event.target) ||
    !isTimelineShellVisible(shell)
  ) {
    return
  }

  const keyLower = event.key.toLowerCase()
  if (keyLower === 'm') {
    setViewMode(isMapMode ? 'travel' : 'map')
    event.preventDefault()
    return
  }
  if (keyLower === 'j' && !isMapMode && activeRetrocausalNode) {
    jumpRetrocausalRift()
    event.preventDefault()
    return
  }
  if (event.key === 'Escape' && selectedRedactedIndex >= 0) {
    selectedRedactedIndex = -1
    return
  }

  if (isMapMode) {
    if (timelineCameraController.handleKey(event)) event.preventDefault()
    return
  }

  if (shipHelm.onKeyDown(event.key, shipControl)) {
    isActionActive = Boolean(shipControl.braking)
    timelineBackgroundMedia?.start()
    pauseAutopilot({ preserveBoost: true })
    event.preventDefault()
  }
}

function handleKeyboardUp(event: KeyboardEvent) {
  if (event.key === 'Shift') timelineFlight.setBoostKeyHeld(false)
  shipHelm.onKeyUp(event.key, shipControl)
  isActionActive = Boolean(shipControl.braking)
}

function handleResize() {
  syncViewportMode()
  scheduleSelectedGuideLineSync()
}

function initializeBeginningPosition() {
  virtualWheel = 0
  input.wheel = 0
  hasInitializedBeginningPosition = true
}

function setViewMode(nextViewMode: TimelineViewMode) {
  if (viewMode === nextViewMode) return

  pauseAutopilot()
  shipHelm.clear(shipControl)
  isActionActive = false
  viewMode = nextViewMode
  input.panX = 0
  input.panY = 0
  input.mapZoom = 1
  input.mapOrbitX = 0
  input.mapOrbitY = 0
  projectedStarPositions = []
  selectedCardAnchor = null
}

function handleStarPositions(event: TimelineStarPositionEvent) {
  projectedStarPositions = event.detail.positions
  if (displayedScreenIndex >= 0) scheduleSelectedGuideLineSync()
}

function syncSelectedGuideLineAnchor() {
  selectedCardAnchor = getTimelineSelectedCardAnchor(shell, displayedScreenIndex, projectedStarPositions)
}

function scheduleSelectedGuideLineSync() {
  if (!hasMounted || selectedGuideLineFrame) return
  selectedGuideLineFrame = window.requestAnimationFrame(() => {
    selectedGuideLineFrame = 0
    syncSelectedGuideLineAnchor()
  })
}

function selectAutopilotTarget(index: number) {
  selectedScreenIndex = index
  hoveredStarIndex = -1
  void tick().then(scheduleSelectedGuideLineSync)
}

function getAutopilotTargetScreenPosition(index: number) {
  const target = projectedStarPositions.find(position => position.index === index)
  return target ? { x: target.x, y: target.y, projectable: target.size > 0 } : null
}

function getAutopilotCandidateIndexes() {
  return spacetimeGraph.corridorNodesByRealm[ship.currentRealmId] ?? []
}

function getNextAutopilotTargetIndex(
  currentIndex: number,
  previousTarget: number,
) {
  const corridor = spacetimeGraph.corridorNodesByRealm[ship.currentRealmId] ?? []
  if (corridor.length === 0) return null

  // Start cleanly on the Act's opening record when autopilot first engages
  if (previousTarget < 0) {
    const startIdx = corridor.includes(currentIndex) ? currentIndex : corridor[0]
    return startIdx ?? null
  }

  const pos = corridor.indexOf(previousTarget)
  if (pos >= 0 && pos + 1 < corridor.length) {
    return corridor[pos + 1]
  }

  // Reached the end of this Act's corridor — aim for the Forward Warp Gate's destination Act
  const forwardPortal = spacetimeGraph.portals.find(
    portal => portal.fromRealmId === ship.currentRealmId && portal.isForward,
  )
  return forwardPortal ? forwardPortal.targetNodeIndex : corridor[0]
}

function selectStar(index: number) {
  pauseAutopilot({ preserveBoost: true })
  selectAutopilotTarget(index)
}

function markTimelineRecordVisited(index: number) {
  const slug = sortedEvents[index]?.slug
  if (slug) timelineFlight.markVisited(slug)
}

function clearSelectedStar() {
  selectedScreenIndex = -1
  selectedRedactedIndex = -1
  hoveredStarIndex = -1
  selectedCardAnchor = null
}

function jumpRetrocausalRift() {
  const targetIndex = activeRetrocausalNode?.retrocausalTargetIndex
  if (targetIndex === null || targetIndex === undefined) return
  pauseAutopilot({ preserveBoost: true })
  const dest = triggerRetrocausalJump(ship, spacetimeGraph, targetIndex)
  if (dest && !dest.isRedacted) {
    virtualWheel = clamp(dest.index, 0, maxWheel)
    updateScrollDrivenWheel()
    selectedScreenIndex = dest.index
    selectedRedactedIndex = -1
  }
}

function handleShipState(event: CustomEvent<{ nearestNodeIndex: number; activeBranchId: string; lockedRetrocausalNodeIndex: number | null; speed: number; yaw: number }>) {
  const prevRealm = currentRealmId
  lockedRetrocausalNodeIndex = event.detail.lockedRetrocausalNodeIndex
  currentRealmId = ship.currentRealmId
  if (!autopilotEnabled && viewMode === 'travel') {
    const idx = clamp(event.detail.nearestNodeIndex, 0, maxWheel)
    if (prevRealm !== currentRealmId) {
      selectedScreenIndex = -1
      selectedRedactedIndex = -1
    }
    if (Math.abs(virtualWheel - idx) >= 0.5) {
      virtualWheel = idx
      updateScrollDrivenWheel()
    }
  }
}

function handleStarPointerDown(event: PointerEvent, index: number) {
  event.stopPropagation()
  if (event.pointerType !== 'mouse' || event.button === 0) setHoveredStar(index)
}

function openTimelineRecord(index: number) {
  const url = sortedEvents[index]?.url
  if (!url || typeof window === 'undefined') return

  markTimelineRecordVisited(index)
  window.location.href = getTimelineRecordHref(url)
}

function handleStarClick(event: MouseEvent, index: number) {
  event.preventDefault()
  event.stopPropagation()

  const node = spacetimeGraph.nodes[index]
  if (node?.isRedacted) {
    pauseAutopilot({ preserveBoost: true })
    selectedRedactedIndex = selectedRedactedIndex === index ? -1 : index
    selectedScreenIndex = -1
    return
  }

  selectedRedactedIndex = -1
  if (selectedScreenIndex === index) {
    pauseAutopilot()
    openTimelineRecord(index)
    return
  }

  selectStar(index)
  if (viewMode === 'map') {
    placeShipAtNode(ship, spacetimeGraph, index, true)
    virtualWheel = clamp(index, 0, maxWheel)
    updateScrollDrivenWheel()
  }
}

function setHoveredStar(index: number) {
  hoveredStarIndex = index
}

function clearHoveredStar(index: number) {
  if (hoveredStarIndex === index) hoveredStarIndex = -1
}

const shipCockpit = createShipCockpitHandlers({
  ship,
  control: shipControl,
  helm: shipHelm,
  getGraph: () => spacetimeGraph,
  getMaxWheel: () => maxWheel,
  getSelectedIndex: () => selectedScreenIndex,
  getIsBoosting: () => isBoosting,
  startMedia: () => timelineBackgroundMedia?.start(),
  pauseAutopilotPreserveBoost: () => pauseAutopilot({ preserveBoost: true }),
  onActionChange: active => { isActionActive = active },
  onRealmChange: realmId => { currentRealmId = realmId },
  onWheelJump: idx => {
    virtualWheel = clamp(idx, 0, maxWheel)
    updateScrollDrivenWheel()
    selectedScreenIndex = clamp(idx, 0, maxWheel)
    selectedRedactedIndex = -1
  },
})

onMount(() => {
  hasMounted = true
  syncViewportMode()
  timelineFlight.loadVisitedProgress()
  timelineFlight.initializeEra(activeEraSegment?.key ?? '')
  const unbindRuntimeLifecycle = bindTimelineRuntimeLifecycle({
    shell,
    getAutopilotEnabled: () => autopilotEnabled,
    pauseAutopilot: () => pauseAutopilot(),
    enableAutopilot: () => timelineFlight.enableAutopilot(),
    onPrefersReducedMotionChange: prefers => { prefersReducedMotion = prefers },
    onRuntimeActiveChange: active => { runtimeActive = active },
  })
  updateScrollDrivenWheel()
  if (!prefersReducedMotion && !isMapMode) timelineFlight.enableAutopilot()
  if (shell) shell.dataset.timelineInitialized = 'true'

  const unbindWindowEvents = bindTimelineWindowEvents({
    onPointerMove: gestureController.handlePointerMove,
    onTouchStart: handleTouchStart,
    onTouchMove: gestureController.handleTouchMove,
    onTouchEnd: gestureController.handleTouchEnd,
    onWheel: handleWheel,
    onKeyDown: handleKeyboardScroll,
    onKeyUp: handleKeyboardUp,
    onResize: handleResize,
  })
  const stopIdleMonitor = startShipIdleAutopilotMonitor({
    ship,
    control: shipControl,
    canEngage: () =>
      !isBannerPresentation &&
      !isMapMode &&
      !prefersReducedMotion &&
      document.visibilityState === 'visible' &&
      runtimeActive &&
      !autopilotEnabled,
    onEngage: () => timelineFlight.enableAutopilot(),
  })

  return () => {
    stopIdleMonitor()
    shipHelm.clear(shipControl)
    unbindRuntimeLifecycle()
    unbindWindowEvents()
    if (selectedGuideLineFrame) window.cancelAnimationFrame(selectedGuideLineFrame)
    selectedGuideLineFrame = 0
    pauseAutopilot()
    hasMounted = false
  }
})

onDestroy(() => {
  gestureController.reset()
  if (selectedGuideLineFrame) window.cancelAnimationFrame(selectedGuideLineFrame)
  selectedGuideLineFrame = 0
  pauseAutopilot()
  timelineFlight.destroy()
})
</script>

<div
  bind:this={shell}
  class={`home-intro-environment home-intro-environment--background-ready pointer-events-auto cursor-grab ${isBannerPresentation ? 'touch-pan-y' : 'touch-none'}`}
  class:home-intro-environment--screen-hover={displayedScreenIndex >= 0}
  class:cursor-grabbing={isPanningScene}
  style={`--portal-reveal-progress: 1; --timeline-era-accent: ${activeEraAccent}`}
  class:h-full={isBannerPresentation}
  class:w-full={isBannerPresentation}
  role="region"
  aria-label={`MEGAMEAL timeline — ${viewModeLabel}`}
  data-timeline-shell="true"
  data-timeline-view-mode={viewMode}
  data-timeline-presentation={presentation}
  data-timeline-era={activeEraSegment?.key ?? 'unknown'}
  data-timeline-boosting={isBoosting ? 'true' : 'false'}
  data-timeline-autopilot-enabled={autopilotEnabled ? 'true' : 'false'}
  data-timeline-autopilot-phase={autopilotPhase}
  data-timeline-autopilot-target={$timelineFlight.autopilotTargetIndex}
  on:pointerdown|capture={gestureController.handleScenePointerDown}
  on:pointermove|capture={gestureController.handleScenePointerMove}
  on:pointerup|capture={gestureController.handleScenePointerUp}
  on:pointercancel|capture={gestureController.handleScenePointerUp}
>
  <div class="home-intro-background-curtain" aria-hidden="true"></div>

  <TimelinePortalCarouselScene
    {input}
    {screens}
    graph={spacetimeGraph}
    {ship}
    {shipControl}
    selectedScreenIndex={displayedScreenIndex}
    hoveredScreenIndex={hoveredStarIndex}
    {viewMode}
    ambientOrbitEnabled={!prefersReducedMotion && runtimeActive}
    {autopilotEnabled}
    autopilotTargetIndex={$timelineFlight.autopilotTargetIndex}
    {visitedScreenIndexes}
    {travelEffectStrength}
    {autopilotPhase}
    showCockpitChrome={!isBannerPresentation}
    on:starpositions={handleStarPositions}
    on:shipstate={handleShipState}
  />

  <TimelineBackgroundMedia
    bind:this={timelineBackgroundMedia}
    videoSrc={activeEraMedia.videoSrc}
    posterSrc={activeEraMedia.posterSrc}
    playbackRate={activeEraMedia.playbackRate}
    eraKey={activeEraMedia.eraKey}
    tintColor={activeEraMedia.tintColor}
  />

  <div
    class={`pointer-events-auto absolute inset-0 z-[3] cursor-grab ${isBannerPresentation ? 'touch-pan-y' : 'touch-none'}`}
    class:cursor-grabbing={isPanningScene}
    aria-hidden="true"
  ></div>

  <TimelineConstellationOverlay lines={isMapMode ? constellationLines : []} guideLine={selectedGuideLine} isOverview={isMapMode} />

  <div
    class="pointer-events-none absolute left-4 top-4 z-[6] hidden max-w-sm rounded-lg border border-cyan-100/15 bg-slate-950/70 px-4 py-3 font-mono text-slate-100 shadow-[0_0_1.4rem_rgba(8,145,178,0.14)] backdrop-blur-md md:block"
    data-timeline-navigator-heading
  >
    <div class="text-[0.65rem] font-black uppercase tracking-[0.18em] text-cyan-200">
      {screens.length} destinations · {viewModeLabel}
    </div>
    <p class="mt-1 text-xs leading-relaxed text-slate-300">{viewModeInstructions}</p>
    {#if isBannerPresentation}
      <a
        href="/timeline/"
        class="pointer-events-auto mt-2 inline-flex text-[0.65rem] font-black uppercase tracking-[0.14em] text-cyan-200 underline decoration-cyan-400/40 underline-offset-4 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-200"
        data-timeline-interactive
      >Open full timeline</a>
    {/if}
  </div>

  <div class="pointer-events-none absolute inset-0 z-[5]" data-timeline-interactive>
    {#each visibleStarControls as control (control.index)}
      <button
        type="button"
        class="pointer-events-auto absolute cursor-pointer rounded-full border-0 bg-transparent p-0 opacity-0 focus-visible:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-200"
        style={getTimelineStarControlStyle(control)}
        aria-label={control.node.isRedacted ? `Inspect pruned anomaly: ${control.node.title}` : `${selectedScreenIndex === control.index ? 'Open' : 'Select'} timeline record: ${control.node.title}`}
        title={control.node.title}
        data-timeline-interactive
        data-timeline-star-control
        data-timeline-index={control.index}
        data-timeline-visited={visitedSlugSet.has(sortedEvents[control.index]?.slug ?? '') ? 'true' : 'false'}
        on:mouseenter={() => setHoveredStar(control.index)}
        on:mouseleave={() => clearHoveredStar(control.index)}
        on:focus={() => setHoveredStar(control.index)}
        on:blur={() => clearHoveredStar(control.index)}
        on:pointerdown={(event) => handleStarPointerDown(event, control.index)}
        on:click={(event) => handleStarClick(event, control.index)}
      ></button>
      {/each}
  </div>

  <TimelineCockpitControls
    {isMapMode}
    {isBannerPresentation}
    {currentRealmId}
    retrocausalNode={activeRetrocausalNode}
    {selectedRedactedNode}
    {isBoosting}
    actionActive={isActionActive}
    on:steer={(e) => shipCockpit.steer(e.detail.x, e.detail.y)}
    on:action={(e) => shipCockpit.setAction(e.detail.active)}
    on:actionpulse={shipCockpit.pulseAction}
    on:selectstage={(e) => shipCockpit.selectStage(e.detail.realmId)}
    on:boost={(e) => timelineFlight.setBoostKeyHeld(e.detail.active)}
    on:jump={jumpRetrocausalRift}
    on:dismissredacted={() => { selectedRedactedIndex = -1 }}
  />

  <TimelinePortalNavigation
    {activeEraSegment}
    {activeTimelineEvent}
    {currentRealmId}
    {viewMode}
    {isMapMode}
    {autopilotEnabled}
    {autopilotPhase}
    {isBoosting}
    actionActive={isActionActive}
    boostDisabled={prefersReducedMotion || (autopilotEnabled && !isAutopilotTraveling)}
    {timelineDockStyle}
    {cameraPanStep}
    on:pan={(event) => timelineCameraController.pan(event.detail.x, event.detail.y)}
    on:thrust={(event) => shipCockpit.steer(event.detail.x, event.detail.y)}
    on:nudge={(event) => shipCockpit.nudge(event.detail.x, event.detail.y)}
    on:action={(event) => shipCockpit.setAction(event.detail.active)}
    on:actionpulse={shipCockpit.pulseAction}
    on:zoom={(event) => timelineCameraController.zoom(event.detail.multiplier)}
    on:orbit={(event) => timelineCameraController.orbit(event.detail.x, event.detail.y)}
    on:reset={() => (isMapMode ? timelineCameraController.reset() : shipCockpit.recenter())}
    on:viewmode={(event) => setViewMode(event.detail)}
    on:autopilottoggle={toggleAutopilot}
    on:boosttoggle={toggleBoost}
  />

  {#if !isBannerPresentation}
    <TimelineFlightHud
      lockEvent={lockOnEvent}
      lockScreen={lockOnScreen}
      lockPosition={lockOnPosition}
      lockIsVisited={lockOnIsVisited}
      {isBoosting}
      visitedCount={visitedScreenIndexes.length}
      totalCount={sortedEvents.length}
      eraName={activeEraSegment?.displayName ?? ''}
      eraTransitionName={$timelineFlight.eraTransitionName}
      eraTransitionSequence={$timelineFlight.eraTransitionSequence}
      eraTransitionVisible={$timelineFlight.eraTransitionVisible}
    />
  {/if}

  <TimelineSelectedRecord
    {selectedScreen}
    {selectedScreenView}
    {selectedCardStyle}
    {selectedStatusStyle}
    on:open={() => markTimelineRecordVisited(displayedScreenIndex)}
  />
</div>
