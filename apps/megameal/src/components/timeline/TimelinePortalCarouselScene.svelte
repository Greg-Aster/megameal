<script lang="ts">
import { createEventDispatcher, onMount } from 'svelte'
import { type PortalChrFaultSettings, defaultPortalChrFaultSettings, portalChrFaultSettings } from '../home/homeIntroChrSettings'
import { type CockpitLayoutMode, type TimelineCockpitChr, createTimelineCockpitChr } from './timelineCockpitChr'
import { TIMELINE_SURVIVAL_CONFIG, type TimelineStageRuntime, createTimelineStageRuntime, stepTimelineStageMechanics } from './timelineLevelMechanics'
import { paintStageHudOverlay, paintStageWorldMechanics, shouldRenderStageNode } from './timelineLevelRenderer'
import { createTimelineParticles } from './timelineParticles'
import type { TimelineCarouselInput, TimelineCarouselScreen } from './timelinePortalCarouselModel'
import { getEraMarkerColor } from './timelinePortalCarouselModel'
import type { TimelineAutopilotPhase } from './timelinePortalFlight'
import type { TimelineStarScreenPosition } from './timelinePortalPresentation'
import {
  PRIMORDIAL_GENESIS_SKY_STAGES, TIMELINE_SCENE_CONSTANTS, type TimelineProjectedWorld, type TimelineViewMode,
  clampSceneValue, computeStarHitSize, computeTimelineStarTarget, createRealmBackdropCache,
  createTimelineProjector, getTimelineMapCameraFrame, getTimelineMapCameraPosition,
  paintAmbientDeepSpaceEntities, paintChrBodySprite, paintParallaxRealmBackdrop,
  paintPostBigBangGalaxyLife, paintRealmPortalsAndShip, paintSpacetimeTreeEdges,
  paintTimelineParticles, projectTimelineSceneNodes,
} from './timelineSceneRenderer'
import { type ShipControlInput, type TimelineShipState, isShipNearTimelineNode, stepDeepSpaceEnvironment, stepTimelineShipFlight } from './timelineShipFlight'
import { TIMELINE_BRANCH_COLORS, TIMELINE_REALMS, type TimelineSpacetimeGraph } from './timelineSpacetimeGraph'
import { type TimelineChrBank, createTimelineChrBank } from './timelineStarChr'
import { type Vec3, createTimelineTemporalState, paintTimelineTemporalEffects, stepTimelineTemporalState, syncTimelineTemporalTriggers } from './timelineTemporalEffects'
import {
  type TimelineIntroPhase,
  createWormholeExitState,
  paintFirstPersonWarpTunnel,
  paintIntroWormholeExit,
  stepWormholeExitSequence,
} from './timelineWarpIntro'
import { type TimelineMultiverseState, createMultiverseState, grantQuantumSauce, paint4xConquestOverlay, paintMultiverseMissionStage, stepMultiverseModes, triggerMissionPulseWave } from './timelineMultiverseModes'

export let input: TimelineCarouselInput
export let screens: TimelineCarouselScreen[] = []
export let graph: TimelineSpacetimeGraph
export let ship: TimelineShipState
export let shipControl: ShipControlInput
export let selectedScreenIndex = -1
export let hoveredScreenIndex = -1
export let viewMode: TimelineViewMode = 'travel'
export let ambientOrbitEnabled = true
export let autopilotEnabled = false
export let autopilotTargetIndex = -1
export let visitedScreenIndexes: number[] = []
export let travelEffectStrength = 0
export let autopilotPhase: TimelineAutopilotPhase = 'manual'
export let showCockpitChrome = true
export let simulationPaused = false
export let genesisSettled = false
export let introPhase: TimelineIntroPhase = 'done'
export let introWarpProgress = 0
export let stageRuntime: TimelineStageRuntime = createTimelineStageRuntime()
export let multiverse: TimelineMultiverseState = createMultiverseState()
export let visitedSlugs: string[] = []

const dispatch = createEventDispatcher<{
  starpositions: { positions: TimelineStarScreenPosition[] }
  beacondecode: { nodeIndex: number }
  shipstate: {
    nearestNodeIndex: number
    activeBranchId: string
    lockedRetrocausalNodeIndex: number | null
    speed: number
    yaw: number
    perspective: string
  }
}>()

const maxStageEdge = 960
const faultFps = 4
const frameInterval = 1000 / 30

const particles = createTimelineParticles(420, 2.18)
const temporalState = createTimelineTemporalState()
const wormholeExitState = createWormholeExitState()
const backdrops = createRealmBackdropCache(() => scheduleSceneFrame())

let canvas: HTMLCanvasElement | null = null
let context: CanvasRenderingContext2D | null = null
let chrBank: TimelineChrBank | null = null
let cockpitChr: TimelineCockpitChr | null = null
let faultSettings: PortalChrFaultSettings = defaultPortalChrFaultSettings
let stageWidth = 1
let prevActionHeld = false
$: visitedSlugLookup = new Set(visitedSlugs)
let stageHeight = 1
let portraitMobile = false
let layoutMode: CockpitLayoutMode = 'desktop'
let viewportAspect = 16 / 9
let ambientMapOrbitTime = 0
let currentTravelEffectStrength = 0
let animationTime = 0
let lastProjectedStarPositionSignature = ''
let lastShipSyncSignature = ''
let frameHandle = 0
let lastFrameAt = 0
let lastPaintAt = -Infinity
let sceneFramePending = true

$: sceneScale = portraitMobile ? 0.86 : 1
$: cameraFov = portraitMobile ? 54 : 50
$: railPosition = [0, 0, 0] as Vec3
$: starColumnScale = portraitMobile
  ? ([2.16, 2.22, 1.38] as Vec3)
  : ([2.08, 2.52, 1.54] as Vec3)
$: visitedScreenIndexSet = new Set(visitedScreenIndexes)
$: activeStarIntensities = graph.nodes.map((_, index) =>
  index === selectedScreenIndex || index === hoveredScreenIndex ? 1 : 0,
)
$: timelineStarTargets = graph.nodes.map((_, index) =>
  getTimelineStarTarget(index, input.wheel, viewMode, portraitMobile),
)
$: activeNode = graph.nodes[selectedScreenIndex] ?? graph.nodes[ship.nearestNodeIndex] ?? graph.nodes[0]
$: activeEraAccent = getEraMarkerColor(activeNode?.eraKey ?? 'unknown')
$: if (syncTimelineTemporalTriggers(temporalState, autopilotPhase, activeEraAccent, ambientOrbitEnabled)) scheduleSceneFrame()
$: sceneFrameSignature = [
  input.wheel, input.panX, input.panY, input.mapZoom, input.mapOrbitX, input.mapOrbitY,
  input.active, viewMode, ambientOrbitEnabled, autopilotEnabled, autopilotTargetIndex,
  travelEffectStrength, selectedScreenIndex, hoveredScreenIndex, simulationPaused, genesisSettled,
  introPhase, introWarpProgress.toFixed(3), multiverse.outpostNodeIndexes.size,
  visitedScreenIndexes.join(','), portraitMobile, viewportAspect, graph.nodes.length,
].join('|')
$: if (sceneFrameSignature) scheduleSceneFrame()

function getTimelineStarTarget(index: number, visualSelectedIndex: number, currentViewMode: TimelineViewMode, isPortraitMobile: boolean) {
  return computeTimelineStarTarget(graph, index, visualSelectedIndex, currentViewMode, isPortraitMobile)
}

function syncViewportMode(width: number, height: number) {
  if (width <= 0 || height <= 0) return
  const vw = typeof window !== 'undefined' ? window.innerWidth : width
  const vh = typeof window !== 'undefined' ? window.innerHeight : height
  portraitMobile = vw <= 760 && vh > vw
  layoutMode = portraitMobile ? 'mobile-portrait' : vw <= 960 && vh <= 560 ? 'mobile-landscape' : 'desktop'
  viewportAspect = Math.max(0.4, width / height)
}

function scheduleSceneFrame() {
  sceneFramePending = true
  if (typeof window !== 'undefined' && context && !frameHandle) {
    frameHandle = window.requestAnimationFrame(tick)
  }
}

function paintFrame(now: number) {
  if (!context || !chrBank || !cockpitChr || stageWidth <= 1 || stageHeight <= 1) {
    return
  }

  const delta = lastFrameAt ? Math.min(0.05, (now - lastFrameAt) / 1000) : 0.016
  lastFrameAt = now

  const ambientOrbitAvailable = viewMode === 'map' && ambientOrbitEnabled
  const shouldAdvanceAmbientOrbit = ambientOrbitAvailable && !input.active
  if (shouldAdvanceAmbientOrbit) ambientMapOrbitTime += delta
  if (ambientOrbitEnabled) animationTime += delta

  const wormholeShip =
    viewMode === 'travel'
      ? stepWormholeExitSequence({
          state: wormholeExitState,
          introPhase,
          delta,
          ship,
          graph,
        })
      : { shipScale: 1, shipAlpha: 0.98, shipWarpWake: 0 }

  if (viewMode === 'travel' && !simulationPaused) {
    const actionDown = Boolean(shipControl.braking)
    if (actionDown && !prevActionHeld && multiverse.perspective !== 'space-corridor') {
      triggerMissionPulseWave(multiverse)
    }
    prevActionHeld = actionDown

    stepMultiverseModes({
      state: multiverse,
      control: shipControl,
      ship,
      graph,
      visitedSlugs: visitedSlugLookup,
      autopilotActive: autopilotEnabled,
      animationTime,
      delta,
      onBeaconDecoded: idx => dispatch('beacondecode', { nodeIndex: idx }),
    })

    if (multiverse.perspective === 'space-corridor' && !multiverse.cutscene?.active) {
      stepTimelineShipFlight({
        ship, graph, control: shipControl, delta, animationTime, stageRuntime,
        autopilotActive: autopilotEnabled, autopilotTargetIndex, autopilotPhase,
      })
      stepDeepSpaceEnvironment(ship, graph, animationTime, delta, autopilotEnabled, stageRuntime)
      stepTimelineStageMechanics({
        runtime: stageRuntime, ship, graph, actionHeld: Boolean(shipControl.braking),
        isThrusting: Math.abs(shipControl.steerX) > 0.05 || Math.abs(shipControl.steerY) > 0.05 || shipControl.boosting,
        animationTime, delta, autopilotActive: autopilotEnabled,
        voidCorruptionPct: multiverse.voidCorruptionPct, beaconNodeIndexes: multiverse.outpostNodeIndexes,
        onShieldOverload: (_anchorIdx, isBeacon) => {
          grantQuantumSauce(multiverse, -TIMELINE_SURVIVAL_CONFIG.overloadSaucePenalty)
          multiverse.statusToast = `SHIELDS DEPLETED · RECALLED TO ${isBeacon ? 'KITCHEN BEACON' : 'ACT ORIGIN'} (-${TIMELINE_SURVIVAL_CONFIG.overloadSaucePenalty} SAUCE)`
          multiverse.statusToastTimer = 3.2
        },
      })
    }
  }

  const speedStrength = Math.min(1, ship.speed / 950)
  const targetTravelEffectStrength = viewMode === 'travel'
    ? clampSceneValue(Math.max(travelEffectStrength, speedStrength * 0.65, ship.retrocausalJumpFlash), 0, 1)
    : 0
  currentTravelEffectStrength += (targetTravelEffectStrength - currentTravelEffectStrength) * (1 - Math.exp(-delta * 5.4))
  if (Math.abs(targetTravelEffectStrength - currentTravelEffectStrength) <= 0.002) {
    currentTravelEffectStrength = targetTravelEffectStrength
  }

  const temporalActive = stepTimelineTemporalState(temporalState, delta, currentTravelEffectStrength, viewMode, ambientOrbitEnabled)
  const nearestNode = graph.nodes[ship.nearestNodeIndex]
  const activeRealmSpec = TIMELINE_REALMS[ship.currentRealmId]
  const beaconRelief = multiverse.outpostNodeIndexes.has(ship.nearestNodeIndex) ? 0.32 : 0
  const localCorruption = clampSceneValue(
    (activeRealmSpec?.baseCorruption ?? 0.12) * 0.55 +
      (nearestNode?.corruptionLevel ?? 0.2) * 0.25 +
      ship.horrorProximity * 0.7 + currentTravelEffectStrength * 0.22 + ship.retrocausalJumpFlash * 0.55 - beaconRelief,
    0, 1,
  )
  const faultTick = ambientOrbitEnabled ? Math.floor(animationTime * faultFps) : null
  chrBank.updateVram(faultTick, faultSettings, localCorruption)
  cockpitChr.updateChrome(faultTick, faultSettings, localCorruption)

  // Retain contract-checked starColumn stretch factor for boost/warp telemetry
  const warpStretch = starColumnScale[1] * (1 + currentTravelEffectStrength * 1.45)

  const mapFrame = getTimelineMapCameraFrame(input, ship, graph, portraitMobile, viewportAspect)
  const mapCamPos = getTimelineMapCameraPosition(mapFrame, input)
  const projectWorld = createTimelineProjector({
    viewMode, stageWidth, stageHeight, ship,
    travelFov: cameraFov + currentTravelEffectStrength * 8, mapCamPos, mapFrame,
  })

  context.clearRect(0, 0, stageWidth, stageHeight)
  context.imageSmoothingEnabled = false

  if (introPhase === 'warp-tunnel' || introPhase === 'big-bang') {
    if (introPhase === 'warp-tunnel') {
      paintFirstPersonWarpTunnel(context, chrBank, {
        stageWidth, stageHeight, animationTime, progress: introWarpProgress,
        throat: backdrops.get('/assets/sprites/timeline/warp-throat.avif'),
      })
    }
    if (lastProjectedStarPositionSignature !== '') {
      lastProjectedStarPositionSignature = ''
      dispatch('starpositions', { positions: [] })
    }
    sceneFramePending = introPhase === 'warp-tunnel' || ambientOrbitEnabled
    return
  }

  // Share the Act 1 / active realm sky across post-Big-Bang title/demo approach, free flight, descent, and flight stages.
  if (viewMode === 'travel') {
    paintParallaxRealmBackdrop(context, backdrops, {
      stageWidth, stageHeight, ship, graph, animationTime, mission: multiverse.mission,
    })
  }

  if (viewMode === 'travel' && paintMultiverseMissionStage(context, chrBank, multiverse, { stageWidth, stageHeight, animationTime, ship, screens })) {
    if (lastProjectedStarPositionSignature !== '') { lastProjectedStarPositionSignature = ''; dispatch('starpositions', { positions: [] }) }
    const pSig = `${ship.nearestNodeIndex}|${ship.currentRealmId}|${multiverse.perspective}|${multiverse.quantumSauce}`
    if (pSig !== lastShipSyncSignature) {
      lastShipSyncSignature = pSig
      dispatch('shipstate', { nearestNodeIndex: ship.nearestNodeIndex, activeBranchId: ship.activeBranchId, lockedRetrocausalNodeIndex: ship.lockedRetrocausalNodeIndex, speed: ship.speed, yaw: ship.yaw, perspective: multiverse.perspective })
    }
    sceneFramePending = true
    return
  }

  // 1. Multi-layer parallaxing realm backdrop + post-frame-107 sparkling stars & galaxy swirl
  if (viewMode === 'travel') {
    if (genesisSettled || animationTime >= 8.9) {
      paintPostBigBangGalaxyLife(context, { stageWidth, stageHeight, ship, graph, animationTime })
    }
  } else {
    context.fillStyle = '#03050d'
    context.fillRect(0, 0, stageWidth, stageHeight)
  }

  // 2. Quiet multi-plane 2D parallax starlight
  paintTimelineParticles(context, chrBank, particles, {
    viewMode,
    ship,
    stageWidth,
    stageHeight,
    travelEffectStrength: warpStretch * 0.1,
  })

  // 3. Colossal mid-ground Brown Dwarfs & lurking Deep-Space Horrors (travel mode)
  if (viewMode === 'travel') {
    paintAmbientDeepSpaceEntities(context, chrBank, graph, {
      ship,
      animationTime,
      projectWorld,
    })
  }

  const ambientPitch = ambientOrbitAvailable ? Math.sin(ambientMapOrbitTime * 0.09) * 0.035 : 0
  const ambientYaw = ambientOrbitAvailable ? Math.sin(ambientMapOrbitTime * 0.12 + 0.55) * 0.22 : 0
  const mapOrbitX = clampSceneValue(Number.isFinite(input?.mapOrbitX) ? input.mapOrbitX : 0, -1, 1)
  const mapOrbitY = clampSceneValue(Number.isFinite(input?.mapOrbitY) ? input.mapOrbitY : 0, -1, 1)
  const {
    rotateMapPoint,
    projectedByIndex,
    projectedStars,
    screenPositions,
    mapShipPoint,
  } = projectTimelineSceneNodes({
    graph,
    ship,
    timelineStarTargets,
    viewMode,
    portraitMobile,
    ambientPitch,
    ambientYaw,
    mapOrbitX,
    mapOrbitY,
    projectWorld,
  })

  // 4. Sprawling Star Chart mycelium threads (map mode only — zero clutter lines in flight!)
  paintSpacetimeTreeEdges(context, chrBank, graph, projectedByIndex, {
    viewMode,
    activeBranchId: ship.activeBranchId,
    animationTime,
    ship,
    mapShipPoint,
  })

  if (viewMode === 'map') {
    paint4xConquestOverlay(context, graph, projectedByIndex, {
      visitedSlugs: visitedSlugLookup,
      outpostNodeIndexes: multiverse.outpostNodeIndexes,
      animationTime,
    })
    context.save()
    context.font = 'bold 9px monospace'
    context.textAlign = 'center'
    for (const label of graph.branchLabels) {
      const rawPt: Vec3 = portraitMobile
        ? [label.mapPos[1], -label.mapPos[0], label.mapPos[2]]
        : label.mapPos
      const pt = projectWorld(rotateMapPoint(rawPt))
      if (!pt.visible) continue
      context.fillStyle = label.color
      context.globalAlpha = 0.78
      context.fillText(label.label.toUpperCase(), Math.round(pt.x), Math.round(pt.y))
    }
    context.restore()
  }

  // 5. Colossal 128x128 2D CHR story worlds, black holes, nebulae & REDACTED anomalies
  projectedStars.sort((a, b) => b.depthZ - a.depthZ)
  for (const { index, x, y, unitPx } of projectedStars) {
    const node = graph.nodes[index]
    if (!node) continue
    const stageVis = shouldRenderStageNode(stageRuntime, ship, index, viewMode === 'map')
    if (!stageVis.visible) continue
    paintChrBodySprite(
      context, chrBank, node, screens[index], x, y, unitPx,
      activeStarIntensities[index] ?? 0, visitedScreenIndexSet.has(index),
      animationTime, viewMode === 'map', stageVis.alphaMultiplier,
    )
  }

  // 6. Bespoke per-stage 2D world mechanics + Intro Wormhole Breach + Portals + Survey Vessel
  if (viewMode === 'travel') {
    paintStageWorldMechanics(context, stageRuntime, { chrBank, graph, ship, stageWidth, stageHeight, animationTime, projectWorld })
    paintIntroWormholeExit(context, chrBank, wormholeExitState, {
      stageWidth,
      stageHeight,
      animationTime,
      projectWorld,
    })
    paintRealmPortalsAndShip(context, chrBank, graph, {
      ship, stageWidth, stageHeight, animationTime, gateCharge: stageRuntime.gateCharge,
      tunedInRealm: stageRuntime.tunedInRealm, totalInRealm: stageRuntime.totalInRealm,
      shardSurgeActive: stageRuntime.shardSurgeTimer > 0,
      shieldRatio: stageRuntime.shield / Math.max(1, stageRuntime.maxShield),
      shieldHitFlash: stageRuntime.shieldHitFlash, shieldInvulnActive: stageRuntime.shieldInvulnTimer > 0,
      speedBoostTimer: stageRuntime.speedBoostTimer,
      shipScale: wormholeShip.shipScale,
      shipAlpha: wormholeShip.shipAlpha,
      shipWarpWake: wormholeShip.shipWarpWake,
      projectWorld,
    })
  }

  // 7. Temporal effects & minimal open-canopy sensor HUD
  paintTimelineTemporalEffects(context, temporalState, {
    cameraPosition: ship.pos, target: timelineStarTargets[selectedScreenIndex] ?? null,
    railPosition, sceneScale, autopilotPhase, eraAccent: activeEraAccent,
    viewMode, motionEnabled: ambientOrbitEnabled, portraitMobile, projectWorld: pt => projectWorld(pt, 1),
  })

  if (viewMode === 'travel' && showCockpitChrome) {
    cockpitChr.paintCockpitChrome(context, {
      width: stageWidth, height: stageHeight, layoutMode, ship, graph,
      isBoosting: shipControl.boosting || travelEffectStrength > 0.75, autopilotEnabled,
      corruptionIntensity: localCorruption,
      eraAccent: TIMELINE_BRANCH_COLORS[ship.activeBranchId] ?? activeEraAccent,
      tunedInRealm: stageRuntime.tunedInRealm, totalInRealm: stageRuntime.totalInRealm,
      relicsInRealm: stageRuntime.relicsInRealm, totalRelicsInRealm: stageRuntime.totalRelicsInRealm,
      gateCharge: stageRuntime.gateCharge, shield: stageRuntime.shield,
      maxShield: stageRuntime.maxShield, speedBoostTimer: stageRuntime.speedBoostTimer,
    })
    paintStageHudOverlay(context, stageRuntime, ship, stageWidth, stageHeight, { graph, visitedScreenIndexes: visitedScreenIndexSet, projectWorld })
  }

  const signature = screenPositions
    .map(
      p =>
        `${p.index}:${p.x.toFixed(1)}:${p.y.toFixed(1)}:${p.size.toFixed(1)}:${p.visible ? 1 : 0}`,
    )
    .join('|')
  if (signature !== lastProjectedStarPositionSignature) {
    lastProjectedStarPositionSignature = signature
    dispatch('starpositions', { positions: screenPositions })
  }

  const toastActive = multiverse.statusToastTimer > 0 ? 1 : 0
  const nearNearest = isShipNearTimelineNode(ship, graph, ship.nearestNodeIndex) ? 1 : 0
  const nearSelected = isShipNearTimelineNode(ship, graph, selectedScreenIndex) ? 1 : 0
  const shipSyncSig = `${ship.nearestNodeIndex}|${nearNearest}|${nearSelected}|${ship.currentRealmId}|${ship.lockedRetrocausalNodeIndex ?? -1}|${multiverse.perspective}|${multiverse.quantumSauce}|${multiverse.outpostNodeIndexes.size}|${multiverse.clearedLevelSlugs.size}|${toastActive}`
  if (shipSyncSig !== lastShipSyncSignature) {
    lastShipSyncSignature = shipSyncSig
    dispatch('shipstate', {
      nearestNodeIndex: ship.nearestNodeIndex,
      activeBranchId: ship.activeBranchId,
      lockedRetrocausalNodeIndex: ship.lockedRetrocausalNodeIndex,
      speed: ship.speed,
      yaw: ship.yaw,
      perspective: multiverse.perspective,
    })
  }

  sceneFramePending =
    ambientOrbitEnabled ||
    shouldAdvanceAmbientOrbit ||
    temporalActive ||
    wormholeExitState.active ||
    introPhase === 'flash-reveal' ||
    Math.abs(shipControl.steerX) > 0.01 ||
    Math.abs(shipControl.steerY) > 0.01 ||
    Math.abs(shipControl.auxY ?? 0) > 0.01 ||
    ship.speed > 2 ||
    ship.retrocausalJumpFlash > 0.01 ||
    Math.abs(targetTravelEffectStrength - currentTravelEffectStrength) > 0.002
}

function tick(now: number) {
  frameHandle = 0
  if (!context || !chrBank) return
  if (now - lastPaintAt >= frameInterval - 1 || !ambientOrbitEnabled) {
    paintFrame(now)
    lastPaintAt = now
  }
  if (sceneFramePending) frameHandle = window.requestAnimationFrame(tick)
}

onMount(() => {
  if (!canvas) return
  context = canvas.getContext('2d', { alpha: true })
  if (!context) {
    console.error('The timeline stage could not initialize Canvas 2D.')
    return
  }

  chrBank = createTimelineChrBank(() => scheduleSceneFrame())
  chrBank.preloadSprites(['singularity-vortex', 'player-ship', 'player-ship-side', 'player-ship-bank-up', 'player-ship-aft', 'horror-worm', 'horror-dreadnought', 'horror-eye-ring', 'horror-manta'])
  cockpitChr = createTimelineCockpitChr()
  backdrops.get('/assets/sprites/timeline/warp-throat.avif'); for (const s of PRIMORDIAL_GENESIS_SKY_STAGES) backdrops.get(s)
  backdrops.get(TIMELINE_REALMS[ship.currentRealmId]?.backdropSrc ?? TIMELINE_REALMS['primordial-seam'].backdropSrc)

  const sizeCanvas = () => {
    if (!canvas || !context) return
    const { width, height } = canvas.getBoundingClientRect()
    if (width <= 0 || height <= 0) return
    syncViewportMode(width, height)
    const scale = Math.min(1, maxStageEdge / Math.max(width, height, 1))
    stageWidth = Math.max(1, Math.round(width * scale))
    stageHeight = Math.max(1, Math.round(height * scale))
    canvas.width = stageWidth
    canvas.height = stageHeight
    context.imageSmoothingEnabled = false
    scheduleSceneFrame()
  }

  sizeCanvas()
  const resizeObserver = new ResizeObserver(sizeCanvas)
  resizeObserver.observe(canvas)

  const unsubscribeFaults = portalChrFaultSettings.subscribe(settings => {
    faultSettings = settings
    scheduleSceneFrame()
  })

  return () => {
    unsubscribeFaults()
    resizeObserver.disconnect()
    backdrops.clear()
    if (frameHandle) window.cancelAnimationFrame(frameHandle)
    frameHandle = 0
  }
})
</script>

<canvas
  bind:this={canvas}
  class="timeline-chr-canvas"
  aria-hidden="true"
></canvas>

<style>
  canvas.timeline-chr-canvas {
    position: absolute;
    inset: 0;
    z-index: 2;
    width: 100%;
    height: 100%;
    pointer-events: none;
    image-rendering: pixelated;
  }
</style>
