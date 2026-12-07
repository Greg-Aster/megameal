<script lang="ts">
import { createEventDispatcher, onMount } from 'svelte'
import {
  type PortalChrFaultSettings,
  defaultPortalChrFaultSettings,
  portalChrFaultSettings,
} from '../home/homeIntroChrSettings'
import {
  type CockpitLayoutMode,
  type TimelineCockpitChr,
  createTimelineCockpitChr,
} from './timelineCockpitChr'
import { buildTimelineCourseLayout } from './timelineCourseObjects'
import { createTimelineParticles } from './timelineParticles'
import type {
  TimelineCarouselInput,
  TimelineCarouselScreen,
} from './timelinePortalCarouselModel'
import { getEraMarkerColor } from './timelinePortalCarouselModel'
import type { TimelineAutopilotPhase } from './timelinePortalFlight'
import type { TimelineStarScreenPosition } from './timelinePortalPresentation'
import {
  TIMELINE_SCENE_CONSTANTS,
  type TimelineProjectedWorld,
  type TimelineViewMode,
  clampSceneValue,
  computeStarHitSize,
  computeTimelineStarTarget,
  createTimelineProjector,
  getTimelineMapCameraFrame,
  getTimelineMapCameraPosition,
  paintChrBodySprite,
  paintSpacetimeTreeEdges,
  paintSuperFxCourseAndBodies,
  paintTimelineParticles,
} from './timelineSceneRenderer'
import {
  type ShipControlInput,
  type TimelineShipState,
  stepCourseInteractions,
  stepTimelineShipFlight,
} from './timelineShipFlight'
import {
  TIMELINE_BRANCH_COLORS,
  type TimelineSpacetimeGraph,
} from './timelineSpacetimeGraph'
import { type TimelineChrBank, createTimelineChrBank } from './timelineStarChr'
import {
  type Vec3,
  createTimelineTemporalState,
  paintTimelineTemporalEffects,
  stepTimelineTemporalState,
  syncTimelineTemporalTriggers,
} from './timelineTemporalEffects'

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

const dispatch = createEventDispatcher<{
  starpositions: { positions: TimelineStarScreenPosition[] }
  shipstate: {
    nearestNodeIndex: number
    activeBranchId: string
    lockedRetrocausalNodeIndex: number | null
    speed: number
    yaw: number
  }
}>()

// Higher internal resolution so doubled 64x64 CHR sprites render crisply
const maxStageEdge = 960
const faultFps = 4
const frameInterval = 1000 / 30

const particles = createTimelineParticles(520, 2.18)
const temporalState = createTimelineTemporalState()
$: courseLayout = buildTimelineCourseLayout(graph)

let canvas: HTMLCanvasElement | null = null
let context: CanvasRenderingContext2D | null = null
let chrBank: TimelineChrBank | null = null
let cockpitChr: TimelineCockpitChr | null = null
let faultSettings: PortalChrFaultSettings = defaultPortalChrFaultSettings
let stageWidth = 1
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
$: activeNode =
  graph.nodes[selectedScreenIndex] ??
  graph.nodes[ship.nearestNodeIndex] ??
  graph.nodes[0]
$: activeEraAccent = getEraMarkerColor(activeNode?.eraKey ?? 'unknown')
$: if (
  syncTimelineTemporalTriggers(
    temporalState,
    autopilotPhase,
    activeEraAccent,
    ambientOrbitEnabled,
  )
) {
  scheduleSceneFrame()
}
$: sceneFrameSignature = [
  input.wheel,
  input.panX,
  input.panY,
  input.mapZoom,
  input.mapOrbitX,
  input.mapOrbitY,
  input.active,
  viewMode,
  ambientOrbitEnabled,
  autopilotEnabled,
  autopilotTargetIndex,
  travelEffectStrength,
  selectedScreenIndex,
  hoveredScreenIndex,
  visitedScreenIndexes.join(','),
  portraitMobile,
  viewportAspect,
  graph.nodes.length,
].join('|')
$: if (sceneFrameSignature) scheduleSceneFrame()

function getTimelineStarTarget(
  index: number,
  visualSelectedIndex: number,
  currentViewMode: TimelineViewMode,
  isPortraitMobile: boolean,
) {
  return computeTimelineStarTarget(
    graph,
    index,
    visualSelectedIndex,
    currentViewMode,
    isPortraitMobile,
  )
}

function syncViewportMode(width: number, height: number) {
  if (width <= 0 || height <= 0) return
  const vw = typeof window !== 'undefined' ? window.innerWidth : width
  const vh = typeof window !== 'undefined' ? window.innerHeight : height
  portraitMobile = vw <= 760 && vh > vw
  if (portraitMobile) {
    layoutMode = 'mobile-portrait'
  } else if (vw <= 960 && vh <= 560) {
    layoutMode = 'mobile-landscape'
  } else {
    layoutMode = 'desktop'
  }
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

  if (viewMode === 'travel') {
    stepTimelineShipFlight({
      ship,
      graph,
      control: shipControl,
      delta,
      autopilotActive: autopilotEnabled,
      autopilotTargetIndex,
      autopilotPhase,
    })
    stepCourseInteractions(
      ship,
      courseLayout,
      animationTime,
      delta,
      autopilotEnabled,
    )
  }

  const speedStrength = Math.min(1, Math.abs(ship.speed) / 42)
  const targetTravelEffectStrength =
    viewMode === 'travel'
      ? clampSceneValue(
          Math.max(
            travelEffectStrength,
            speedStrength * 0.72,
            ship.ringBoostFlash * 0.85,
            ship.retrocausalJumpFlash,
          ),
          0,
          1,
        )
      : 0
  currentTravelEffectStrength +=
    (targetTravelEffectStrength - currentTravelEffectStrength) *
    (1 - Math.exp(-delta * 5.4))
  if (
    Math.abs(targetTravelEffectStrength - currentTravelEffectStrength) <= 0.002
  ) {
    currentTravelEffectStrength = targetTravelEffectStrength
  }

  const temporalActive = stepTimelineTemporalState(
    temporalState,
    delta,
    currentTravelEffectStrength,
    viewMode,
    ambientOrbitEnabled,
  )

  const nearestNode = graph.nodes[ship.nearestNodeIndex]
  const localCorruption = clampSceneValue(
    (nearestNode?.corruptionLevel ?? 0.2) * 0.6 +
      currentTravelEffectStrength * 0.4 +
      ship.shieldFlash * 0.75 +
      ship.retrocausalJumpFlash * 0.6,
    0,
    1,
  )
  const faultTick = ambientOrbitEnabled
    ? Math.floor(animationTime * faultFps)
    : null
  chrBank.updateVram(faultTick, faultSettings, localCorruption)
  cockpitChr.updateChrome(faultTick, faultSettings, localCorruption)

  const mapFrame = getTimelineMapCameraFrame(
    input,
    portraitMobile,
    viewportAspect,
  )
  const mapCamPos = getTimelineMapCameraPosition(mapFrame, input)
  const projectWorld = createTimelineProjector({
    viewMode,
    stageWidth,
    stageHeight,
    ship,
    travelFov: cameraFov + currentTravelEffectStrength * 8,
    mapCamPos,
    mapFrame,
  })

  context.clearRect(0, 0, stageWidth, stageHeight)
  context.imageSmoothingEnabled = false

  paintTimelineParticles(context, chrBank, particles, {
    viewMode,
    ship,
    columnScale: [
      starColumnScale[0] * (1 - currentTravelEffectStrength * 0.05),
      starColumnScale[1] * (1 + currentTravelEffectStrength * 1.45),
      starColumnScale[2] * (1 - currentTravelEffectStrength * 0.04),
    ],
    travelEffectStrength: currentTravelEffectStrength,
    projectWorld,
  })

  const ambientPitch = ambientOrbitAvailable
    ? Math.sin(ambientMapOrbitTime * 0.09) * 0.035
    : 0
  const ambientYaw = ambientOrbitAvailable
    ? Math.sin(ambientMapOrbitTime * 0.12 + 0.55) * 0.22
    : 0
  const mapOrbitX = clampSceneValue(
    Number.isFinite(input?.mapOrbitX) ? input.mapOrbitX : 0,
    -1,
    1,
  )
  const mapOrbitY = clampSceneValue(
    Number.isFinite(input?.mapOrbitY) ? input.mapOrbitY : 0,
    -1,
    1,
  )
  const railRotX =
    viewMode === 'map'
      ? -mapOrbitY * TIMELINE_SCENE_CONSTANTS.mapOrbitMaxPitch + ambientPitch
      : 0
  const railRotY =
    viewMode === 'map'
      ? mapOrbitX * TIMELINE_SCENE_CONSTANTS.mapOrbitMaxYaw + ambientYaw
      : 0
  const cosRailX = Math.cos(railRotX)
  const sinRailX = Math.sin(railRotX)
  const cosRailY = Math.cos(railRotY)
  const sinRailY = Math.sin(railRotY)

  const rotateMapPoint = (p: Vec3): Vec3 => {
    if (viewMode !== 'map') return p
    const y1 = p[1] * cosRailX - p[2] * sinRailX
    const z1 = p[1] * sinRailX + p[2] * cosRailX
    const x2 = p[0] * cosRailY + z1 * sinRailY
    const z2 = -p[0] * sinRailY + z1 * cosRailY
    return [x2, y1, z2]
  }

  const projectedByIndex = new Map<number, TimelineProjectedWorld>()
  const projectedStars: Array<{
    index: number
    x: number
    y: number
    depthZ: number
    unitPx: number
  }> = []
  const screenPositions: TimelineStarScreenPosition[] = []

  for (let index = 0; index < graph.nodes.length; index++) {
    const node = graph.nodes[index]
    const star = timelineStarTargets[index]
    if (!node || !star) continue
    const worldPt = rotateMapPoint([star.x, star.y, star.z])
    const projected = projectWorld(worldPt)
    projectedByIndex.set(index, projected)

    const inFrame =
      projected.visible &&
      Math.abs(projected.ndcX) <= 1.26 &&
      Math.abs(projected.ndcY) <= 1.26

    screenPositions.push({
      index,
      x: (projected.ndcX + 1) * 50,
      y: (1 - projected.ndcY) * 50,
      size: projected.visible
        ? computeStarHitSize(index, star.scale, node.isKeyEvent, portraitMobile)
        : 0,
      visible: inFrame,
      eraKey: node.eraKey,
      isKeyEvent: node.isKeyEvent,
    })

    if (inFrame) {
      projectedStars.push({
        index,
        x: projected.x,
        y: projected.y,
        depthZ: projected.depthZ,
        unitPx: star.scale * projected.pixelsPerUnit,
      })
    }
  }

  // Project live ship position onto the 2D Tree-Root Overview map
  const nearestTarget = timelineStarTargets[ship.nearestNodeIndex]
  const mapShipPoint =
    viewMode === 'map' && nearestTarget
      ? projectWorld(
          rotateMapPoint([nearestTarget.x, nearestTarget.y, nearestTarget.z]),
        )
      : null

  // Draw glowing 3D spacetime root lanes & 2D tree-root curves + retrocausal arcs
  paintSpacetimeTreeEdges(context, graph, projectedByIndex, {
    viewMode,
    activeBranchId: ship.activeBranchId,
    animationTime,
    ship,
    mapShipPoint,
  })

  // Draw branch labels on 2D Tree-Root Overview
  if (viewMode === 'map') {
    context.save()
    context.font = 'bold 8px monospace'
    context.textAlign = 'center'
    for (const label of graph.branchLabels) {
      const rawPt: Vec3 = portraitMobile
        ? [label.mapPos[1] * 1.15, -label.mapPos[0] * 0.85, label.mapPos[2]]
        : label.mapPos
      const pt = projectWorld(rotateMapPoint(rawPt))
      if (!pt.visible) continue
      context.fillStyle = label.color
      context.globalAlpha = 0.88
      context.fillText(label.label.toUpperCase(), Math.round(pt.x), Math.round(pt.y))
    }
    context.restore()
  }

  // Unified SNES Super FX 3D flat-shaded polygons + 64x64 CHR celestial landmarks
  if (viewMode === 'travel') {
    paintSuperFxCourseAndBodies(context, chrBank, courseLayout, projectedStars, {
      graph,
      screens,
      activeStarIntensities,
      visitedSet: visitedScreenIndexSet,
      ship,
      stageWidth,
      stageHeight,
      travelFov: cameraFov + currentTravelEffectStrength * 8,
      animationTime,
      corruptionIntensity: localCorruption,
      faultTick,
    })
  } else {
    projectedStars.sort((a, b) => b.depthZ - a.depthZ)
    context.save()
    context.globalCompositeOperation = 'lighter'
    for (const { index, x, y, unitPx } of projectedStars) {
      const node = graph.nodes[index]
      if (!node) continue
      paintChrBodySprite(
        context,
        chrBank,
        node,
        screens[index],
        x,
        y,
        unitPx,
        activeStarIntensities[index] ?? 0,
        visitedScreenIndexSet.has(index),
        animationTime,
      )
    }
    context.restore()
  }

  // Temporal effects (warp rings, time echoes, arrival pulse, era rift, flares)
  paintTimelineTemporalEffects(context, temporalState, {
    cameraPosition: ship.pos,
    target: timelineStarTargets[selectedScreenIndex] ?? null,
    railPosition,
    sceneScale,
    autopilotPhase,
    eraAccent: activeEraAccent,
    viewMode,
    motionEnabled: ambientOrbitEnabled,
    portraitMobile,
    projectWorld,
  })

  // Open-canopy SNES Star Fox / Wing Commander pixel-art CHR HUD (first-person mode)
  if (viewMode === 'travel' && showCockpitChrome) {
    cockpitChr.paintCockpitChrome(context, {
      width: stageWidth,
      height: stageHeight,
      layoutMode,
      ship,
      graph,
      courseObjects: courseLayout.objects,
      isBoosting:
        shipControl.boosting ||
        travelEffectStrength > 0.75 ||
        ship.ringBoostSpeed > 4,
      autopilotEnabled,
      corruptionIntensity: localCorruption,
      eraAccent: TIMELINE_BRANCH_COLORS[ship.activeBranchId] ?? activeEraAccent,
    })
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

  const shipSyncSig = `${ship.nearestNodeIndex}|${ship.activeBranchId}|${ship.lockedRetrocausalNodeIndex ?? -1}|${Math.round(ship.speed)}|${Math.round(ship.yaw * 10)}`
  if (shipSyncSig !== lastShipSyncSignature) {
    lastShipSyncSignature = shipSyncSig
    dispatch('shipstate', {
      nearestNodeIndex: ship.nearestNodeIndex,
      activeBranchId: ship.activeBranchId,
      lockedRetrocausalNodeIndex: ship.lockedRetrocausalNodeIndex,
      speed: ship.speed,
      yaw: ship.yaw,
    })
  }

  sceneFramePending =
    ambientOrbitEnabled ||
    shouldAdvanceAmbientOrbit ||
    temporalActive ||
    Math.abs(ship.speed) > 0.05 ||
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

  chrBank = createTimelineChrBank()
  cockpitChr = createTimelineCockpitChr()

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
