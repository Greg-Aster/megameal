import type { TimelineCourseLayout } from './timelineCourseObjects'
import type { createTimelineParticles } from './timelineParticles'
import type {
  TimelineCarouselInput,
  TimelineCarouselScreen,
} from './timelinePortalCarouselModel'
import type { TimelineShipState } from './timelineShipFlight'
import {
  TIMELINE_BRANCH_COLORS,
  type TimelineSpacetimeGraph,
  type TimelineSpacetimeNode,
} from './timelineSpacetimeGraph'
import type { TimelineChrBank } from './timelineStarChr'
import {
  getTimelineStarHitScale,
  getTimelineStarVisual,
} from './timelineStarVisuals'
import {
  type PreparedDrawFace,
  type RenderFace3D,
  buildCameraBasis6DOF,
  drawPreparedFace3D,
  emitAsteroidMesh,
  emitBoostRingMesh,
  emitShardCrystalMesh,
  emitSporkDroneMesh,
  emitTunnelTubeMesh,
  prepareFace3D,
} from './timelineSuperFx3d'
import type { ProjectedPoint, Vec3 } from './timelineTemporalEffects'

export type TimelineViewMode = 'travel' | 'map'
export type TimelineParticle = ReturnType<
  typeof createTimelineParticles
>[number]

export type TimelineStarTarget = {
  x: number
  y: number
  z: number
  scale: number
  depth: number
}

export type TimelineProjectedWorld = ProjectedPoint & {
  ndcX: number
  ndcY: number
  depthZ: number
}

export const TIMELINE_SCENE_CONSTANTS = {
  screenStepZ: 1.28,
  particleScrollSpan: 180,
  mapOrbitMaxYaw: 0.62,
  mapOrbitMaxPitch: 0.38,
} as const

export function clampSceneValue(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max)
}

export function getTimelineMapCameraFrame(
  input: TimelineCarouselInput,
  portraitMobile: boolean,
  viewportAspect: number,
) {
  const zoom = clampSceneValue(
    Number.isFinite(input?.mapZoom) ? input.mapZoom : 1,
    0.55,
    2.8,
  )
  const baseWidth = portraitMobile ? 520 : 880
  const baseHeight = Math.max(
    baseWidth / Math.max(viewportAspect, 0.4),
    portraitMobile ? 640 : 440,
  )
  const height = baseHeight / zoom
  return {
    width: height * viewportAspect,
    height,
    centerX: portraitMobile ? 40 : 60,
    centerY: 0,
  }
}

export function getTimelineMapCameraPosition(
  frame: { width: number; height: number; centerX: number; centerY: number },
  input: TimelineCarouselInput,
): Vec3 {
  const panX = Number.isFinite(input?.panX) ? input.panX : 0
  const panY = Number.isFinite(input?.panY) ? input.panY : 0
  return [
    frame.centerX + panX * frame.width * 0.42,
    frame.centerY + panY * frame.height * 0.42,
    640,
  ]
}

export function computeTimelineStarTarget(
  graph: TimelineSpacetimeGraph,
  index: number,
  visualSelectedIndex: number,
  currentViewMode: TimelineViewMode,
  portraitMobile: boolean,
): TimelineStarTarget {
  const node = graph.nodes[index]
  if (!node) {
    return { x: 0, y: 0, z: -10, scale: 1, depth: 0 }
  }
  const depth = Math.abs(index - visualSelectedIndex)
  if (currentViewMode === 'map') {
    if (portraitMobile) {
      // Rotate tree vertically in portrait overview so roots flow cleanly downward
      return {
        x: node.mapPos[1] * 1.15,
        y: -node.mapPos[0] * 0.85,
        z: node.mapPos[2],
        scale: node.isKeyEvent || node.isRedacted ? 9.5 : 7.4,
        depth,
      }
    }
    return {
      x: node.mapPos[0],
      y: node.mapPos[1],
      z: node.mapPos[2],
      scale: node.isKeyEvent || node.isRedacted ? 11.4 : 8.6,
      depth,
    }
  }

  return {
    x: node.worldPos[0],
    y: node.worldPos[1],
    z: node.worldPos[2],
    scale:
      (portraitMobile ? 3.8 : 4.6) *
      (node.isKeyEvent || node.isRedacted ? 1.32 : 0.96),
    depth,
  }
}

export function createTimelineProjector(options: {
  viewMode: TimelineViewMode
  stageWidth: number
  stageHeight: number
  ship: TimelineShipState
  travelFov: number
  mapCamPos: Vec3
  mapFrame: { width: number; height: number }
}) {
  const cosYaw = Math.cos(options.ship.yaw)
  const sinYaw = Math.sin(options.ship.yaw)
  const cosPitch = Math.cos(options.ship.pitch)
  const sinPitch = Math.sin(options.ship.pitch)
  const cosRoll = Math.cos(options.ship.roll)
  const sinRoll = Math.sin(options.ship.roll)
  const shakeX =
    options.ship.cameraShake > 0.02
      ? Math.sin(performance.now() * 0.09) * options.ship.cameraShake * 7
      : 0
  const shakeY =
    options.ship.cameraShake > 0.02
      ? Math.cos(performance.now() * 0.11) * options.ship.cameraShake * 7
      : 0
  const perspectiveFocal =
    (options.stageHeight * 0.5) / Math.tan((options.travelFov * Math.PI) / 360)
  const orthoScaleX =
    options.stageWidth / Math.max(options.mapFrame.width, 0.001)
  const orthoScaleY =
    options.stageHeight / Math.max(options.mapFrame.height, 0.001)

  return (worldPoint: Vec3): TimelineProjectedWorld => {
    if (options.viewMode === 'map') {
      const dx = worldPoint[0] - options.mapCamPos[0]
      const dy = worldPoint[1] - options.mapCamPos[1]
      const dz = options.mapCamPos[2] - worldPoint[2]
      return {
        x: options.stageWidth * 0.5 + dx * orthoScaleX,
        y: options.stageHeight * 0.5 - dy * orthoScaleY,
        pixelsPerUnit: orthoScaleY,
        visible: dz > 0.1 && dz < 1600,
        ndcX: (dx * orthoScaleX) / (options.stageWidth * 0.5),
        ndcY: (dy * orthoScaleY) / (options.stageHeight * 0.5),
        depthZ: dz,
      }
    }

    const dx = worldPoint[0] - options.ship.pos[0]
    const dy = worldPoint[1] - options.ship.pos[1]
    const dz = worldPoint[2] - options.ship.pos[2]

    // Rotate into ship heading frame (-Z forward)
    const x1 = dx * cosYaw + dz * sinYaw
    const z1 = -dx * sinYaw + dz * cosYaw
    const fwd1 = -z1
    const fwd2 = fwd1 * cosPitch + dy * sinPitch
    const y2 = -fwd1 * sinPitch + dy * cosPitch

    if (fwd2 <= 0.35 || fwd2 > 620) {
      return {
        x: 0,
        y: 0,
        pixelsPerUnit: 0,
        visible: false,
        ndcX: 0,
        ndcY: 0,
        depthZ: fwd2,
      }
    }

    const rx = x1 * cosRoll + y2 * sinRoll
    const ry = -x1 * sinRoll + y2 * cosRoll
    const pixelsPerUnit = perspectiveFocal / fwd2
    const px = rx * pixelsPerUnit + shakeX
    const py = ry * pixelsPerUnit + shakeY
    return {
      x: options.stageWidth * 0.5 + px,
      y: options.stageHeight * 0.5 - py,
      pixelsPerUnit,
      visible: true,
      ndcX: px / (options.stageWidth * 0.5),
      ndcY: py / (options.stageHeight * 0.5),
      depthZ: fwd2,
    }
  }
}

export function paintTimelineParticles(
  ctx: CanvasRenderingContext2D,
  chrBank: TimelineChrBank,
  particles: TimelineParticle[],
  options: {
    viewMode: TimelineViewMode
    ship: TimelineShipState
    columnScale: Vec3
    travelEffectStrength: number
    projectWorld: (point: Vec3) => TimelineProjectedWorld
  },
) {
  const span = TIMELINE_SCENE_CONSTANTS.particleScrollSpan
  const halfSpan = span * 0.5
  const fragSize = chrBank.tileSize
  const { ship, viewMode, travelEffectStrength } = options
  const warpStretch =
    viewMode === 'travel'
      ? Math.max(travelEffectStrength, Math.min(1, Math.abs(ship.speed) / 22))
      : 0

  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  for (let index = 0; index < particles.length; index++) {
    const p = particles[index]
    const baseX =
      (p.anchorX + Math.cos(p.angle) * p.radius) * options.columnScale[0] * 11
    const baseY =
      (p.anchorZ + p.zOffset + Math.sin(p.angle) * p.radius * 0.5) *
      options.columnScale[2] *
      10
    const baseZ = (p.anchorY + p.height) * options.columnScale[1] * 3.2

    // Wrap particles cleanly around the ship's live 3D position so turning 360° always has deep starfield
    const wx =
      viewMode === 'travel'
        ? ship.pos[0] +
          ((((baseX - ship.pos[0] + halfSpan) % span) + span) % span) -
          halfSpan
        : baseX * 6
    const wy =
      viewMode === 'travel'
        ? ship.pos[1] +
          ((((baseY - ship.pos[1] + halfSpan) % span) + span) % span) -
          halfSpan
        : baseY * 6
    const wz =
      viewMode === 'travel'
        ? ship.pos[2] +
          ((((baseZ - ship.pos[2] + halfSpan) % span) + span) % span) -
          halfSpan
        : baseZ * 2

    const projected = options.projectWorld([wx, wy, wz])
    if (
      !projected.visible ||
      Math.abs(projected.ndcX) > 1.08 ||
      Math.abs(projected.ndcY) > 1.08
    ) {
      continue
    }

    const drawSize = Math.max(
      2,
      Math.min(8, Math.round(p.size * projected.pixelsPerUnit * 0.42)),
    )
    const drawHeight =
      warpStretch > 0.25 && viewMode === 'travel'
        ? Math.round(drawSize * (1 + warpStretch * 2.2))
        : drawSize
    const cell = index % chrBank.fragmentCount
    ctx.globalAlpha = clampSceneValue(
      0.22 + p.clusterStrength * 0.44,
      0.14,
      0.7,
    )
    ctx.drawImage(
      chrBank.fragmentsCanvas,
      cell * fragSize,
      0,
      fragSize,
      fragSize,
      Math.round(projected.x - drawSize / 2),
      Math.round(projected.y - drawHeight / 2),
      drawSize,
      drawHeight,
    )
  }
  ctx.restore()
}

export function paintSpacetimeTreeEdges(
  ctx: CanvasRenderingContext2D,
  graph: TimelineSpacetimeGraph,
  projectedByIndex: Map<number, TimelineProjectedWorld>,
  options: {
    viewMode: TimelineViewMode
    activeBranchId: string
    animationTime: number
    ship: TimelineShipState
    mapShipPoint: TimelineProjectedWorld | null
  },
) {
  const { viewMode, activeBranchId, animationTime } = options
  ctx.save()

  for (const edge of graph.edges) {
    const a = projectedByIndex.get(edge.fromIndex)
    const b = projectedByIndex.get(edge.toIndex)
    if (!a?.visible || !b?.visible) continue
    if (
      Math.max(Math.abs(a.ndcX), Math.abs(a.ndcY)) > 2.2 &&
      Math.max(Math.abs(b.ndcX), Math.abs(b.ndcY)) > 2.2
    ) {
      continue
    }

    const color = TIMELINE_BRANCH_COLORS[edge.branchId]
    const isRetro = edge.kind === 'retrocausal' || edge.kind === 'loop'
    const isPruned = edge.kind === 'pruned'
    const isCurrentBranch = edge.branchId === activeBranchId

    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.strokeStyle = isRetro ? '#e879f9' : isPruned ? '#fb7185' : color
    ctx.lineWidth =
      viewMode === 'map'
        ? isRetro
          ? 1.5
          : isCurrentBranch
            ? 2.2
            : 1.4
        : isCurrentBranch
          ? 1.8
          : 1.1
    ctx.globalAlpha =
      viewMode === 'map'
        ? isRetro
          ? 0.58
          : isPruned
            ? 0.65
            : isCurrentBranch
              ? 0.72
              : 0.42
        : isRetro
          ? 0.36
          : isPruned
            ? 0.45
            : isCurrentBranch
              ? 0.38
              : 0.2

    if (isRetro || isPruned) {
      ctx.setLineDash(isPruned ? [3, 3] : [6, 4])
      ctx.lineDashOffset = -animationTime * (isRetro ? 18 : 10)
    }

    const midX = (a.x + b.x) * 0.5
    const midY = (a.y + b.y) * 0.5
    const dx = b.x - a.x
    const dy = b.y - a.y
    const dist = Math.hypot(dx, dy)
    // Curve retrocausal time-loops dramatically above/below the tree; gently bend tree roots
    const bend = isRetro
      ? Math.min(110, dist * 0.28) * (edge.kind === 'loop' ? -1 : 1)
      : edge.kind === 'branch'
        ? Math.min(34, dist * 0.16)
        : 0
    const nx = dist > 1 ? -dy / dist : 0
    const ny = dist > 1 ? dx / dist : 0

    ctx.beginPath()
    ctx.moveTo(Math.round(a.x), Math.round(a.y))
    if (Math.abs(bend) > 1) {
      ctx.quadraticCurveTo(
        Math.round(midX + nx * bend),
        Math.round(midY + ny * bend),
        Math.round(b.x),
        Math.round(b.y),
      )
    } else {
      ctx.lineTo(Math.round(b.x), Math.round(b.y))
    }
    ctx.stroke()
    ctx.restore()
  }

  // In 2D Tree-Root Overview, draw live ship marker & heading arrow
  if (viewMode === 'map' && options.mapShipPoint?.visible) {
    const sx = Math.round(options.mapShipPoint.x)
    const sy = Math.round(options.mapShipPoint.y)
    ctx.save()
    ctx.translate(sx, sy)
    ctx.rotate(options.ship.yaw)
    ctx.fillStyle = '#ffffff'
    ctx.strokeStyle = '#67e8f9'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(0, -6)
    ctx.lineTo(5, 5)
    ctx.lineTo(0, 2)
    ctx.lineTo(-5, 5)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }

  ctx.restore()
}

export function paintChrBodySprite(
  ctx: CanvasRenderingContext2D,
  chrBank: TimelineChrBank,
  node: TimelineSpacetimeNode,
  screen: TimelineCarouselScreen | undefined,
  x: number,
  y: number,
  unitPx: number,
  activeAmount: number,
  isVisited: boolean,
  animationTime: number,
) {
  const fallbackScreen: TimelineCarouselScreen = screen ?? {
    kicker: 'PRUNED',
    title: node.title,
    stat: 'REDACTED',
    ctaLabel: 'REDACTED',
    stillSrc: '',
    videoSrc: '',
    eraKey: node.eraKey,
    year: node.year,
    isKeyEvent: true,
  }
  const visual = getTimelineStarVisual(
    node.index,
    fallbackScreen,
    activeAmount,
    isVisited,
    animationTime,
  )
  const coreColor = node.isRedacted ? '#fb7185' : visual.color
  const glowColor = node.isRedacted
    ? '#e879f9'
    : TIMELINE_BRANCH_COLORS[node.branchId] ?? visual.glowColor

  const bodyBoost =
    node.bodyType === 'planet' ||
    node.bodyType === 'black-hole' ||
    node.bodyType === 'nebula'
      ? 1.55
      : node.bodyType === 'citadel' || node.bodyType === 'redacted'
        ? 1.35
        : 1.15
  const orbitPx = clampSceneValue(visual.orbitScale[0] * unitPx * 1.15, 14, 290)
  const bodyPx = clampSceneValue(
    visual.glowScale[0] * unitPx * bodyBoost,
    12,
    270,
  )

  const orbitSprite = chrBank.decodeOrbit(glowColor)
  ctx.save()
  ctx.translate(Math.round(x), Math.round(y))
  ctx.rotate(visual.orbitRotation)
  ctx.globalAlpha = clampSceneValue(
    node.isRedacted ? 0.82 : visual.orbitOpacity,
    0.14,
    0.9,
  )
  ctx.drawImage(
    orbitSprite,
    Math.round(-orbitPx / 2),
    Math.round(-orbitPx / 2),
    Math.round(orbitPx),
    Math.round(orbitPx),
  )
  ctx.restore()

  const bodySprite = chrBank.decodeBody(node.bodyType, coreColor, glowColor)
  ctx.save()
  ctx.translate(Math.round(x), Math.round(y))
  if (
    node.bodyType === 'singularity' ||
    node.bodyType === 'beacon' ||
    node.bodyType === 'derelict'
  ) {
    ctx.rotate(visual.rotation + animationTime * 0.14)
  }
  // Planets, black holes & redacted monoliths render solid-core; stars/nebulae additive
  if (
    node.bodyType === 'planet' ||
    node.bodyType === 'black-hole' ||
    node.bodyType === 'redacted'
  ) {
    ctx.globalCompositeOperation = 'source-over'
  }
  ctx.globalAlpha = isVisited ? 0.76 : 0.98
  ctx.drawImage(
    bodySprite,
    Math.round(-bodyPx / 2),
    Math.round(-bodyPx / 2),
    Math.round(bodyPx),
    Math.round(bodyPx),
  )
  ctx.restore()

  // Draw crisp retrocausal jump indicator ring on time-loop anchor nodes
  if (node.retrocausalTargetIndex !== null) {
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.strokeStyle = node.isRedacted ? '#fb7185' : '#e879f9'
    ctx.globalAlpha = 0.55 + Math.sin(animationTime * 4) * 0.2
    ctx.setLineDash([3, 3])
    ctx.lineWidth = 1.25
    ctx.beginPath()
    ctx.arc(
      Math.round(x),
      Math.round(y),
      Math.round(Math.max(10, bodyPx * 0.62)),
      0,
      Math.PI * 2,
    )
    ctx.stroke()
    ctx.restore()
  }
}

export function paintSuperFxCourseAndBodies(
  ctx: CanvasRenderingContext2D,
  chrBank: TimelineChrBank,
  course: TimelineCourseLayout,
  projectedStars: Array<{
    index: number
    x: number
    y: number
    depthZ: number
    unitPx: number
  }>,
  options: {
    graph: TimelineSpacetimeGraph
    screens: TimelineCarouselScreen[]
    activeStarIntensities: number[]
    visitedSet: Set<number>
    ship: TimelineShipState
    stageWidth: number
    stageHeight: number
    travelFov: number
    animationTime: number
    corruptionIntensity: number
    faultTick: number | null
  },
) {
  const {
    graph,
    screens,
    activeStarIntensities,
    visitedSet,
    ship,
    stageWidth,
    stageHeight,
    travelFov,
    animationTime,
    corruptionIntensity,
    faultTick,
  } = options

  const cam = buildCameraBasis6DOF({
    pos: ship.pos,
    yaw: ship.yaw,
    pitch: ship.pitch,
    roll: ship.roll,
    fovDeg: travelFov,
    stageWidth,
    stageHeight,
    cameraShake: ship.cameraShake,
    farClip: 620,
  })

  const rawFaces: RenderFace3D[] = []
  const drawRange = 420
  const drawRangeSq = drawRange * drawRange

  // 1. Emit real connected 3D octagonal tunnels within view range
  for (let i = 0; i < course.tunnels.length; i++) {
    const tunnel = course.tunnels[i]
    const dx = tunnel.boundingCenter[0] - ship.pos[0]
    const dy = tunnel.boundingCenter[1] - ship.pos[1]
    const dz = tunnel.boundingCenter[2] - ship.pos[2]
    const maxR = drawRange + tunnel.boundingRadius
    if (dx * dx + dy * dy + dz * dz > maxR * maxR) continue
    emitTunnelTubeMesh(
      rawFaces,
      tunnel.sections,
      tunnel.wallRgbA,
      tunnel.wallRgbB,
      tunnel.ribStroke,
    )
  }

  // 2. Emit 3D faceted asteroids, oriented boost rings, shards & spork-drones
  for (let i = 0; i < course.objects.length; i++) {
    const obj = course.objects[i]
    if (obj.collected) continue
    const dx = obj.pos[0] - ship.pos[0]
    const dy = obj.pos[1] - ship.pos[1]
    const dz = obj.pos[2] - ship.pos[2]
    if (dx * dx + dy * dy + dz * dz > drawRangeSq) continue

    const spin = obj.phase + animationTime * obj.spinSpeed
    if (obj.kind === 'asteroid') {
      emitAsteroidMesh(
        rawFaces,
        obj.pos,
        obj.radius,
        spin * 0.65,
        spin,
        obj.seed,
        obj.colorRgb,
        obj.edgeStroke,
      )
    } else if (obj.kind === 'boost-ring') {
      emitBoostRingMesh(
        rawFaces,
        obj.pos,
        obj.right,
        obj.up,
        obj.fwd,
        obj.innerRadius,
        obj.radius,
        1.1,
        spin,
        obj.colorRgb,
        obj.edgeStroke,
      )
    } else if (obj.kind === 'shard') {
      emitShardCrystalMesh(
        rawFaces,
        obj.pos,
        obj.radius,
        spin,
        obj.colorRgb,
        obj.edgeStroke,
      )
    } else if (obj.kind === 'hazard-drone') {
      emitSporkDroneMesh(
        rawFaces,
        obj.pos,
        obj.radius,
        spin,
        obj.colorRgb,
        [250, 204, 21],
      )
    }
  }

  // 3. Project, near-clip, flat-shade, and merge with 64x64 CHR destination landmarks
  type DrawEntry =
    | { kind: 'face'; depth: number; face: PreparedDrawFace }
    | {
        kind: 'body'
        depth: number
        star: { index: number; x: number; y: number; unitPx: number }
      }

  const drawList: DrawEntry[] = []
  for (let i = 0; i < rawFaces.length; i++) {
    const prepared = prepareFace3D(
      rawFaces[i],
      cam,
      corruptionIntensity,
      faultTick,
      i,
    )
    if (prepared) {
      drawList.push({ kind: 'face', depth: prepared.depth, face: prepared })
    }
  }

  for (let i = 0; i < projectedStars.length; i++) {
    const star = projectedStars[i]
    drawList.push({ kind: 'body', depth: star.depthZ, star })
  }

  // Unified painter's sort: far to near
  drawList.sort((a, b) => b.depth - a.depth)

  ctx.save()
  for (let i = 0; i < drawList.length; i++) {
    const entry = drawList[i]
    if (entry.kind === 'face') {
      ctx.globalCompositeOperation = 'source-over'
      drawPreparedFace3D(ctx, entry.face)
    } else {
      const node = graph.nodes[entry.star.index]
      if (!node) continue
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      paintChrBodySprite(
        ctx,
        chrBank,
        node,
        screens[entry.star.index],
        entry.star.x,
        entry.star.y,
        entry.star.unitPx,
        activeStarIntensities[entry.star.index] ?? 0,
        visitedSet.has(entry.star.index),
        animationTime,
      )
      ctx.restore()
    }
  }
  ctx.restore()
}

export function computeStarHitSize(
  index: number,
  starScale: number,
  isKeyEvent: boolean,
  portraitMobile: boolean,
) {
  return Math.max(
    portraitMobile ? 42 : 46,
    Math.min(
      portraitMobile ? 82 : 90,
      (portraitMobile ? 56 : 62) *
        starScale *
        getTimelineStarHitScale(index, isKeyEvent),
    ),
  )
}
