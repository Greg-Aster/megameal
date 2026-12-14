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
import TimelineThreeOverlay from './TimelineThreeOverlay.svelte'
import { getTimelineEraMedia } from './timelineEraMedia'
import { createTimelineStageRuntime, creditStageNodeDecoded, requiredSignalsForRealm } from './timelineLevelMechanics'
import {
  type TimelineGameplayPerspective, applyMultiverseDirectionalNudge,
  createMultiverseState, deploy4xRelayOutpost, getStoryPlayableCheckpoint, getUnlockedCosmicMenuCourses,
  grantQuantumSauce, isStoryLevelCleared, launchNodePerspectiveDescent, markStoryLevelCleared,
  resetMultiverse4xState, returnToSpaceOverworld, triggerMissionPulseWave,
} from './timelineMultiverseModes'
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
  type ShipControlInput, applyShipImpulseThrust, createShipCockpitHandlers,
  createShipKeyboardHelm, createTimelineShipState, isShipNearTimelineNode, placeShipAtNode, triggerRetrocausalJump,
} from './timelineShipFlight'
import { type TimelineRealmId, buildTimelineSpacetimeGraph } from './timelineSpacetimeGraph'
import {
  type TimelineIntroState, completeIntroState, createInitialIntroState,
  enterIntroFlashReveal, stepTimelineIntroSequence,
} from './timelineWarpIntro'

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
let intro: TimelineIntroState = createInitialIntroState(presentation === 'banner')
let attractCountdown = 24, lastPlayerInputAt = 0, idleHintStep = 0, idleSeconds = 0

const {
  cameraPanStep, travelCameraPanLimit, mapCameraPanLimit, mapZoomMin,
  mapZoomMax, mapZoomStep, mapOrbitLimit, mapKeyboardOrbitStep,
} = TIMELINE_CAROUSEL_CONSTANTS
const manualBoostMultiplier = 2.15, stageRuntime = createTimelineStageRuntime(), multiverse = createMultiverseState()
const ship = createTimelineShipState(), shipControl: ShipControlInput = { steerX: 0, steerY: 0, boosting: false }, shipHelm = createShipKeyboardHelm()
let isActionActive = false, activePerspective: TimelineGameplayPerspective = 'space-corridor', hudTick = 0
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
$: selectedStarPosition = displayedScreenIndex >= 0
  ? projectedStarPositions.find(p => p.index === displayedScreenIndex && (isBannerPresentation ? p.size > 0 : p.visible)) ?? null : null
$: isNearDisplayedStar = hudTick >= 0 && displayedScreenIndex >= 0 && Boolean(selectedStarPosition?.visible) && isShipNearTimelineNode(ship, spacetimeGraph, displayedScreenIndex)
$: selectedScreen = activePerspective === 'space-corridor' && displayedScreenIndex >= 0 && (isBannerPresentation || (sessionState === 'playing' && (isMapMode ? selectedScreenIndex >= 0 : !isCompactMobile && isNearDisplayedStar))) ? sortedEvents[displayedScreenIndex] : null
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
$: simulationPaused = !isBannerPresentation && (menuOpen || storyWindowIndex >= 0 || (sessionState === 'title' && intro.phase !== 'autopilot-approach'))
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
$: lockOnPosition = projectedStarPositions.find(p => p.index === lockOnIndex && p.visible) ?? null
$: isNearLockedWorld = hudTick >= 0 && Boolean(lockOnEvent && !spacetimeGraph.nodes[lockOnIndex]?.isRedacted) && (isMapMode || (Boolean(lockOnPosition?.visible) && (hoveredStarIndex >= 0 || isShipNearTimelineNode(ship, spacetimeGraph, lockOnIndex))))
$: lockOnIsVisited = Boolean(lockOnEvent && visitedSlugSet.has(lockOnEvent.slug))
$: timelineDockWidth = getTimelineDockWidth(viewportWidth)
$: timelineSideLaneWidth = Math.max(0, (viewportWidth - timelineDockWidth) / 2)
$: timelineSideMargin = getTimelineSideMargin(viewportWidth)
$: selectedCardWidth = getSelectedCardWidth(timelineSideLaneWidth, timelineSideMargin)
$: selectedStatusWidth = getStatusWidth(timelineSideLaneWidth)
$: timelineDockStyle = !isBannerPresentation && !isMapMode
  ? ''
  : portraitMobile || isCompactMobile
    ? `bottom: calc(env(safe-area-inset-bottom) + 0.5rem); width: ${isLandscapeTouchMobile && !isMapMode ? Math.min(250, Math.round(viewportWidth * 0.36)) : timelineDockWidth}px`
    : `width: ${timelineDockWidth}px`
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
$: effectiveBezelMode = activePerspective === 'cockpit-racer' ? 'cockpit' : isMapMode ? 'map' : intro.bezelMode
$: lockedPlayableSpec = !isMapMode && isNearLockedWorld && lockOnIndex >= 0 ? getStoryPlayableCheckpoint(sortedEvents[lockOnIndex]?.slug) : null
$: lockedLevelCleared = lockOnIndex >= 0 && isStoryLevelCleared(multiverse, sortedEvents[lockOnIndex]?.slug) && hudTick >= 0
$: lockedCanDeployBeacon = lockOnIndex >= 0 && visitedSlugSet.has(sortedEvents[lockOnIndex]?.slug ?? '') && (!getStoryPlayableCheckpoint(sortedEvents[lockOnIndex]?.slug) || lockedLevelCleared) && hudTick >= 0
$: lockedHasBeacon = lockOnIndex >= 0 && multiverse.outpostNodeIndexes.has(lockOnIndex) && hudTick >= 0
$: hudState = hudTick >= 0 ? { sauce: multiverse.quantumSauce, beacons: multiverse.outpostNodeIndexes.size, toast: multiverse.statusToastTimer > 0 ? multiverse.statusToast : '' } : { sauce: 0, beacons: 0, toast: '' }
$: unlockedCoursesCount = getUnlockedCosmicMenuCourses(unlockedRealms, visitedSlugSet).length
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

function triggerBigBangWhiteFlashReveal() {
  if (isBannerPresentation || sessionState !== 'title' || (intro.phase !== 'big-bang' && intro.phase !== 'warp-tunnel')) return
  intro = enterIntroFlashReveal({ intro, ship, graph: spacetimeGraph })
  genesisSettled = true
  timelineBackgroundMedia?.switchToEndLoopNow()
}

function startNewExpeditionFromOrigin(wipeSavedProgress = false) {
  blurActiveTimelineButton(); pauseAutopilot(); shipHelm.clear(shipControl); isActionActive = false
  storyWindowIndex = -1; selectedRedactedIndex = -1; selectedScreenIndex = 0; viewMode = 'travel'
  const skipReset = !wipeSavedProgress && sessionState === 'title' && (intro.phase === 'await-takeover' || intro.phase === 'autopilot-approach')
  if (wipeSavedProgress) resetMultiverse4xState(multiverse)
  if (!skipReset) unlockedRealms = resetShipAndRuntimeAtOrigin({ ship, stageRuntime, graph: spacetimeGraph, wipeSavedProgress })
  currentRealmId = 'primordial-seam'; virtualWheel = 0; updateScrollDrivenWheel(); hudTick += 1
  intro = completeIntroState(intro); genesisSettled = true; sessionState = 'playing'; recordPlayerActivity()
  if (wipeSavedProgress) timelineBackgroundMedia?.replayFromStart()
  else timelineBackgroundMedia?.switchToEndLoopNow()
}

function enterAttractDemoMode() {
  if (isBannerPresentation || sessionState !== 'title' || prefersReducedMotion) return
  intro = completeIntroState(intro); genesisSettled = true; sessionState = 'demo'; viewMode = 'travel'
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
  selectedScreenIndex = restored.targetIndex; intro = completeIntroState(intro); genesisSettled = true
  timelineBackgroundMedia?.switchToEndLoopNow(); menuOpen = false; sessionState = 'playing'; recordPlayerActivity()
}

function enterCuratedStoryLevel(index: number) {
  const node = spacetimeGraph.nodes[index], spec = getStoryPlayableCheckpoint(node)
  if (!node || !spec || isMapMode) return false
  blurActiveTimelineButton(); pauseAutopilot(); selectedScreenIndex = -1; hoveredStarIndex = -1
  launchNodePerspectiveDescent(multiverse, node, spec.mode)
  activePerspective = spec.mode; hudTick += 1; recordPlayerActivity(); return true
}
function engageTimelineStop(index: number) {
  if (!isBannerPresentation && !isMapMode && activePerspective === 'space-corridor') {
    const spec = getStoryPlayableCheckpoint(spacetimeGraph.nodes[index])
    if (spec && !isStoryLevelCleared(multiverse, sortedEvents[index]?.slug)) { enterCuratedStoryLevel(index); return }
  }
  openTimelineRecord(index)
}
function triggerAscendOrbit() { blurActiveTimelineButton(); returnToSpaceOverworld(multiverse); activePerspective = 'space-corridor'; hudTick += 1; recordPlayerActivity() }
function updateScrollDrivenWheel() { input.wheel = clamp(virtualWheel, 0, maxWheel) }
function pauseAutopilot({ preserveBoost = false } = {}) { timelineFlight.pauseAutopilot({ preserveBoost }) }
function toggleBoost() { if (!isBannerPresentation) timelineFlight.toggleBoost() }
function toggleAutopilot() { if (!isBannerPresentation) timelineFlight.toggleAutopilot(selectedScreenIndex) }

function applyPositionDelta(deltaY: number, wheelDistance: number) {
  if (!isBannerPresentation && sessionState === 'demo') return startNewExpeditionFromOrigin(false)
  recordPlayerActivity(); pauseAutopilot({ preserveBoost: true })
  const impulse = -(deltaY / Math.max(wheelDistance, 1)) * 18 * (isBoosting ? manualBoostMultiplier : 1)
  if (!applyMultiverseDirectionalNudge(multiverse, Math.sign(impulse) || 1, impulse * 0.14, isBoosting)) applyShipImpulseThrust(ship, impulse, isBoosting)
}

const gestureController = createTimelineGestureController({
  input, getShell: () => shell, getIsMapMode: () => isMapMode, startMedia: () => timelineBackgroundMedia?.start(),
  pauseAutopilotPreserveBoost: () => pauseAutopilot({ preserveBoost: true }), resetWheelVelocity: () => {}, applyPositionDelta,
  onTravelSteer: (sx, sy) => {
    if (!isBannerPresentation && sessionState !== 'playing') { if (sx !== 0 || sy !== 0) startNewExpeditionFromOrigin(false); return }
    if (sx !== 0 || sy !== 0) { blurActiveTimelineButton(); recordPlayerActivity() }
    shipCockpit.steer(sx, sy)
  },
  clearSelectedStar, onPanningChange: panning => { isPanningScene = panning },
})

function handleTouchStart(event: TouchEvent) {
  if (!isBannerPresentation && sessionState === 'title' && intro.phase === 'big-bang') return
  timelineBackgroundMedia?.start()
  if (isTimelineInteractiveTarget(event.target)) return
  if (!isBannerPresentation && (sessionState === 'demo' || (sessionState === 'title' && (intro.phase === 'await-takeover' || intro.phase === 'autopilot-approach')))) return startNewExpeditionFromOrigin(false)
  recordPlayerActivity()
  if (isBannerPresentation && event.touches.length < 2) return gestureController.handleTouchEnd()
  gestureController.handleTouchStart(event)
}

function handleWheel(event: WheelEvent) {
  if (
    isBannerPresentation || menuOpen || storyWindowIndex >= 0 || !shell ||
    (!isPointInsideTimelineShell(shell, event.clientX, event.clientY) && !isTimelineShellVisible(shell))
  ) return
  if (sessionState === 'demo' || (sessionState === 'title' && (intro.phase === 'await-takeover' || intro.phase === 'autopilot-approach'))) { event.preventDefault(); return startNewExpeditionFromOrigin(false) }
  if (sessionState === 'title') return
  recordPlayerActivity(); timelineBackgroundMedia?.start(); pauseAutopilot({ preserveBoost: true }); event.preventDefault()
  updateTimelinePointer(input, shell, event.clientX, event.clientY)
  if (isMapMode) { setTimelineMapZoom(input, input.mapZoom * Math.exp(-event.deltaY * 0.0018), mapZoomMin, mapZoomMax); return }
  const wheelImpulse = -(event.deltaY / Math.max(window.innerHeight, 1)) * 28 * (isBoosting ? manualBoostMultiplier : 1)
  if (!applyMultiverseDirectionalNudge(multiverse, Math.sign(wheelImpulse) || 1, wheelImpulse * 0.16, isBoosting)) applyShipImpulseThrust(ship, wheelImpulse, isBoosting)
}

function handleKeyboardScroll(event: KeyboardEvent) {
  if (isBannerPresentation || event.altKey || event.ctrlKey || event.metaKey || !isTimelineShellVisible(shell)) return
  if (event.key === 'Escape') {
    if (storyWindowIndex >= 0) { storyWindowIndex = -1; recordPlayerActivity() }
    else if (selectedRedactedIndex >= 0) selectedRedactedIndex = -1
    else menuOpen = !menuOpen
    event.preventDefault(); return
  }
  if (menuOpen || storyWindowIndex >= 0 || isTimelineTextEntryTarget(event.target)) return
  if ((event.key === 'Enter' || event.key === ' ') && sessionState !== 'title' && isTimelineInteractiveTarget(event.target) && activePerspective === 'space-corridor') return
  if (sessionState === 'demo') { event.preventDefault(); return startNewExpeditionFromOrigin(false) }
  if (sessionState === 'title') {
    const k = event.key.toLowerCase()
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); startNewExpeditionFromOrigin(false) }
    else if ((intro.phase === 'await-takeover' || intro.phase === 'autopilot-approach') && (k === 'w' || k === 'a' || k === 's' || k === 'd' || k.startsWith('arrow'))) {
      event.preventDefault(); startNewExpeditionFromOrigin(false); shipHelm.onKeyDown(event.key, shipControl)
    }
    return
  }
  recordPlayerActivity()
  if (event.key === 'Shift' && !isMapMode && !prefersReducedMotion) { timelineFlight.setBoostKeyHeld(true); return }
  const keyLower = event.key.toLowerCase()
  if (!event.shiftKey) {
    if (keyLower === 'm') { if (activePerspective !== 'space-corridor') triggerAscendOrbit(); setViewMode(isMapMode ? 'travel' : 'map'); event.preventDefault(); return }
    if (keyLower === 'r' && activePerspective !== 'space-corridor') { triggerAscendOrbit(); event.preventDefault(); return }
    if (activePerspective === 'space-corridor') {
      if (keyLower === 'b' && isNearLockedWorld && lockOnIndex >= 0) { deployLockedBeacon(); event.preventDefault(); return }
      if (keyLower === 'f' && !isMapMode && lockedPlayableSpec) { enterCuratedStoryLevel(lockOnIndex); event.preventDefault(); return }
      if ((keyLower === 'e' || event.key === 'Enter') && isNearLockedWorld && lockOnIndex >= 0) { engageTimelineStop(lockOnIndex); event.preventDefault(); return }
      if (keyLower === 'j' && !isMapMode && activeRetrocausalNode) { jumpRetrocausalRift(); event.preventDefault(); return }
    } else if (event.key === ' ') triggerMissionPulseWave(multiverse)
  }
  if (isMapMode) { if (!event.shiftKey && timelineCameraController.handleKey(event)) event.preventDefault(); return }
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

function selectAutopilotTarget(index: number) { selectedScreenIndex = index; hoveredStarIndex = -1; void tick().then(scheduleSelectedGuideLineSync) }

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
function deployLockedBeacon() { if (lockOnIndex >= 0) { deploy4xRelayOutpost(multiverse, lockOnIndex, spacetimeGraph, visitedSlugSet); hudTick += 1; recordPlayerActivity() } }

function markTimelineRecordVisited(index: number) {
  const slug = sortedEvents[index]?.slug
  if (slug && !visitedSlugSet.has(slug)) { grantQuantumSauce(multiverse, 4); hudTick += 1 }
  if (slug) timelineFlight.markVisited(slug)
  creditStageNodeDecoded(stageRuntime, index, spacetimeGraph, currentRealmId); syncUnlockedRealmsFromRuntime()
}

function clearSelectedStar() { selectedScreenIndex = -1; selectedRedactedIndex = -1; hoveredStarIndex = -1; selectedCardAnchor = null }

function jumpRetrocausalRift() {
  const targetIndex = activeRetrocausalNode?.retrocausalTargetIndex
  if (targetIndex === null || targetIndex === undefined) return
  pauseAutopilot({ preserveBoost: true })
  const dest = triggerRetrocausalJump(ship, spacetimeGraph, targetIndex)
  if (dest && !dest.isRedacted) { virtualWheel = clamp(dest.index, 0, maxWheel); updateScrollDrivenWheel(); selectedScreenIndex = dest.index; selectedRedactedIndex = -1 }
}

function handleShipState(event: CustomEvent<{ nearestNodeIndex: number; activeBranchId: string; lockedRetrocausalNodeIndex: number | null; speed: number; yaw: number; perspective?: string }>) {
  const prevRealm = currentRealmId
  if (event.detail.perspective) activePerspective = event.detail.perspective as TimelineGameplayPerspective
  hudTick += 1
  lockedRetrocausalNodeIndex = event.detail.lockedRetrocausalNodeIndex
  currentRealmId = ship.currentRealmId
  syncUnlockedRealmsFromRuntime()
  if (!autopilotEnabled && viewMode === 'travel') {
    const idx = clamp(event.detail.nearestNodeIndex, 0, maxWheel)
    if (prevRealm !== currentRealmId) { selectedScreenIndex = -1; selectedRedactedIndex = -1 }
    else if (selectedScreenIndex >= 0 && !isShipNearTimelineNode(ship, spacetimeGraph, selectedScreenIndex)) selectedScreenIndex = -1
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
    engageTimelineStop(index); return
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
      if (prefers && !isBannerPresentation && sessionState === 'title' && intro.phase !== 'await-takeover') {
        intro = { ...completeIntroState(intro), phase: 'await-takeover' }; genesisSettled = true
      }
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

  let lastIntroTick = performance.now()
  const introStageTimer = window.setInterval(() => {
    const now = performance.now(), dt = Math.min(0.25, (now - lastIntroTick) / 1000)
    lastIntroTick = now
    if (isBannerPresentation || !runtimeActive || document.visibilityState !== 'visible' || menuOpen || sessionState !== 'title') return
    intro = stepTimelineIntroSequence({
      intro, dt, ship, graph: spacetimeGraph, autopilotEnabled, autopilotPhase,
      onStartBigBangVideo: () => timelineBackgroundMedia?.replayFromStart(),
      onCrescendoFallback: () => {},
      onStartFirstStopAutopilot: () => {},
      onArriveFirstStop: () => { pauseAutopilot(); selectedScreenIndex = 0; attractCountdown = 24 },
    })
    if (intro.phase === 'big-bang' && intro.elapsed >= 4.9) triggerBigBangWhiteFlashReveal()
  }, 50)

  const gameClockTimer = window.setInterval(() => {
    if (isBannerPresentation || !runtimeActive || document.visibilityState !== 'visible') return
    if (sessionState === 'title' && intro.phase === 'await-takeover' && !menuOpen && !prefersReducedMotion) {
      attractCountdown = Math.max(0, attractCountdown - 1)
      if (attractCountdown === 0) enterAttractDemoMode()
    } else if (sessionState === 'playing' && !menuOpen && storyWindowIndex < 0) {
      const elapsed = Math.floor((performance.now() - lastPlayerInputAt) / 1000)
      idleSeconds = elapsed
      if (elapsed >= 10 && (elapsed - 10) % 6 === 0) idleHintStep += 1
    }
  }, 1000)

  return () => {
    window.clearInterval(introStageTimer); window.clearInterval(gameClockTimer); shipHelm.clear(shipControl)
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
  data-timeline-session={sessionState}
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
    {input} {screens} graph={spacetimeGraph} {ship} {shipControl} {stageRuntime} {multiverse} visitedSlugs={$timelineFlight.visitedSlugs}
    {simulationPaused} {genesisSettled} introPhase={intro.phase} introWarpProgress={intro.warpProgress}
    selectedScreenIndex={displayedScreenIndex} hoveredScreenIndex={hoveredStarIndex} {viewMode}
    ambientOrbitEnabled={!prefersReducedMotion && runtimeActive}
    {autopilotEnabled} autopilotTargetIndex={$timelineFlight.autopilotTargetIndex}
    {visitedScreenIndexes} {travelEffectStrength} {autopilotPhase}
    showCockpitChrome={!isBannerPresentation && sessionState === 'playing' && activePerspective === 'space-corridor'}
    on:starpositions={handleStarPositions} on:shipstate={handleShipState}
    on:beacondecode={(e) => { markStoryLevelCleared(multiverse, sortedEvents[e.detail.nodeIndex]?.slug); markTimelineRecordVisited(e.detail.nodeIndex); triggerAscendOrbit(); openTimelineRecord(e.detail.nodeIndex) }}
  />
  {#if !isBannerPresentation}
    <TimelineThreeOverlay perspective={activePerspective} mission={multiverse.mission} active={sessionState === 'playing' && !isMapMode} reducedMotion={prefersReducedMotion} />
  {/if}

  <TimelineBackgroundMedia
    bind:this={timelineBackgroundMedia}
    videoSrc={activeEraMedia.videoSrc} posterSrc={activeEraMedia.posterSrc}
    endPosterSrc={activeEraMedia.endPosterSrc ?? ''} endLoopVideoSrc={activeEraMedia.endLoopVideoSrc ?? ''}
    playOnceHoldEnd={Boolean(activeEraMedia.playOnceHoldEnd)}
    pauseVideo={!isBannerPresentation && (intro.phase === 'warp-tunnel' || (intro.phase !== 'big-bang' && Boolean(activeEraMedia.playOnceHoldEnd)))}
    playbackRate={activeEraMedia.playbackRate} eraKey={activeEraMedia.eraKey}
    tintColor={activeEraMedia.tintColor} loopStartSeconds={activeEraMedia.loopStartSeconds ?? 0}
    on:settled={(e) => { genesisSettled = e.detail.settled }} on:crescendo={triggerBigBangWhiteFlashReveal}
  />

  {#if !isBannerPresentation && effectiveBezelMode !== 'hidden'}
    <div
      class="nes-cockpit-bezel" class:nes-cockpit-bezel--map-edges={effectiveBezelMode === 'map'}
      data-timeline-cockpit-bezel data-timeline-bezel-mode={effectiveBezelMode} aria-hidden="true"
    ></div>
  {/if}

  {#if !isBannerPresentation && (intro.phase === 'flash-reveal' || intro.whiteFlashOpacity > 0)}
    <div class="nes-bigbang-flash" style={`opacity: ${intro.whiteFlashOpacity}`} aria-hidden="true"></div>
  {/if}

  <div
    class={`pointer-events-auto absolute inset-0 z-[3] cursor-grab ${isBannerPresentation ? 'touch-pan-y' : 'touch-none'}`}
    class:cursor-grabbing={isPanningScene} aria-hidden="true"
  ></div>

  <TimelineConstellationOverlay lines={isMapMode ? constellationLines : []} guideLine={selectedScreen && selectedStarPosition?.visible ? selectedGuideLine : null} isOverview={isMapMode} />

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
      hasLockedWorld={isNearLockedWorld}
      {lockedPlayableSpec} lockedWorldCleared={lockedLevelCleared} {lockedCanDeployBeacon} {lockedHasBeacon} {unlockedCoursesCount}
      beaconCount={hudState.beacons} perspective={activePerspective} quantumSauce={hudState.sauce} statusToast={hudState.toast}
      retrocausalNode={activeRetrocausalNode} {selectedRedactedNode} {isBoosting} actionActive={isActionActive}
      on:steer={(e) => { recordPlayerActivity(); shipCockpit.steer(e.detail.x, e.detail.y) }}
      on:action={(e) => { if (e.detail.active && activePerspective !== 'space-corridor') triggerMissionPulseWave(multiverse); shipCockpit.setAction(e.detail.active) }} on:actionpulse={() => { if (activePerspective !== 'space-corridor') triggerMissionPulseWave(multiverse); shipCockpit.pulseAction() }}
      on:selectstage={(e) => { triggerAscendOrbit(); shipCockpit.selectStage(e.detail.realmId) }}
      on:enterlevel={() => enterCuratedStoryLevel(lockOnIndex)} on:deploybeacon={deployLockedBeacon} on:ascend={triggerAscendOrbit}
      on:boost={(e) => { recordPlayerActivity(); timelineFlight.setBoostKeyHeld(e.detail.active) }}
      on:openstory={() => engageTimelineStop(lockOnIndex)} on:jump={jumpRetrocausalRift}
      on:dismissredacted={() => { selectedRedactedIndex = -1 }}
    />
  {/if}

  {#if isBannerPresentation || (sessionState === 'playing' && activePerspective === 'space-corridor' && (!isLandscapeTouchMobile || isMapMode))}
    <TimelinePortalNavigation
      {activeEraSegment} {activeTimelineEvent} {currentRealmId} {viewMode} {isMapMode} {isBannerPresentation} {autopilotEnabled} {autopilotPhase}
      {isBoosting} {idleHint} actionActive={isActionActive} {timelineDockStyle} {cameraPanStep}
      canReadLocked={!isBannerPresentation && activePerspective === 'space-corridor' && isNearLockedWorld}
      boostDisabled={prefersReducedMotion || (autopilotEnabled && !isAutopilotTraveling)}
      on:pan={(event) => { recordPlayerActivity(); timelineCameraController.pan(event.detail.x, event.detail.y) }}
      on:thrust={(event) => { recordPlayerActivity(); shipCockpit.steer(event.detail.x, event.detail.y) }}
      on:nudge={(event) => { recordPlayerActivity(); if (!applyMultiverseDirectionalNudge(multiverse, event.detail.x, event.detail.y, isBoosting)) shipCockpit.nudge(event.detail.x, event.detail.y) }}
      on:action={(event) => { if (event.detail.active && activePerspective !== 'space-corridor') triggerMissionPulseWave(multiverse); shipCockpit.setAction(event.detail.active) }} on:actionpulse={() => { if (activePerspective !== 'space-corridor') triggerMissionPulseWave(multiverse); shipCockpit.pulseAction() }}
      on:zoom={(event) => { recordPlayerActivity(); timelineCameraController.zoom(event.detail.multiplier) }}
      on:orbit={(event) => { recordPlayerActivity(); timelineCameraController.orbit(event.detail.x, event.detail.y) }}
      on:reset={() => { recordPlayerActivity(); isMapMode ? timelineCameraController.reset() : shipCockpit.recenter() }}
      on:viewmode={(event) => { recordPlayerActivity(); setViewMode(event.detail) }}
      on:autopilottoggle={toggleAutopilot} on:boosttoggle={toggleBoost} on:openstory={() => engageTimelineStop(lockOnIndex)}
    />
  {/if}

  {#if !isBannerPresentation && sessionState === 'playing' && activePerspective === 'space-corridor'}
    <TimelineFlightHud
      lockEvent={lockOnEvent} lockScreen={lockOnScreen} lockPosition={lockOnPosition} lockIsVisited={lockOnIsVisited} lockIsLevelCleared={lockedLevelCleared}
      {isBoosting} visitedCount={visitedScreenIndexes.length} totalCount={sortedEvents.length}
      eraName={activeEraSegment?.displayName ?? ''} eraTransitionName={$timelineFlight.eraTransitionName}
      eraTransitionSequence={$timelineFlight.eraTransitionSequence} eraTransitionVisible={$timelineFlight.eraTransitionVisible}
    />
  {/if}

  <TimelineSelectedRecord
    {selectedScreen} {selectedScreenView} {selectedCardStyle} {selectedStatusStyle} openInModal={!isBannerPresentation}
    on:open={() => (isBannerPresentation ? markTimelineRecordVisited(displayedScreenIndex) : isMapMode ? openTimelineRecord(displayedScreenIndex) : engageTimelineStop(displayedScreenIndex))}
  />

  {#if !isBannerPresentation}
    <TimelineGameMenu
      {sessionState} {menuOpen} {isMapMode} {currentRealmId} {unlockedRealms} visitedSlugs={$timelineFlight.visitedSlugs}
      {orderedSlugs} totalRecords={sortedEvents.length} introPhase={intro.phase}
      on:startgame={() => startNewExpeditionFromOrigin(false)} on:startdemo={enterAttractDemoMode}
      on:togglemenu={(e) => { menuOpen = e.detail.open }} on:togglemap={() => setViewMode(isMapMode ? 'travel' : 'map')}
      on:applypasscode={(e) => applyPasscodeState(e.detail)} on:restart={() => startNewExpeditionFromOrigin(true)}
    />
    <TimelineStoryWindow
      activeEvent={storyEvent} activeScreen={storyScreen}
      on:decoded={() => markTimelineRecordVisited(storyWindowIndex)}
      on:close={() => { storyWindowIndex = -1; recordPlayerActivity() }}
    />
  {/if}
</div>
