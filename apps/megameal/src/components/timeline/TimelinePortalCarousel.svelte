<script lang="ts">
import { onDestroy, onMount, tick } from 'svelte'
import TimelineBackgroundMedia from './TimelineBackgroundMedia.svelte'
import TimelineCockpitControls from './TimelineCockpitControls.svelte'
import TimelineConstellationOverlay from './TimelineConstellationOverlay.svelte'
import TimelineFlightHud from './TimelineFlightHud.svelte'
import TimelineGameMenu, { type TimelineGameSessionState } from './TimelineGameMenu.svelte'
import TimelinePortalCarouselScene from './TimelinePortalCarouselScene.svelte'
import TimelinePortalNavigation from './TimelinePortalNavigation.svelte'
import TimelineSelectedRecord from './TimelineSelectedRecord.svelte'
import TimelineStoryWindow from './TimelineStoryWindow.svelte'
import TimelineVoyage from './TimelineVoyage.svelte'
import { getTimelineEraMedia } from './timelineEraMedia'
import { createTimelineStageRuntime, creditStageNodeDecoded, requiredSignalsForRealm } from './timelineLevelMechanics'
import { getStoryPlayableCheckpoint } from './timelineMultiverseModes'
import {
  TIMELINE_CAROUSEL_CONSTANTS, bindTimelineRuntimeLifecycle, bindTimelineWindowEvents,
  createTimelineGestureController, getTimelineContextualIdleHint,
  resetShipAndRuntimeAtOrigin, restorePasscodeIntoRuntime,
} from './timelinePortalCarouselHelpers'
import {
  type TimelineCarouselInput, type TimelinePortalEraConfig, type TimelinePortalEvent,
  clamp, createTimelinePortalModel, getActiveTimelineEraSegment, getEraMarkerColor,
  getSelectedCardWidth, getStatusWidth, getTimelineDockWidth, getTimelineRecordHref, getTimelineSideMargin,
} from './timelinePortalCarouselModel'
import { createTimelineFlightController } from './timelinePortalFlight'
import {
  type TimelineStarScreenPosition, blurActiveTimelineButton, createTimelineCameraController,
  getDesktopSelectedCardStyle, getSelectedTimelineGuideLine, getTimelineSelectedCardAnchor,
  getTimelineStarControlStyle, getVisibleTimelineConstellationLines, isPointInsideTimelineShell,
  isTimelineInteractiveTarget, isTimelineShellVisible, isTimelineTextEntryTarget,
  setTimelineMapZoom, updateTimelinePointer,
} from './timelinePortalPresentation'
import { type TimelineSaveSnapshot, loadTimelineUnlockedRealms, persistTimelineUnlockedRealms } from './timelinePortalProgress'
import {
  type ShipControlInput, applyShipDragSteer, applyShipImpulseThrust, createShipCockpitHandlers,
  createShipKeyboardHelm, createTimelineShipState, placeShipAtNode, triggerRetrocausalJump,
} from './timelineShipFlight'
import { type TimelineRealmId, buildTimelineSpacetimeGraph } from './timelineSpacetimeGraph'

export let events: TimelinePortalEvent[] = []
export let eraConfig: TimelinePortalEraConfig = {}
type TimelineViewMode = 'travel' | 'map'
type TimelineStarPositionEvent = CustomEvent<{ positions: TimelineStarScreenPosition[] }>
export let initialViewMode: TimelineViewMode = 'travel'
export let presentation: 'full' | 'banner' = 'full'

let shell: HTMLDivElement | null = null, timelineBackgroundMedia: TimelineBackgroundMedia | null = null
let isPanningScene = false, virtualWheel = 0, selectedScreenIndex = -1, hoveredStarIndex = -1
let portraitMobile = false, viewportWidth = 1440, viewportHeight = 900
let projectedStarPositions: TimelineStarScreenPosition[] = [], selectedCardAnchor: { x: number; y: number } | null = null
let selectedGuideLineFrame = 0, hasInitializedBeginningPosition = false, hasMounted = false
let prefersReducedMotion = false, runtimeActive = true
let currentRealmId: TimelineRealmId = 'primordial-seam', unlockedRealms: TimelineRealmId[] = ['primordial-seam']
let lockedRetrocausalNodeIndex: number | null = null, selectedRedactedIndex = -1, storyWindowIndex = -1
let menuOpen = false, genesisSettled = false
let sessionState: TimelineGameSessionState = presentation === 'banner' ? 'playing' : 'title'
let practice = ''
let unsaved: string | null = null
let lastPlayerInputAt = 0, idleHintStep = 0, idleSeconds = 0

const {
  cameraPanStep, travelCameraPanLimit, mapCameraPanLimit, mapZoomMin,
  mapZoomMax, mapZoomStep, mapOrbitLimit, mapKeyboardOrbitStep,
} = TIMELINE_CAROUSEL_CONSTANTS
const manualBoostMultiplier = 2.15, stageRuntime = createTimelineStageRuntime()
const ship = createTimelineShipState(), shipControl: ShipControlInput = { steerX: 0, steerY: 0, boosting: false }, shipHelm = createShipKeyboardHelm()
let isActionActive = false
const input: TimelineCarouselInput = { x: 0, y: 0, panX: 0, panY: 0, dragX: 0, dragY: 0, wheel: 0, mapZoom: 1, mapOrbitX: 0, mapOrbitY: 0, active: false }
let viewMode: TimelineViewMode = initialViewMode

const timelineFlight = createTimelineFlightController({
  getPosition: () => virtualWheel, setPosition: position => { virtualWheel = position; updateScrollDrivenWheel() },
  getCameraPan: () => ({ x: input.panX, y: input.panY }),
  setCameraPan: (x, y) => { input.panX = clamp(x, -travelCameraPanLimit, travelCameraPanLimit); input.panY = clamp(y, -travelCameraPanLimit, travelCameraPanLimit) },
  getTargetScreenPosition: getAutopilotTargetScreenPosition, getCandidateIndexes: getAutopilotCandidateIndexes,
  getNextOrderedTargetIndex: getNextAutopilotTargetIndex, getMaxPosition: () => maxWheel,
  getIsMapMode: () => isMapMode, getIsPortraitMobile: () => portraitMobile,
  getPrefersReducedMotion: () => prefersReducedMotion, selectTarget: selectAutopilotTarget,
  startMedia: () => timelineBackgroundMedia?.start(),
})
const timelineCameraController = createTimelineCameraController({
  input, isMapMode: () => isMapMode, pause: () => pauseAutopilot({ preserveBoost: true }),
  panStep: cameraPanStep, getPanLimit: () => isMapMode ? mapCameraPanLimit : travelCameraPanLimit,
  minimumMapZoom: mapZoomMin, maximumMapZoom: mapZoomMax, mapZoomStep, mapOrbitLimit, mapOrbitStep: mapKeyboardOrbitStep,
})

$: timelineModel = createTimelinePortalModel(events, eraConfig)
$: sortedEvents = timelineModel.events
$: orderedSlugs = sortedEvents.map(e => e.slug)
$: screens = timelineModel.screens
$: spacetimeGraph = buildTimelineSpacetimeGraph(sortedEvents)
$: eraSegments = timelineModel.eraSegments
$: maxWheel = Math.max(0, screens.length - 1)
$: isMapMode = viewMode === 'map'
$: isBannerPresentation = presentation === 'banner'
$: displayedScreenIndex = selectedScreenIndex >= 0 || isMapMode ? selectedScreenIndex : Math.round(clamp(input.wheel, 0, maxWheel))
$: isLandscapeTouchMobile = viewportHeight < 520 && viewportWidth < 960
$: isCompactMobile = viewportWidth < 768 || isLandscapeTouchMobile
$: selectedScreen = displayedScreenIndex >= 0 && (isBannerPresentation || (sessionState === 'playing' && (isMapMode || (!isCompactMobile && selectedScreenIndex >= 0)))) ? sortedEvents[displayedScreenIndex] : null
$: selectedScreenView = selectedScreen && displayedScreenIndex >= 0 ? screens[displayedScreenIndex] : null
$: storyEvent = storyWindowIndex >= 0 ? sortedEvents[storyWindowIndex] ?? null : null
$: storyScreen = storyWindowIndex >= 0 ? screens[storyWindowIndex] ?? null : null
$: activeTimelineEvent = sortedEvents[Math.round(clamp(input.wheel, 0, maxWheel))] ?? null
$: activeEraSegment = getActiveTimelineEraSegment(input.wheel, eraSegments)
$: activeEraAccent = getEraMarkerColor(activeEraSegment?.key ?? 'unknown')
$: activeEraMedia = getTimelineEraMedia(sessionState === 'title' ? 'cosmic-origin' : activeEraSegment?.key)
$: isBoosting = $timelineFlight.isBoosting
$: shipControl.boosting = isBoosting
$: autopilotEnabled = $timelineFlight.autopilotEnabled
$: autopilotPhase = $timelineFlight.autopilotPhase
$: isAutopilotTraveling = autopilotEnabled && autopilotPhase === 'travel'
$: travelEffectStrength = isBoosting ? 1 : isAutopilotTraveling ? 0.58 : 0
$: simulationPaused = !isBannerPresentation && (menuOpen || storyWindowIndex >= 0)
$: activeRetrocausalNode = lockedRetrocausalNodeIndex !== null
  ? spacetimeGraph.nodes[lockedRetrocausalNodeIndex] ?? null
  : selectedScreenIndex >= 0 && spacetimeGraph.nodes[selectedScreenIndex]?.retrocausalTargetIndex !== null
    ? spacetimeGraph.nodes[selectedScreenIndex] ?? null : null
$: selectedRedactedNode = selectedRedactedIndex >= 0 ? spacetimeGraph.nodes[selectedRedactedIndex] ?? null : null
$: visitedSlugSet = new Set($timelineFlight.visitedSlugs)
$: visitedScreenIndexes = sortedEvents.reduce<number[]>((indexes, event, index) => {
  if (visitedSlugSet.has(event.slug)) indexes.push(index)
  return indexes
}, [])
$: lockOnIndex = hoveredStarIndex >= 0 ? hoveredStarIndex : selectedScreenIndex >= 0 ? selectedScreenIndex : ship.nearestNodeIndex >= 0 ? ship.nearestNodeIndex : Math.round(clamp(input.wheel, 0, maxWheel))
$: lockOnEvent = sortedEvents[lockOnIndex] ?? null
$: lockOnScreen = screens[lockOnIndex] ?? null
$: lockOnPosition = projectedStarPositions.find(p => p.index === lockOnIndex && p.size > 0) ?? null
$: lockOnIsVisited = Boolean(lockOnEvent && visitedSlugSet.has(lockOnEvent.slug))
$: timelineDockWidth = getTimelineDockWidth(viewportWidth)
$: timelineSideLaneWidth = Math.max(0, (viewportWidth - timelineDockWidth) / 2)
$: timelineSideMargin = getTimelineSideMargin(viewportWidth)
$: selectedCardWidth = getSelectedCardWidth(timelineSideLaneWidth, timelineSideMargin)
$: selectedStatusWidth = getStatusWidth(timelineSideLaneWidth)
$: timelineDockStyle = portraitMobile || isCompactMobile
  ? `bottom: max(0.5rem, calc(env(safe-area-inset-bottom) + 0.5rem)); width: ${isLandscapeTouchMobile && !isMapMode ? Math.min(250, Math.round(viewportWidth * 0.36)) : timelineDockWidth}px`
  : !isBannerPresentation && !isMapMode
    ? `bottom: clamp(3.6rem, 13.8vh, 8.2rem); width: min(${timelineDockWidth}px, 86vw)`
    : `width: ${timelineDockWidth}px`
$: selectedStarPosition = displayedScreenIndex >= 0
  ? projectedStarPositions.find(p => p.index === displayedScreenIndex && p.size > 0) ?? null : null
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
$: viewModeLabel = isMapMode ? 'Complete overview' : 'First-person chronology'
$: effectiveBezelMode = isMapMode ? 'map' : 'cockpit'
$: lockedPlayableSpec = !isMapMode && lockOnIndex >= 0 ? getStoryPlayableCheckpoint(sortedEvents[lockOnIndex]?.slug) : null
$: corridorLen = (spacetimeGraph.corridorNodesByRealm[currentRealmId] ?? []).length
$: remainingSignals = Math.max(0, requiredSignalsForRealm(corridorLen) - stageRuntime.tunedInRealm)
$: idleHint = !isBannerPresentation && sessionState === 'playing' && !menuOpen && storyWindowIndex < 0 && idleSeconds >= 10
  ? getTimelineContextualIdleHint({
      step: idleHintStep, isMapMode,
      originVisited: visitedSlugSet.has(sortedEvents[0]?.slug ?? ''),
      lockedTitle: lockOnPosition?.visible ? lockOnEvent?.title ?? null : null,
      gateCharge: stageRuntime.gateCharge, remainingSignals,
    })
  : ''

$: if (!hasInitializedBeginningPosition && screens.length > 0) initializeBeginningPosition()
$: if (isMapMode) pauseAutopilot()
$: if (hasMounted && !isBannerPresentation && activeEraSegment?.key && activeEraSegment.key !== $timelineFlight.activeEraKey) {
  timelineFlight.enterEra(activeEraSegment.key, activeEraSegment.displayName)
}

function recordPlayerActivity() {
  lastPlayerInputAt = typeof performance !== 'undefined' ? performance.now() : 0
  idleSeconds = 0
}

function syncUnlockedRealmsFromRuntime() {
  const next = [...stageRuntime.unlockedRealms]
  if (next.length !== unlockedRealms.length || next.some(id => !unlockedRealms.includes(id))) {
    unlockedRealms = next
    persistTimelineUnlockedRealms(unlockedRealms)
  }
}

function startNewExpeditionFromOrigin(wipeSavedProgress = false) {
  blurActiveTimelineButton(); pauseAutopilot(); shipHelm.clear(shipControl); isActionActive = false
  storyWindowIndex = -1; selectedRedactedIndex = -1; selectedScreenIndex = 0; viewMode = 'travel'
  unlockedRealms = resetShipAndRuntimeAtOrigin({ ship, stageRuntime, graph: spacetimeGraph, wipeSavedProgress })
  currentRealmId = 'primordial-seam'; virtualWheel = 0; updateScrollDrivenWheel()
  genesisSettled = true; sessionState = 'playing'; recordPlayerActivity()
  if (wipeSavedProgress) timelineBackgroundMedia?.replayFromStart()
  else timelineBackgroundMedia?.switchToEndLoopNow()
}

function enterAttractDemoMode() {
  if (isBannerPresentation || prefersReducedMotion) return
  genesisSettled = true; sessionState = 'demo'; viewMode = 'travel'
  timelineBackgroundMedia?.switchToEndLoopNow(); timelineFlight.enableAutopilot()
}

function applyPasscodeState(detail: { snapshot: TimelineSaveSnapshot; tunedIndexes: number[] }) {
  pauseAutopilot()
  const restored = restorePasscodeIntoRuntime({
    ship, stageRuntime, graph: spacetimeGraph, snapshot: detail.snapshot,
    tunedIndexes: detail.tunedIndexes, reloadVisited: () => timelineFlight.loadVisitedProgress(),
  })
  unlockedRealms = restored.unlockedRealms; currentRealmId = detail.snapshot.currentRealmId
  virtualWheel = clamp(restored.targetIndex, 0, maxWheel); updateScrollDrivenWheel()
  selectedScreenIndex = restored.targetIndex; genesisSettled = true
  timelineBackgroundMedia?.switchToEndLoopNow(); menuOpen = false; sessionState = 'playing'; recordPlayerActivity()
}

function enterCuratedStoryLevel(index: number) {
  const node = spacetimeGraph.nodes[index], spec = getStoryPlayableCheckpoint(node)
  if (!node || !spec || isMapMode) return false
  blurActiveTimelineButton(); pauseAutopilot(); selectedScreenIndex = -1; hoveredStarIndex = -1
  practice = node.id; shipHelm.clear(shipControl); sessionState = 'title'; return true
}
function updateScrollDrivenWheel() { input.wheel = clamp(virtualWheel, 0, maxWheel) }
function pauseAutopilot({ preserveBoost = false } = {}) { timelineFlight.pauseAutopilot({ preserveBoost }) }
function toggleBoost() { if (!isBannerPresentation) timelineFlight.toggleBoost() }
function toggleAutopilot() { if (!isBannerPresentation) timelineFlight.toggleAutopilot(selectedScreenIndex) }

function applyPositionDelta(deltaY: number, wheelDistance: number) {
  if (!isBannerPresentation && sessionState === 'demo') return startNewExpeditionFromOrigin(false)
  recordPlayerActivity(); pauseAutopilot({ preserveBoost: true })
  const impulse = -(deltaY / Math.max(wheelDistance, 1)) * 18 * (isBoosting ? manualBoostMultiplier : 1)
  applyShipImpulseThrust(ship, impulse, isBoosting)
}

const gestureController = createTimelineGestureController({
  input, getShell: () => shell, getIsMapMode: () => isMapMode, startMedia: () => timelineBackgroundMedia?.start(),
  pauseAutopilotPreserveBoost: () => pauseAutopilot({ preserveBoost: true }), resetWheelVelocity: () => {}, applyPositionDelta,
  onTravelDrag: (deltaX, deltaY, width, height) => {
    if (!isBannerPresentation && sessionState !== 'playing') return startNewExpeditionFromOrigin(false)
    blurActiveTimelineButton(); recordPlayerActivity()
    applyShipDragSteer(ship, deltaX, deltaY, width, height)
  },
  clearSelectedStar, onPanningChange: panning => { isPanningScene = panning },
})

function handleTouchStart(event: TouchEvent) {
  if (sessionState === 'title') return
  timelineBackgroundMedia?.start()
  if (isTimelineInteractiveTarget(event.target)) return
  if (sessionState === 'demo') return startNewExpeditionFromOrigin(false)
  recordPlayerActivity()
  if (isBannerPresentation && event.touches.length < 2) return gestureController.handleTouchEnd()
  gestureController.handleTouchStart(event)
}

function handleWheel(event: WheelEvent) {
  if (
    isBannerPresentation || sessionState === 'title' || menuOpen || storyWindowIndex >= 0 || !shell ||
    (!isPointInsideTimelineShell(shell, event.clientX, event.clientY) && !isTimelineShellVisible(shell))
  ) return
  if (sessionState === 'demo') { event.preventDefault(); return startNewExpeditionFromOrigin(false) }
  recordPlayerActivity(); timelineBackgroundMedia?.start(); pauseAutopilot({ preserveBoost: true }); event.preventDefault()
  updateTimelinePointer(input, shell, event.clientX, event.clientY)
  if (isMapMode) { setTimelineMapZoom(input, input.mapZoom * Math.exp(-event.deltaY * 0.0018), mapZoomMin, mapZoomMax); return }
  const wheelImpulse = -(event.deltaY / Math.max(window.innerHeight, 1)) * 28 * (isBoosting ? manualBoostMultiplier : 1)
  applyShipImpulseThrust(ship, wheelImpulse, isBoosting)
}

function handleKeyboardScroll(event: KeyboardEvent) {
  if (isBannerPresentation || (sessionState === 'title' && storyWindowIndex < 0) || event.altKey || event.ctrlKey || event.metaKey || !isTimelineShellVisible(shell)) return
  if (event.key === 'Escape') {
    if (storyWindowIndex >= 0) { storyWindowIndex = -1; recordPlayerActivity() }
    else if (selectedRedactedIndex >= 0) selectedRedactedIndex = -1
    else menuOpen = !menuOpen
    event.preventDefault(); return
  }
  if (menuOpen || storyWindowIndex >= 0 || isTimelineTextEntryTarget(event.target)) return
  if ((event.key === 'Enter' || event.key === ' ') && sessionState !== 'title' && isTimelineInteractiveTarget(event.target)) return
  if (sessionState === 'demo') { event.preventDefault(); return startNewExpeditionFromOrigin(false) }
  recordPlayerActivity()
  if (event.key === 'Shift' && !isMapMode && !prefersReducedMotion) { timelineFlight.setBoostKeyHeld(true); return }
  if (event.shiftKey) return
  const keyLower = event.key.toLowerCase()
  if (keyLower === 'm') { setViewMode(isMapMode ? 'travel' : 'map'); event.preventDefault(); return }
  if (keyLower === 'f' && !isMapMode && lockedPlayableSpec) { enterCuratedStoryLevel(lockOnIndex); event.preventDefault(); return }
  if ((keyLower === 'e' || event.key === 'Enter') && lockOnIndex >= 0) { openTimelineRecord(lockOnIndex); event.preventDefault(); return }
  if (keyLower === 'j' && !isMapMode && activeRetrocausalNode) { jumpRetrocausalRift(); event.preventDefault(); return }
  if (isMapMode) { if (timelineCameraController.handleKey(event)) event.preventDefault(); return }
  blurActiveTimelineButton()
  if (shipHelm.onKeyDown(event.key, shipControl)) {
    isActionActive = Boolean(shipControl.braking)
    timelineBackgroundMedia?.start()
    pauseAutopilot({ preserveBoost: true })
    event.preventDefault()
  }
}

function handleKeyboardUp(event: KeyboardEvent) {
  if (event.key === 'Shift') timelineFlight.setBoostKeyHeld(false)
  shipHelm.onKeyUp(event.key, shipControl); isActionActive = Boolean(shipControl.braking)
}

function handleResize() { syncViewportMode(); scheduleSelectedGuideLineSync() }

function initializeBeginningPosition() {
  virtualWheel = 0; input.wheel = 0
  if (spacetimeGraph.nodes[0]) { placeShipAtNode(ship, spacetimeGraph, 0, true); ship.pos[0] = spacetimeGraph.nodes[0].worldPos[0] - 180 }
  hasInitializedBeginningPosition = true
}

function setViewMode(nextViewMode: TimelineViewMode) {
  if (viewMode === nextViewMode) return
  pauseAutopilot(); shipHelm.clear(shipControl); isActionActive = false; viewMode = nextViewMode
  input.panX = 0; input.panY = 0; input.mapZoom = 1; input.mapOrbitX = 0; input.mapOrbitY = 0
  projectedStarPositions = []; selectedCardAnchor = null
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
  selectedGuideLineFrame = window.requestAnimationFrame(() => { selectedGuideLineFrame = 0; syncSelectedGuideLineAnchor() })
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

function getAutopilotCandidateIndexes() { return spacetimeGraph.corridorNodesByRealm[ship.currentRealmId] ?? [] }

function getNextAutopilotTargetIndex(currentIndex: number, previousTarget: number) {
  const corridor = spacetimeGraph.corridorNodesByRealm[ship.currentRealmId] ?? []
  if (corridor.length === 0) return null
  if (previousTarget < 0) return (corridor.includes(currentIndex) ? currentIndex : corridor[0]) ?? null
  const pos = corridor.indexOf(previousTarget)
  if (pos >= 0 && pos + 1 < corridor.length) return corridor[pos + 1]
  const forwardPortal = spacetimeGraph.portals.find(portal => portal.fromRealmId === ship.currentRealmId && portal.isForward)
  return forwardPortal ? forwardPortal.targetNodeIndex : corridor[0]
}

function selectStar(index: number) { pauseAutopilot({ preserveBoost: true }); selectAutopilotTarget(index) }

function markTimelineRecordVisited(index: number) {
  const slug = sortedEvents[index]?.slug
  if (slug) timelineFlight.markVisited(slug)
  creditStageNodeDecoded(stageRuntime, index, spacetimeGraph, currentRealmId)
  syncUnlockedRealmsFromRuntime()
}

function clearSelectedStar() { selectedScreenIndex = -1; selectedRedactedIndex = -1; hoveredStarIndex = -1; selectedCardAnchor = null }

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
  syncUnlockedRealmsFromRuntime()
  if (!autopilotEnabled && viewMode === 'travel') {
    const idx = clamp(event.detail.nearestNodeIndex, 0, maxWheel)
    if (prevRealm !== currentRealmId) { selectedScreenIndex = -1; selectedRedactedIndex = -1 }
    if (Math.abs(virtualWheel - idx) >= 0.5) { virtualWheel = idx; updateScrollDrivenWheel() }
  }
}

  function handleStarPointerDown(event: PointerEvent, index: number) {
  event.stopPropagation()
  if (event.pointerType !== 'mouse' || event.button === 0) setHoveredStar(index)
}

function openTimelineRecord(index: number) {
  const node = spacetimeGraph.nodes[index]
  if (node?.isRedacted) {
    pauseAutopilot({ preserveBoost: true })
    selectedRedactedIndex = selectedRedactedIndex === index ? -1 : index
    selectedScreenIndex = -1
    return
  }
  const url = sortedEvents[index]?.url
  if (!url || typeof window === 'undefined') return
  if (isBannerPresentation) {
    markTimelineRecordVisited(index)
    window.location.href = getTimelineRecordHref(url)
    return
  }
  pauseAutopilot()
  shipHelm.clear(shipControl)
  isActionActive = false
  selectedScreenIndex = index
  storyWindowIndex = index
  recordPlayerActivity()
}

function handleStarClick(event: MouseEvent, index: number) {
  event.preventDefault()
  event.stopPropagation()
  if (!isBannerPresentation && sessionState !== 'playing') {
    startNewExpeditionFromOrigin(false)
    if (index === 0) openTimelineRecord(0)
    return
  }
  recordPlayerActivity()
  const node = spacetimeGraph.nodes[index]
  if (node?.isRedacted) {
    pauseAutopilot({ preserveBoost: true })
    selectedRedactedIndex = selectedRedactedIndex === index ? -1 : index
    selectedScreenIndex = -1
    return
  }
  selectedRedactedIndex = -1
  if (!isBannerPresentation) {
    const wasAlreadySelected = selectedScreenIndex === index
    selectStar(index)
    if (viewMode === 'map') {
      if (unlockedRealms.includes(node.realmId)) {
        placeShipAtNode(ship, spacetimeGraph, index, true); currentRealmId = node.realmId
        virtualWheel = clamp(index, 0, maxWheel); updateScrollDrivenWheel()
      }
      if (isCompactMobile && !wasAlreadySelected) return
      openTimelineRecord(index); return
    }
    openTimelineRecord(index); return
  }
  if (selectedScreenIndex === index) { pauseAutopilot(); openTimelineRecord(index); return }
  selectStar(index)
}

function setHoveredStar(index: number) { hoveredStarIndex = index }
function clearHoveredStar(index: number) { if (hoveredStarIndex === index) hoveredStarIndex = -1 }
function syncViewportMode() {
  if (typeof window === 'undefined') return
  viewportWidth = window.innerWidth; viewportHeight = window.innerHeight
  portraitMobile = window.innerWidth <= 760 && window.innerHeight > window.innerWidth
}

const shipCockpit = createShipCockpitHandlers({
  ship, control: shipControl, helm: shipHelm,
  getGraph: () => spacetimeGraph, getMaxWheel: () => maxWheel, getSelectedIndex: () => selectedScreenIndex,
  getIsBoosting: () => isBoosting, getUnlockedRealms: () => stageRuntime.unlockedRealms,
  startMedia: () => timelineBackgroundMedia?.start(),
  pauseAutopilotPreserveBoost: () => pauseAutopilot({ preserveBoost: true }),
  onActionChange: active => { isActionActive = active; recordPlayerActivity() },
  onRealmChange: realmId => { currentRealmId = realmId; recordPlayerActivity() },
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
  for (const r of loadTimelineUnlockedRealms()) stageRuntime.unlockedRealms.add(r)
  unlockedRealms = [...stageRuntime.unlockedRealms]
  for (let i = 0; i < sortedEvents.length; i++) {
    if ($timelineFlight.visitedSlugs.includes(sortedEvents[i].slug)) {
      creditStageNodeDecoded(stageRuntime, i, spacetimeGraph, currentRealmId)
    }
  }
  syncUnlockedRealmsFromRuntime()
  timelineFlight.initializeEra(activeEraSegment?.key ?? '')
  recordPlayerActivity()

  const unbindRuntimeLifecycle = bindTimelineRuntimeLifecycle({
    shell, getAutopilotEnabled: () => autopilotEnabled,
    pauseAutopilot: () => pauseAutopilot(),
    enableAutopilot: () => { if (sessionState === 'demo') timelineFlight.enableAutopilot() },
    onPrefersReducedMotionChange: prefers => {
      prefersReducedMotion = prefers
    },
    onRuntimeActiveChange: active => { runtimeActive = active },
  })
  updateScrollDrivenWheel()
  if (shell) shell.dataset.timelineInitialized = 'true'

  const unbindWindowEvents = bindTimelineWindowEvents({
    onPointerMove: gestureController.handlePointerMove, onTouchStart: handleTouchStart,
    onTouchMove: gestureController.handleTouchMove, onTouchEnd: gestureController.handleTouchEnd,
    onWheel: handleWheel, onKeyDown: handleKeyboardScroll, onKeyUp: handleKeyboardUp, onResize: handleResize,
  })

  const gameClockTimer = window.setInterval(() => {
    if (isBannerPresentation || !runtimeActive || document.visibilityState !== 'visible') return
    if (sessionState === 'playing' && !menuOpen && storyWindowIndex < 0) {
      const elapsed = Math.floor((performance.now() - lastPlayerInputAt) / 1000)
      idleSeconds = elapsed
      if (elapsed >= 10 && (elapsed - 10) % 6 === 0) idleHintStep += 1
    }
  }, 1000)

  return () => {
    window.clearInterval(gameClockTimer); shipHelm.clear(shipControl)
    unbindRuntimeLifecycle(); unbindWindowEvents()
    if (selectedGuideLineFrame) window.cancelAnimationFrame(selectedGuideLineFrame)
    selectedGuideLineFrame = 0; pauseAutopilot(); hasMounted = false
  }
})
onDestroy(() => {
  gestureController.reset()
  if (selectedGuideLineFrame) window.cancelAnimationFrame(selectedGuideLineFrame)
  selectedGuideLineFrame = 0; pauseAutopilot(); timelineFlight.destroy()
})
</script>

<div
  bind:this={shell}
  class={`home-intro-environment home-intro-environment--background-ready pointer-events-auto cursor-grab ${sessionState === 'title' ? 'touch-auto' : isBannerPresentation ? 'touch-pan-y' : 'touch-none'}`}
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
  data-timeline-session={sessionState}
  data-timeline-era={activeEraSegment?.key ?? 'unknown'}
  data-timeline-boosting={isBoosting ? 'true' : 'false'}
  data-timeline-autopilot-enabled={autopilotEnabled ? 'true' : 'false'}
  data-timeline-autopilot-phase={autopilotPhase}
  data-timeline-autopilot-target={$timelineFlight.autopilotTargetIndex}
  on:pointerdown|capture={e => sessionState !== 'title' && gestureController.handleScenePointerDown(e)}
  on:pointermove|capture={e => sessionState !== 'title' && gestureController.handleScenePointerMove(e)}
  on:pointerup|capture={e => sessionState !== 'title' && gestureController.handleScenePointerUp(e)}
  on:pointercancel|capture={e => sessionState !== 'title' && gestureController.handleScenePointerUp(e)}
>
  <div class="home-intro-background-curtain" aria-hidden="true"></div>

  {#if sessionState === 'title'}
    <TimelineVoyage graph={spacetimeGraph} bind:unsaved {practice} reduced={prefersReducedMotion} reading={storyWindowIndex >= 0} active={runtimeActive}
      on:read={e => openTimelineRecord(e.detail)}
      on:archive={() => {
        if (practice) { practice = ''; sessionState = 'playing'; recordPlayerActivity() }
        else { startNewExpeditionFromOrigin(false); setViewMode('map') }
      }} />
  {:else}
  <TimelinePortalCarouselScene
    {input} {screens} graph={spacetimeGraph} {ship} {shipControl} {stageRuntime}
    {simulationPaused} {genesisSettled}
    selectedScreenIndex={displayedScreenIndex} hoveredScreenIndex={hoveredStarIndex} {viewMode}
    ambientOrbitEnabled={!prefersReducedMotion && runtimeActive}
    {autopilotEnabled} autopilotTargetIndex={$timelineFlight.autopilotTargetIndex}
    {visitedScreenIndexes} {travelEffectStrength} {autopilotPhase}
    showCockpitChrome={!isBannerPresentation && sessionState === 'playing'}
    on:starpositions={handleStarPositions} on:shipstate={handleShipState}
  />
  <TimelineBackgroundMedia
    bind:this={timelineBackgroundMedia}
    videoSrc={activeEraMedia.videoSrc} posterSrc={activeEraMedia.posterSrc}
    endPosterSrc={activeEraMedia.endPosterSrc ?? ''} endLoopVideoSrc={activeEraMedia.endLoopVideoSrc ?? ''}
    playOnceHoldEnd={Boolean(activeEraMedia.playOnceHoldEnd)}
    playbackRate={activeEraMedia.playbackRate} eraKey={activeEraMedia.eraKey}
    tintColor={activeEraMedia.tintColor} loopStartSeconds={activeEraMedia.loopStartSeconds ?? 0}
    on:settled={(e) => { genesisSettled = e.detail.settled }}
  />

  {#if !isBannerPresentation}
    <div
      class="nes-cockpit-bezel" class:nes-cockpit-bezel--map-edges={effectiveBezelMode === 'map'}
      data-timeline-cockpit-bezel data-timeline-bezel-mode={effectiveBezelMode} aria-hidden="true"
    ></div>
  {/if}

  <div
    class={`pointer-events-auto absolute inset-0 z-[3] cursor-grab ${isBannerPresentation ? 'touch-pan-y' : 'touch-none'}`}
    class:cursor-grabbing={isPanningScene} aria-hidden="true"
  ></div>

  <TimelineConstellationOverlay lines={isMapMode ? constellationLines : []} guideLine={selectedGuideLine} isOverview={isMapMode} />

  {#if isBannerPresentation}
    <div
      class="pointer-events-none absolute left-4 top-4 z-[6] hidden max-w-sm rounded-lg border border-cyan-100/15 bg-slate-950/70 px-4 py-3 font-mono text-slate-100 backdrop-blur-md md:block"
      data-timeline-navigator-heading
    >
      <div class="text-[0.65rem] font-black uppercase tracking-[0.18em] text-cyan-200">
        {screens.length} destinations · {viewModeLabel}
      </div>
      <a
        href="/timeline/"
        class="pointer-events-auto mt-1.5 inline-flex text-[0.65rem] font-black uppercase tracking-[0.14em] text-cyan-200 underline decoration-cyan-400/40 underline-offset-4 hover:text-white"
        data-timeline-interactive
      >Launch full chronology game</a>
    </div>
  {/if}

  <div class="pointer-events-none absolute inset-0 z-[5]" data-timeline-interactive>
    {#each visibleStarControls as control (control.index)}
      <button
        type="button"
        class="pointer-events-auto absolute cursor-pointer rounded-full border-0 bg-transparent p-0 opacity-0 focus-visible:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-200"
        style={getTimelineStarControlStyle(control)}
        aria-label={control.node.isRedacted ? `Inspect pruned anomaly: ${control.node.title}` : `Decode timeline record: ${control.node.title}`}
        title={control.node.title}
        data-timeline-interactive data-timeline-star-control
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

  {#if !isBannerPresentation && sessionState === 'playing'}
    <TimelineCockpitControls
      {isMapMode} {isBannerPresentation} {currentRealmId} {unlockedRealms}
      hasLockedWorld={Boolean(lockOnEvent && !spacetimeGraph.nodes[lockOnIndex]?.isRedacted)}
      {lockedPlayableSpec}
      retrocausalNode={activeRetrocausalNode} {selectedRedactedNode} {isBoosting} actionActive={isActionActive}
      on:steer={(e) => { recordPlayerActivity(); shipCockpit.steer(e.detail.x, e.detail.y) }}
      on:action={(e) => { shipCockpit.setAction(e.detail.active) }} on:actionpulse={() => { shipCockpit.pulseAction() }}
      on:selectstage={(e) => { shipCockpit.selectStage(e.detail.realmId) }}
      on:enterlevel={() => enterCuratedStoryLevel(lockOnIndex)}
      on:boost={(e) => { recordPlayerActivity(); timelineFlight.setBoostKeyHeld(e.detail.active) }}
      on:openstory={() => openTimelineRecord(lockOnIndex)} on:jump={jumpRetrocausalRift}
      on:dismissredacted={() => { selectedRedactedIndex = -1 }}
    />
  {/if}

  {#if isBannerPresentation || (sessionState === 'playing' && (!isLandscapeTouchMobile || isMapMode))}
    <TimelinePortalNavigation
      {activeEraSegment} {activeTimelineEvent} {currentRealmId} {viewMode} {isMapMode} {isBannerPresentation} {autopilotEnabled} {autopilotPhase}
      {isBoosting} {idleHint} actionActive={isActionActive} {timelineDockStyle} {cameraPanStep}
      canReadLocked={!isBannerPresentation && Boolean(lockOnEvent && !spacetimeGraph.nodes[lockOnIndex]?.isRedacted)}
      boostDisabled={prefersReducedMotion || (autopilotEnabled && !isAutopilotTraveling)}
      on:pan={(event) => { recordPlayerActivity(); timelineCameraController.pan(event.detail.x, event.detail.y) }}
      on:thrust={(event) => { recordPlayerActivity(); shipCockpit.steer(event.detail.x, event.detail.y) }}
      on:nudge={(event) => { recordPlayerActivity(); shipCockpit.nudge(event.detail.x, event.detail.y) }}
      on:action={(event) => { shipCockpit.setAction(event.detail.active) }} on:actionpulse={() => { shipCockpit.pulseAction() }}
      on:zoom={(event) => { recordPlayerActivity(); timelineCameraController.zoom(event.detail.multiplier) }}
      on:orbit={(event) => { recordPlayerActivity(); timelineCameraController.orbit(event.detail.x, event.detail.y) }}
      on:reset={() => { recordPlayerActivity(); isMapMode ? timelineCameraController.reset() : shipCockpit.recenter() }}
      on:viewmode={(event) => { recordPlayerActivity(); setViewMode(event.detail) }}
      on:autopilottoggle={toggleAutopilot} on:boosttoggle={toggleBoost} on:openstory={() => openTimelineRecord(lockOnIndex)}
    />
  {/if}

  {#if !isBannerPresentation && sessionState === 'playing'}
    <TimelineFlightHud
      lockEvent={lockOnEvent} lockScreen={lockOnScreen} lockPosition={lockOnPosition} lockIsVisited={lockOnIsVisited}
      {isBoosting} visitedCount={visitedScreenIndexes.length} totalCount={sortedEvents.length}
      eraName={activeEraSegment?.displayName ?? ''} eraTransitionName={$timelineFlight.eraTransitionName}
      eraTransitionSequence={$timelineFlight.eraTransitionSequence} eraTransitionVisible={$timelineFlight.eraTransitionVisible}
    />
  {/if}

  <TimelineSelectedRecord
    {selectedScreen} {selectedScreenView} {selectedCardStyle} {selectedStatusStyle} openInModal={!isBannerPresentation}
    on:open={() => (isBannerPresentation ? markTimelineRecordVisited(displayedScreenIndex) : openTimelineRecord(displayedScreenIndex))}
  />

  {#if !isBannerPresentation}
    <TimelineGameMenu
      {sessionState} {menuOpen} {isMapMode} {currentRealmId} {unlockedRealms} visitedSlugs={$timelineFlight.visitedSlugs}
      {orderedSlugs} totalRecords={sortedEvents.length}
      on:startgame={() => startNewExpeditionFromOrigin(false)} on:startdemo={enterAttractDemoMode}
      on:campaign={() => { pauseAutopilot(); shipHelm.clear(shipControl); menuOpen = false; sessionState = 'title' }}
      on:togglemenu={(e) => { menuOpen = e.detail.open }} on:togglemap={() => setViewMode(isMapMode ? 'travel' : 'map')}
      on:applypasscode={(e) => applyPasscodeState(e.detail)} on:restart={() => startNewExpeditionFromOrigin(true)}
    />
  {/if}
  {/if}
  {#if !isBannerPresentation}
    <TimelineStoryWindow
      activeEvent={storyEvent} activeScreen={storyScreen}
      on:decoded={() => markTimelineRecordVisited(storyWindowIndex)}
      on:close={() => { storyWindowIndex = -1; recordPlayerActivity() }}
    />
  {/if}
</div>
