import type { createTimelineParticles } from './timelineParticles'
import type {
  TimelineCarouselInput,
  TimelineCarouselScreen,
} from './timelinePortalCarouselModel'
import type { TimelineShipState } from './timelineShipFlight'
import {
  TIMELINE_BRANCH_COLORS,
  TIMELINE_REALMS,
  type TimelineSpacetimeGraph,
  type TimelineSpacetimeNode,
} from './timelineSpacetimeGraph'
import type { TimelineChrBank } from './timelineStarChr'
import {
  getTimelineStarHitScale,
  getTimelineStarVisual,
} from './timelineStarVisuals'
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
  particleScrollSpan: 1800,
  mapOrbitMaxYaw: 0.45,
  mapOrbitMaxPitch: 0.32,
} as const

export function clampSceneValue(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max)
}

export function createRealmBackdropCache(onLoad: () => void) {
  const images = new Map<string, HTMLImageElement>()
  return {
    get(src: string): HTMLImageElement | null {
      if (!src || typeof Image === 'undefined') return null
      const existing = images.get(src)
      if (existing) return existing
      const img = new Image()
      img.decoding = 'async'
      img.onload = onLoad
      img.src = src
      images.set(src, img)
      return img
    },
    clear() {
      images.clear()
    },
  }
}

// Sprawling Star Chart camera: starts focused on your local region so far sectors stay uncharted off-screen!
export function getTimelineMapCameraFrame(
  input: TimelineCarouselInput,
  ship: TimelineShipState,
  graph: TimelineSpacetimeGraph,
  portraitMobile: boolean,
  viewportAspect: number,
) {
  const zoom = clampSceneValue(
    Number.isFinite(input?.mapZoom) ? input.mapZoom : 1,
    0.26,
    2.8,
  )
  const baseWidth = portraitMobile ? 1850 : 2500
  const baseHeight = Math.max(
    baseWidth / Math.max(viewportAspect, 0.4),
    portraitMobile ? 2200 : 1550,
  )
  const height = baseHeight / zoom
  const anchorNode = graph.nodes[ship.nearestNodeIndex] ?? graph.nodes[0]
  const cx = anchorNode ? anchorNode.mapPos[0] : 0
  const cy = anchorNode ? anchorNode.mapPos[1] : 0
  return {
    width: height * viewportAspect,
    height,
    centerX: portraitMobile ? cy : cx,
    centerY: portraitMobile ? -cx : cy,
  }
}

export function getTimelineMapCameraPosition(
  frame: { width: number; height: number; centerX: number; centerY: number },
  input: TimelineCarouselInput,
): Vec3 {
  const panX = Number.isFinite(input?.panX) ? input.panX : 0
  const panY = Number.isFinite(input?.panY) ? input.panY : 0
  return [frame.centerX + panX * 2600, frame.centerY + panY * 2200, 1800]
}

export function computeTimelineStarTarget(
  graph: TimelineSpacetimeGraph,
  index: number,
  visualSelectedIndex: number,
  currentViewMode: TimelineViewMode,
  portraitMobile: boolean,
): TimelineStarTarget {
  const node = graph.nodes[index]
  if (!node) return { x: 0, y: 0, z: 0, scale: 1, depth: 0 }
  const depth = Math.abs(index - visualSelectedIndex)

  if (currentViewMode === 'map') {
    if (portraitMobile) {
      return {
        x: node.mapPos[1],
        y: -node.mapPos[0],
        z: node.mapPos[2],
        scale: node.isKeyEvent || node.isRedacted ? 36 : 24,
        depth,
      }
    }
    return {
      x: node.mapPos[0],
      y: node.mapPos[1],
      z: node.mapPos[2],
      scale: node.isKeyEvent || node.isRedacted ? 42 : 28,
      depth,
    }
  }

  return {
    x: node.worldPos[0],
    y: node.worldPos[1],
    z: node.worldPos[2],
    scale: node.displayRadius,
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
  const { stageWidth, stageHeight, ship } = options
  const halfW = stageWidth * 0.5
  const halfH = stageHeight * 0.5
  const perspectiveFocal = halfH / Math.tan((options.travelFov * Math.PI) / 360)
  const orthoScaleX = stageWidth / Math.max(options.mapFrame.width, 0.001)
  const orthoScaleY = stageHeight / Math.max(options.mapFrame.height, 0.001)
  // World-to-canvas scale in 2D sidescroller & fault-line modes
  const world2dScale = Math.min(stageWidth, stageHeight) / 960
  const now = typeof performance !== 'undefined' ? performance.now() : 0
  const shakeX =
    ship.cameraShake > 0.02 ? Math.sin(now * 0.08) * ship.cameraShake * 6 : 0
  const shakeY =
    ship.cameraShake > 0.02 ? Math.cos(now * 0.11) * ship.cameraShake * 6 : 0

  return (worldPoint: Vec3, parallax = 1): TimelineProjectedWorld => {
    if (options.viewMode === 'map') {
      const dx = worldPoint[0] - options.mapCamPos[0]
      const dy = worldPoint[1] - options.mapCamPos[1]
      const dz = options.mapCamPos[2] - worldPoint[2]
      const px = dx * orthoScaleX
      const py = dy * orthoScaleY
      return {
        x: halfW + px,
        y: halfH - py,
        pixelsPerUnit: orthoScaleY,
        visible: dz > 1 && dz < 4200,
        ndcX: px / halfW,
        ndcY: py / halfH,
        depthZ: dz,
      }
    }

    if (ship.sceneMode === 'spiral-vortex') {
      const dx = (worldPoint[0] - ship.pos[0]) * parallax
      const dy = (worldPoint[1] - ship.pos[1]) * parallax
      const dz = ship.pos[2] - worldPoint[2]
      if (dz <= 35 || dz > 9500) {
        return {
          x: 0,
          y: 0,
          pixelsPerUnit: 0,
          visible: false,
          ndcX: 0,
          ndcY: 0,
          depthZ: dz,
        }
      }
      const ppu = perspectiveFocal / dz
      const px = dx * ppu + shakeX
      const py = dy * ppu + shakeY
      return {
        x: halfW + px,
        y: halfH - py,
        pixelsPerUnit: ppu,
        visible: true,
        ndcX: px / halfW,
        ndcY: py / halfH,
        depthZ: dz,
      }
    }

    // 2D Sidescroller & Colliding-Universe Fault-Line with genuine multi-plane parallax!
    const dx = (worldPoint[0] - ship.pos[0] * parallax) * world2dScale
    const dy = (worldPoint[1] - ship.pos[1] * parallax) * world2dScale
    const sx = halfW + dx + shakeX
    const sy = halfH - dy + shakeY
    return {
      x: sx,
      y: sy,
      pixelsPerUnit: world2dScale,
      visible: true,
      ndcX: dx / halfW,
      ndcY: dy / halfH,
      depthZ: 100 / Math.max(0.1, parallax),
    }
  }
}

export function paintParallaxRealmBackdrop(
  ctx: CanvasRenderingContext2D,
  backdropImg: HTMLImageElement | null,
  options: {
    stageWidth: number
    stageHeight: number
    ship: TimelineShipState
    animationTime: number
  },
) {
  const { stageWidth, stageHeight, ship, animationTime } = options
  // Deep void abyss canvas base
  ctx.fillStyle = '#03050d'
  ctx.fillRect(0, 0, stageWidth, stageHeight)

  if (!backdropImg || !backdropImg.naturalWidth || !backdropImg.naturalHeight) {
    return
  }

  const realm = TIMELINE_REALMS[ship.currentRealmId]
  ctx.save()
  ctx.imageSmoothingEnabled = true

  if (
    ship.sceneMode === 'spiral-vortex' ||
    ship.currentRealmId === 'diaspora-vortex' ||
    ship.currentRealmId === 'terminal-void'
  ) {
    // Slowly rotating & parallax-drifting spiral nebula backdrop!
    const rot =
      animationTime * 0.015 + ship.pos[0] * 0.00003 - ship.pos[1] * 0.00003
    const panX = -ship.pos[0] * 0.035
    const panY = ship.pos[1] * 0.035
    const size = Math.max(stageWidth, stageHeight) * 1.48
    ctx.translate(stageWidth * 0.5 + panX, stageHeight * 0.5 + panY)
    ctx.rotate(rot)
    ctx.globalAlpha = ship.currentRealmId === 'terminal-void' ? 0.24 : 0.58
    ctx.drawImage(backdropImg, -size * 0.5, -size * 0.5, size, size)
  } else {
    // Multi-layer 2D horizontal-wrapping & vertical-parallaxing realm painting!
    const imgAspect = backdropImg.naturalWidth / backdropImg.naturalHeight
    const drawH = stageHeight * (ship.sceneMode === 'fault-line' ? 1.35 : 1.48)
    const drawW = Math.max(stageWidth * 1.3, drawH * imgAspect)
    const parallaxX = ship.pos[0] * 0.11
    const parallaxY =
      ship.pos[1] * (ship.sceneMode === 'fault-line' ? 0.24 : 0.14)
    const wrappedX = ((-parallaxX % drawW) + drawW) % drawW
    const drawY = (stageHeight - drawH) * 0.5 + parallaxY

    ctx.globalAlpha = 0.72
    // Seamlessly tile horizontally (mirrored alternate tile so edges never hard-seam!)
    for (let tile = -1; tile <= 1; tile++) {
      const left = Math.round(wrappedX + (tile - 1) * drawW)
      if (left > stageWidth || left + drawW < 0) continue
      ctx.drawImage(
        backdropImg,
        left,
        Math.round(drawY),
        Math.round(drawW),
        Math.round(drawH),
      )
    }

    // Fade cleanly into pure pitch-black void when venturing far above/below the fault-line or planet!
    const voidFade = clampSceneValue(
      (Math.abs(ship.pos[1]) - realm.boundsY * 0.24) / (realm.boundsY * 0.35),
      0,
      0.86,
    )
    if (voidFade > 0.01) {
      ctx.fillStyle = `rgba(2, 4, 12, ${voidFade.toFixed(3)})`
      ctx.fillRect(0, 0, stageWidth, stageHeight)
    }
  }

  ctx.imageSmoothingEnabled = false
  ctx.restore()
}

export function paintTimelineParticles(
  ctx: CanvasRenderingContext2D,
  chrBank: TimelineChrBank,
  particles: TimelineParticle[],
  options: {
    viewMode: TimelineViewMode
    ship: TimelineShipState
    stageWidth: number
    stageHeight: number
    travelEffectStrength: number
  },
) {
  const { ship, stageWidth, stageHeight, viewMode } = options
  const fragSize = chrBank.tileSize
  const spanX = stageWidth * 1.4
  const spanY = stageHeight * 1.4

  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  // Sparse, quiet multi-plane parallax starlight (vast empty space, never snowstorm clutter!)
  const step = viewMode === 'map' ? 3 : 2
  for (let i = 0; i < particles.length; i += step) {
    const p = particles[i]
    const plane = i % 3
    const parallax = plane === 0 ? 0.06 : plane === 1 ? 0.26 : 1.25
    const seedX = p.anchorX * 317.7 + p.radius * 91.3
    const seedY = p.anchorZ * 283.1 + p.height * 73.9
    const scrollX = viewMode === 'travel' ? ship.pos[0] * 0.22 * parallax : 0
    const scrollY =
      viewMode === 'travel'
        ? ship.sceneMode === 'spiral-vortex'
          ? ship.pos[2] * 0.18 * parallax
          : -ship.pos[1] * 0.22 * parallax
        : 0

    const sx =
      ((((seedX - scrollX) % spanX) + spanX) % spanX) - stageWidth * 0.2
    const sy =
      ((((seedY - scrollY) % spanY) + spanY) % spanY) - stageHeight * 0.2
    if (sx < -8 || sx > stageWidth + 8 || sy < -8 || sy > stageHeight + 8)
      continue

    const size = plane === 2 ? 4 : plane === 1 ? 3 : 2
    const cell = i % chrBank.fragmentCount
    ctx.globalAlpha = plane === 0 ? 0.26 : plane === 1 ? 0.42 : 0.34
    ctx.drawImage(
      chrBank.fragmentsCanvas,
      cell * fragSize,
      0,
      fragSize,
      fragSize,
      Math.round(sx),
      Math.round(sy),
      size,
      size,
    )
  }
  ctx.restore()
}

export function paintAmbientDeepSpaceEntities(
  ctx: CanvasRenderingContext2D,
  chrBank: TimelineChrBank,
  graph: TimelineSpacetimeGraph,
  options: {
    ship: TimelineShipState
    animationTime: number
    projectWorld: (point: Vec3, parallax?: number) => TimelineProjectedWorld
  },
) {
  const { ship, animationTime, projectWorld } = options
  const drawItems: Array<{
    parallax: number
    depthZ: number
    x: number
    y: number
    sizePx: number
    kind: (typeof graph.ambientEntities)[number]['kind']
    coreColor: string
    glowColor: string
    rot: number
    alpha: number
  }> = []

  for (let i = 0; i < graph.ambientEntities.length; i++) {
    const ent = graph.ambientEntities[i]
    if (ent.realmId !== ship.currentRealmId) continue

    // Slow, eerie abyssal drift for monsters; stillness for brown dwarfs
    const isHorror = ent.kind === 'leviathan' || ent.kind === 'void-tentacle'
    const wx =
      ent.pos[0] +
      (isHorror ? Math.sin(animationTime * 0.08 + ent.phase) * 240 : 0)
    const wy =
      ent.pos[1] +
      (isHorror ? Math.cos(animationTime * 0.06 + ent.phase) * 160 : 0)
    const wz = ent.pos[2]

    const projected = projectWorld([wx, wy, wz], ent.parallax)
    if (
      !projected.visible ||
      Math.abs(projected.ndcX) > 1.75 ||
      Math.abs(projected.ndcY) > 1.75
    ) {
      continue
    }

    const sizePx = clampSceneValue(
      ent.baseSize *
        projected.pixelsPerUnit *
        (ship.sceneMode === 'spiral-vortex' ? 2.4 : 1),
      18,
      780,
    )
    const rot =
      ent.kind === 'void-tentacle'
        ? Math.sin(animationTime * 0.35 + ent.phase) * 0.14
        : ent.kind === 'leviathan'
          ? Math.sin(animationTime * 0.22 + ent.phase) * 0.08
          : 0
    const alpha = isHorror ? 0.84 : 0.92
    drawItems.push({
      parallax: ent.parallax,
      depthZ: projected.depthZ,
      x: projected.x,
      y: projected.y,
      sizePx,
      kind: ent.kind,
      coreColor: ent.coreColor,
      glowColor: ent.glowColor,
      rot,
      alpha,
    })
  }

  // Paint far parallax layers behind closer parallax layers
  drawItems.sort((a, b) => b.depthZ - a.depthZ)
  for (const item of drawItems) {
    const sprite = chrBank.decodeBody(item.kind, item.coreColor, item.glowColor)
    ctx.save()
    ctx.translate(Math.round(item.x), Math.round(item.y))
    if (item.rot !== 0) ctx.rotate(item.rot)
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = item.alpha
    ctx.drawImage(
      sprite,
      Math.round(-item.sizePx / 2),
      Math.round(-item.sizePx / 2),
      Math.round(item.sizePx),
      Math.round(item.sizePx),
    )
    ctx.restore()
  }
}

export function paintRealmPortalsAndShip(
  ctx: CanvasRenderingContext2D,
  chrBank: TimelineChrBank,
  graph: TimelineSpacetimeGraph,
  options: {
    ship: TimelineShipState
    stageWidth: number
    stageHeight: number
    animationTime: number
    projectWorld: (point: Vec3, parallax?: number) => TimelineProjectedWorld
  },
) {
  const { ship, stageWidth, stageHeight, animationTime, projectWorld } = options

  // 1. Swirling 2D Spacetime Wormhole Portals to other realms/eras
  for (let i = 0; i < graph.portals.length; i++) {
    const portal = graph.portals[i]
    if (portal.fromRealmId !== ship.currentRealmId) continue
    const projected = projectWorld(portal.pos, 1)
    if (
      !projected.visible ||
      Math.abs(projected.ndcX) > 1.5 ||
      Math.abs(projected.ndcY) > 1.5
    ) {
      continue
    }
    const sizePx = clampSceneValue(
      340 *
        projected.pixelsPerUnit *
        (ship.sceneMode === 'spiral-vortex' ? 2.2 : 1),
      32,
      460,
    )
    const sprite = chrBank.decodeBody('spiral-rift', portal.color, '#f0abfc')
    ctx.save()
    ctx.translate(Math.round(projected.x), Math.round(projected.y))
    ctx.rotate(animationTime * (portal.isRetrocausal ? -0.55 : 0.45))
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = 0.92
    ctx.drawImage(
      sprite,
      Math.round(-sizePx / 2),
      Math.round(-sizePx / 2),
      Math.round(sizePx),
      Math.round(sizePx),
    )
    ctx.restore()

    ctx.save()
    ctx.font = 'bold 9px monospace'
    ctx.textAlign = 'center'
    ctx.fillStyle = portal.color
    ctx.globalAlpha = 0.88
    ctx.fillText(
      `◊ ${portal.label}`,
      Math.round(projected.x),
      Math.round(projected.y + sizePx * 0.44 + 12),
    )
    ctx.restore()
  }

  // 2. Tiny 16-bit 2D Survey Vessel in 2D sidescroller & fault-line modes (gives colossal scale!)
  if (ship.sceneMode !== 'spiral-vortex') {
    const shipSprite = chrBank.decodeBody('player-ship', '#e0f2fe', '#38bdf8')
    const cx = Math.round(stageWidth * 0.5)
    const cy = Math.round(stageHeight * 0.5)
    const shipSize = 40
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(ship.facingAngle)
    // Thruster flame ONLY when moving; completely dark & still when paused in empty space!
    if (ship.speed > 28) {
      const flicker = 6 + (Math.floor(animationTime * 18) % 3) * 4
      ctx.fillStyle = ship.speed > 550 ? '#facc15' : '#38bdf8'
      ctx.globalAlpha = 0.85
      ctx.fillRect(-16 - flicker, -2, flicker, 4)
    }
    ctx.globalAlpha = 0.96
    ctx.drawImage(
      shipSprite,
      Math.round(-shipSize / 2),
      Math.round(-shipSize / 2),
      shipSize,
      shipSize,
    )
    ctx.restore()
  }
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
  // Never draw artificial lines in travel mode — space is vast, dark, and uncharted!
  if (options.viewMode !== 'map') return

  const { activeBranchId, animationTime } = options
  ctx.save()

  for (const edge of graph.edges) {
    const a = projectedByIndex.get(edge.fromIndex)
    const b = projectedByIndex.get(edge.toIndex)
    if (!a?.visible || !b?.visible) continue

    const color = TIMELINE_BRANCH_COLORS[edge.branchId]
    const isRetro = edge.kind === 'retrocausal' || edge.kind === 'loop'
    const isPruned = edge.kind === 'pruned'
    const isCurrentBranch = edge.branchId === activeBranchId

    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.strokeStyle = isRetro ? '#e879f9' : isPruned ? '#fb7185' : color
    ctx.lineWidth = isRetro ? 1.4 : isCurrentBranch ? 1.8 : 1.1
    ctx.globalAlpha = isRetro
      ? 0.48
      : isPruned
        ? 0.55
        : isCurrentBranch
          ? 0.52
          : 0.24

    ctx.setLineDash(isPruned ? [3, 5] : isRetro ? [7, 6] : [2, 6])
    if (isRetro || isPruned) {
      ctx.lineDashOffset = -animationTime * (isRetro ? 16 : 8)
    }

    const midX = (a.x + b.x) * 0.5
    const midY = (a.y + b.y) * 0.5
    const dx = b.x - a.x
    const dy = b.y - a.y
    const dist = Math.hypot(dx, dy)
    const bend = isRetro
      ? Math.min(140, dist * 0.26) * (edge.kind === 'loop' ? -1 : 1)
      : Math.min(45, dist * 0.12)
    const nx = dist > 1 ? -dy / dist : 0
    const ny = dist > 1 ? dx / dist : 0

    ctx.beginPath()
    ctx.moveTo(Math.round(a.x), Math.round(a.y))
    ctx.quadraticCurveTo(
      Math.round(midX + nx * bend),
      Math.round(midY + ny * bend),
      Math.round(b.x),
      Math.round(b.y),
    )
    ctx.stroke()
    ctx.restore()
  }

  if (options.mapShipPoint?.visible) {
    const sx = Math.round(options.mapShipPoint.x)
    const sy = Math.round(options.mapShipPoint.y)
    ctx.save()
    ctx.translate(sx, sy)
    ctx.rotate(options.ship.facingAngle + Math.PI * 0.5)
    ctx.fillStyle = '#ffffff'
    ctx.strokeStyle = '#67e8f9'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(0, -7)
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
  isMapMode = false,
  alphaMultiplier = 1,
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
  const coreColor = node.isRedacted
    ? '#fb7185'
    : node.bodyType === 'brown-dwarf'
      ? '#9a3412'
      : visual.color
  const glowColor = node.isRedacted
    ? '#e879f9'
    : node.bodyType === 'brown-dwarf'
      ? '#fb923c'
      : TIMELINE_BRANCH_COLORS[node.branchId] ?? visual.glowColor

  const maxPx = isMapMode ? 96 : 640
  const minPx = isMapMode ? 12 : 24
  const bodyPx = clampSceneValue(unitPx * 2.1, minPx, maxPx)
  const orbitPx = clampSceneValue(bodyPx * 1.18, minPx + 4, maxPx * 1.12)

  if (activeAmount > 0.05 || node.isKeyEvent || isMapMode) {
    const orbitSprite = chrBank.decodeOrbit(glowColor)
    ctx.save()
    ctx.translate(Math.round(x), Math.round(y))
    ctx.rotate(visual.orbitRotation)
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha =
      clampSceneValue(
        node.isRedacted ? 0.72 : visual.orbitOpacity * 0.85,
        0.1,
        0.78,
      ) * alphaMultiplier
    ctx.drawImage(
      orbitSprite,
      Math.round(-orbitPx / 2),
      Math.round(-orbitPx / 2),
      Math.round(orbitPx),
      Math.round(orbitPx),
    )
    ctx.restore()
  }

  const bodySprite = chrBank.decodeBody(node.bodyType, coreColor, glowColor)
  const isSolid =
    node.bodyType === 'planet' ||
    node.bodyType === 'planet-giant' ||
    node.bodyType === 'brown-dwarf' ||
    node.bodyType === 'black-hole' ||
    node.bodyType === 'citadel' ||
    node.bodyType === 'derelict' ||
    node.bodyType === 'redacted'

  ctx.save()
  ctx.translate(Math.round(x), Math.round(y))
  if (node.bodyType === 'singularity' || node.bodyType === 'beacon') {
    ctx.rotate(visual.rotation + animationTime * 0.08)
  }
  ctx.globalCompositeOperation = isSolid ? 'source-over' : 'lighter'
  ctx.globalAlpha = (isVisited ? 0.78 : 0.98) * alphaMultiplier
  ctx.drawImage(
    bodySprite,
    Math.round(-bodyPx / 2),
    Math.round(-bodyPx / 2),
    Math.round(bodyPx),
    Math.round(bodyPx),
  )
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
      portraitMobile ? 96 : 112,
      (portraitMobile ? 0.42 : 0.48) *
        starScale *
        getTimelineStarHitScale(index, isKeyEvent),
    ),
  )
}
