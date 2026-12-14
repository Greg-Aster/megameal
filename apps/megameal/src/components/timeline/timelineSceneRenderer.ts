import { url } from '../../utils/url-utils'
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
import {
  type TimelineChrBank,
  resolveAmbientAnimatedSpriteId,
  resolveNodeAnimatedSpriteId,
} from './timelineStarChr'
import { type PlanetDescentMission, getStoryPlayableCheckpoint } from './timelineMultiverseModes'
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

// 5-stage 16-bit SNES cosmic evolution panorama for Act I (Birth of the Universe -> Birth of the First Stars)
export const PRIMORDIAL_GENESIS_SKY_STAGES = [
  '/assets/sprites/timeline/sky-genesis-0.webp',
  '/assets/sprites/timeline/sky-genesis-1.webp',
  '/assets/sprites/timeline/sky-genesis-2.webp',
  '/assets/sprites/timeline/sky-genesis-3.webp',
  '/assets/sprites/timeline/sky-genesis-4.webp',
] as const

export function getPrimordialGenesisProgress(
  ship: TimelineShipState,
  graph?: TimelineSpacetimeGraph | null,
): number {
  const realm = TIMELINE_REALMS['primordial-seam']
  if (graph) {
    const corridor = graph.corridorNodesByRealm['primordial-seam']
    const firstNode = corridor?.length ? graph.nodes[corridor[0]] : undefined
    const lastNode = corridor?.length
      ? graph.nodes[corridor[corridor.length - 1]]
      : undefined
    const forwardPortal = graph.portals.find(
      p => p.fromRealmId === 'primordial-seam' && p.isForward,
    )
    if (firstNode && (forwardPortal || lastNode)) {
      const startX = firstNode.worldPos[0] - 320
      const endX = forwardPortal
        ? forwardPortal.pos[0]
        : (lastNode?.worldPos[0] ?? startX + 12000) + 2400
      return clampSceneValue((ship.pos[0] - startX) / Math.max(1, endX - startX), 0, 1)
    }
  }
  return clampSceneValue(
    (ship.pos[0] + realm.boundsX * 0.42) / Math.max(1, realm.boundsX * 0.84),
    0,
    1,
  )
}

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
      img.src = url(src)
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
  backdrops: ReturnType<typeof createRealmBackdropCache>,
  options: {
    stageWidth: number
    stageHeight: number
    ship: TimelineShipState
    graph?: TimelineSpacetimeGraph | null
    animationTime: number
    mission: PlanetDescentMission | null
  },
) {
  const { stageWidth, stageHeight, ship, graph, animationTime, mission } = options
  const realm = TIMELINE_REALMS[ship.currentRealmId]

  const shaft = mission?.mode === 'metroid-shaft'
  const climb = mission?.mode === 'unsquadron-sky'

  // Act I ("primordial-seam") uses a 5-stage cosmic-evolution parallax panorama:
  // Birth of the Universe -> Cooling Plasma -> Cosmic Dark Ages -> Protostellar Nurseries -> First Stars
  if (ship.currentRealmId === 'primordial-seam' && !shaft && !climb) {
    ctx.fillStyle = 'rgba(3, 5, 13, 0.96)'
    ctx.fillRect(0, 0, stageWidth, stageHeight)

    const progress =
      mission?.mode === 'planet-horizon'
        ? clampSceneValue(mission.progress, 0, 1)
        : getPrimordialGenesisProgress(ship, graph)
    const maxStage = PRIMORDIAL_GENESIS_SKY_STAGES.length - 1
    const stageFloat = progress * maxStage
    const idxA = Math.min(maxStage, Math.floor(stageFloat))
    const idxB = Math.min(maxStage, idxA + 1)
    // 24-step SNES hardware Color-Math alpha cadence for authentic 16-bit cosmic time passage
    const blend = idxB > idxA ? Math.round((stageFloat - idxA) * 24) / 24 : 0

    const imgA = backdrops.get(PRIMORDIAL_GENESIS_SKY_STAGES[idxA])
    const imgB = idxB !== idxA ? backdrops.get(PRIMORDIAL_GENESIS_SKY_STAGES[idxB]) : null
    if (idxB + 1 <= maxStage) backdrops.get(PRIMORDIAL_GENESIS_SKY_STAGES[idxB + 1])

    const primaryImg = imgA?.naturalWidth ? imgA : backdrops.get(realm.backdropSrc)
    if (primaryImg?.naturalWidth && primaryImg.naturalHeight) {
      const imgW = primaryImg.naturalWidth
      const imgH = primaryImg.naturalHeight
      const coverScale = Math.max(stageWidth / imgW, stageHeight / imgH)
      // Generous panoramic overscan gives hundreds of pixels of slow parallax travel across Act I
      const drawW = Math.max(stageWidth * 1.44, imgW * coverScale * 1.38)
      const drawH = Math.max(stageHeight * 1.24, imgH * coverScale * 1.24)
      const travelSpanX = Math.max(0, drawW - stageWidth)
      const travelSpanY = Math.max(0, drawH - stageHeight)

      const normY = clampSceneValue(ship.pos[1] / Math.max(1, realm.boundsY * 0.46), -1, 1)
      const driftX = Math.sin(animationTime * 0.08) * Math.min(4, travelSpanX * 0.015)
      const driftY = Math.cos(animationTime * 0.06) * Math.min(3, travelSpanY * 0.025)
      const drawX = clampSceneValue(-progress * travelSpanX + driftX, -travelSpanX, 0)
      const drawY = clampSceneValue(
        -travelSpanY * 0.5 + normY * travelSpanY * 0.46 + driftY,
        -travelSpanY,
        0,
      )

      ctx.save()
      ctx.imageSmoothingEnabled = false
      ctx.globalAlpha = realm.backdropOpacity
      ctx.drawImage(
        primaryImg,
        Math.round(drawX),
        Math.round(drawY),
        Math.round(drawW),
        Math.round(drawH),
      )

      if (imgB?.naturalWidth && blend > 0.01) {
        // Subtle parallax depth lead so the next cosmic epoch slides into alignment as time advances
        const depthLead = (1 - blend) * Math.min(38, travelSpanX * 0.11)
        const drawXB = clampSceneValue(drawX + depthLead, -travelSpanX, 0)
        ctx.globalAlpha = realm.backdropOpacity * blend
        ctx.drawImage(
          imgB,
          Math.round(drawXB),
          Math.round(drawY),
          Math.round(drawW),
          Math.round(drawH),
        )
      }

      const voidFade = clampSceneValue(
        (Math.abs(ship.pos[1]) - realm.boundsY * 0.42) / (realm.boundsY * 0.45),
        0,
        0.38,
      )
      if (voidFade > 0.01) {
        ctx.globalAlpha = 1
        ctx.fillStyle = `rgba(2, 4, 12, ${voidFade.toFixed(3)})`
        ctx.fillRect(0, 0, stageWidth, stageHeight)
      }
      ctx.restore()
    }
  } else {
    let backdropSrc = realm.backdropSrc
    if (shaft) {
      backdropSrc = mission.nodeId.endsWith('/digital-awakening')
        ? '/assets/sprites/timeline/sky-server.webp'
        : '/assets/sprites/timeline/sky-hive.webp'
    } else if (climb) {
      backdropSrc = mission.nodeId.endsWith('/corporate-empire')
        ? '/assets/sprites/timeline/sky-factory.webp'
        : '/assets/sprites/timeline/sky-broken-ring.webp'
    }
    const backdropImg = backdrops.get(backdropSrc)
    if (backdropImg) {
      ctx.fillStyle = 'rgba(3, 5, 13, 0.94)'
      ctx.fillRect(0, 0, stageWidth, stageHeight)
    }
    if (backdropImg?.naturalWidth && backdropImg.naturalHeight) {
      const imgW = backdropImg.naturalWidth
      const imgH = backdropImg.naturalHeight
      const coverScale = Math.max(stageWidth / imgW, stageHeight / imgH)
      const drawW = shaft ? Math.min(coverScale * imgW, stageWidth * 1.2) : imgW * coverScale * 1.07
      const drawH = imgH * coverScale * (shaft ? 1.25 : 1.07)
      const maxPanX = Math.min((drawW - stageWidth) * 0.5, stageWidth * 0.065)
      const maxPanY = Math.min((drawH - stageHeight) * 0.5, stageHeight * (shaft ? 0.16 : 0.055))
      const normX = climb || mission?.mode === 'planet-horizon'
        ? mission.progress * 2 - 1
        : clampSceneValue(ship.pos[0] / Math.max(1, realm.boundsX * 0.75), -1, 1)
      const normY = shaft ? 1 - mission.progress * 2
        : climb ? mission.progress * 2 - 1
        : clampSceneValue(ship.pos[1] / Math.max(1, realm.boundsY * 0.75), -1, 1)
      const driftX = Math.sin(animationTime * 0.08) * Math.min(8, maxPanX * 0.12)
      const driftY = Math.cos(animationTime * 0.06) * Math.min(6, maxPanY * 0.12)
      const panX = clampSceneValue(-normX * maxPanX * 0.86 + driftX, -maxPanX, maxPanX)
      const panY = clampSceneValue(normY * maxPanY * 0.86 + driftY, -maxPanY, maxPanY)

      const focusX = shaft ? 0.5 : ship.currentRealmId === 'alpha-omega-rift' ? 0.1
        : ship.currentRealmId === 'orbital-graveyard' ? 0.22 : 0.78
      const anchorX = 0.5 + (focusX - 0.5) * Math.max(0, 1 - stageWidth / stageHeight)
      const drawX = clampSceneValue((stageWidth - drawW) * anchorX + panX, stageWidth - drawW, 0)
      const drawY = (stageHeight - drawH) * 0.5 + panY

      ctx.save()
      ctx.imageSmoothingEnabled = false
      ctx.globalAlpha = realm.backdropOpacity
      ctx.drawImage(
        backdropImg,
        Math.round(drawX),
        Math.round(drawY),
        Math.round(drawW),
        Math.round(drawH),
      )

      ctx.globalAlpha = 0.3
      ctx.fillStyle = realm.atmosphereTint
      ctx.fillRect(0, 0, stageWidth, stageHeight)
      ctx.globalAlpha = 1

      const voidFade = clampSceneValue(
        (Math.abs(ship.pos[1]) - realm.boundsY * 0.42) / (realm.boundsY * 0.45),
        0,
        0.38,
      )
      if (voidFade > 0.01) {
        ctx.fillStyle = `rgba(2, 4, 12, ${voidFade.toFixed(3)})`
        ctx.fillRect(0, 0, stageWidth, stageHeight)
      }

      ctx.imageSmoothingEnabled = false
      ctx.restore()
    }
  }

  // Crisp Warp Zone arrival flash when entering a new era or alternate timeline
  if (ship.retrocausalJumpFlash > 0.02) {
    const flash = clampSceneValue(ship.retrocausalJumpFlash, 0, 1)
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    const warpGrad = ctx.createRadialGradient(
      stageWidth * 0.5,
      stageHeight * 0.5,
      12,
      stageWidth * 0.5,
      stageHeight * 0.5,
      Math.max(stageWidth, stageHeight) * 0.72,
    )
    warpGrad.addColorStop(0, `rgba(224, 242, 254, ${(flash * 0.28).toFixed(3)})`)
    warpGrad.addColorStop(0.45, `rgba(192, 132, 252, ${(flash * 0.18).toFixed(3)})`)
    warpGrad.addColorStop(1, 'rgba(3, 5, 13, 0)')
    ctx.fillStyle = warpGrad
    ctx.fillRect(0, 0, stageWidth, stageHeight)
    ctx.restore()
  }
}

export function paintPostBigBangGalaxyLife(
  ctx: CanvasRenderingContext2D,
  options: {
    stageWidth: number
    stageHeight: number
    ship: TimelineShipState
    graph?: TimelineSpacetimeGraph | null
    animationTime: number
  },
) {
  const { stageWidth, stageHeight, ship, graph, animationTime } = options
  if (ship.currentRealmId !== 'primordial-seam') return

  // Authentic 12fps frame-stepped SNES animation clock
  const snesTime = Math.floor(animationTime * 12) / 12
  const progress = getPrimordialGenesisProgress(ship, graph)
  // Unclamped continuous parallax scroll so foreground embers & newborn stars travel continuously across Level 1
  const travelPanX = -ship.pos[0] * 0.042
  const travelPanY = ship.pos[1] * 0.042
  const swirlPanX = clampSceneValue((0.5 - progress) * stageWidth * 0.28, -stageWidth * 0.25, stageWidth * 0.25)
  const swirlPanY = clampSceneValue(ship.pos[1] * 0.018, -36, 36)
  const gx = stageWidth * 0.5 + swirlPanX
  const gy = stageHeight * 0.51 + swirlPanY
  const radiusScale = Math.min(stageWidth, stageHeight)

  const emberColors = ['#fff2c4', '#ffb848', '#f86834', '#d85088']
  const starColors = ['#f8f8f8', '#f8e070', '#67e8f9', '#c0d8ff']
  const swirlColors = ['#f8f0c8', '#f8b830', '#48d8f8', '#f85038', '#e888f8']

  ctx.save()
  ctx.imageSmoothingEnabled = false

  // 1. Evolving 16-bit sky layer: hot plasma embers early -> flickering protostars mid -> Cosmic Dawn stars late
  const emberStrength = clampSceneValue(1 - progress / 0.52, 0, 1)
  const emberCount = Math.round(emberStrength * 26)
  for (let i = 0; i < emberCount; i++) {
    const depth = 0.55 + (i % 3) * 0.35
    const sx =
      (((i * 197 + 41) % 997) / 997) * stageWidth +
      travelPanX * depth +
      snesTime * (6 + (i % 4) * 3)
    const sy =
      (((i * 293 + 67) % 991) / 991) * stageHeight +
      travelPanY * depth +
      Math.sin(snesTime * 1.4 + i) * 5
    const x = Math.round(((sx % stageWidth) + stageWidth) % stageWidth)
    const y = Math.round(((sy % stageHeight) + stageHeight) % stageHeight)
    const blink = Math.floor(snesTime * (3 + (i % 3)) + i) % 5
    if (blink === 0) continue
    ctx.globalAlpha = emberStrength * (blink === 2 ? 0.92 : 0.62)
    ctx.fillStyle = emberColors[i % emberColors.length]
    const size = blink === 2 && i % 3 === 0 ? 3 : 2
    ctx.fillRect(x, y, size, size)
  }

  // Newborn stars emerge progressively from t = 0.22 onward, reaching full Cosmic Dawn at t = 1.0
  const starEmergence = clampSceneValue((progress - 0.22) / 0.72, 0, 1)
  const starCount = Math.round(starEmergence * 46)
  ctx.globalAlpha = 1
  for (let i = 0; i < starCount; i++) {
    const depth = 0.4 + (i % 3) * 0.28
    const sx =
      (((i * 173 + 29) % 997) / 997) * stageWidth +
      travelPanX * depth
    const sy =
      (((i * 311 + 83) % 991) / 991) * stageHeight +
      travelPanY * depth
    const x = Math.round(((sx % stageWidth) + stageWidth) % stageWidth)
    const y = Math.round(((sy % stageHeight) + stageHeight) % stageHeight)

    const phase = Math.floor(snesTime * (2.4 + (i % 4) * 0.55) + i * 1.7) % 6
    if (phase === 0) continue

    ctx.fillStyle = starColors[i % starColors.length]
    if ((phase === 3 || phase === 4) && starEmergence > 0.35) {
      const arm = i % 5 === 0 && starEmergence > 0.65 ? 4 : 2
      ctx.fillRect(x - arm, y, arm * 2 + 1, 1)
      ctx.fillRect(x, y - arm, 1, arm * 2 + 1)
      ctx.fillStyle = '#f8f8f8'
      ctx.fillRect(x - 1, y - 1, 3, 3)
    } else if (phase === 2 || phase === 5) {
      ctx.fillRect(x - 1, y, 3, 1)
      ctx.fillRect(x, y - 1, 1, 3)
    } else {
      ctx.fillRect(x, y, 2, 2)
    }
  }

  // 2. Twin-arm proto-galaxy stardust swirl condensing as the cosmos matures (t > 0.32)
  const swirlStrength = clampSceneValue((progress - 0.32) / 0.58, 0, 1)
  if (swirlStrength > 0.02) {
    for (let m = 0; m < 34; m++) {
      const arm = m % 2
      const radialT = (m * 0.029 + snesTime * 0.032) % 1
      const r = (0.055 + radialT * 0.34) * radiusScale
      const theta =
        arm * Math.PI +
        radialT * 4.4 -
        snesTime * (0.38 - radialT * 0.16) +
        (m % 7) * 0.14
      const mx = Math.round(gx + Math.cos(theta) * r * 1.42)
      const my = Math.round(gy + Math.sin(theta) * r * 0.82)
      if (mx < -8 || mx > stageWidth + 8 || my < -8 || my > stageHeight + 8) {
        continue
      }
      const size = radialT < 0.35 ? 3 : 2
      ctx.globalAlpha = Math.sin(radialT * Math.PI) * 0.78 * swirlStrength
      ctx.fillStyle = swirlColors[m % swirlColors.length]
      ctx.fillRect(mx, my, size, size)
      if (m % 4 === 0 && ((Math.floor(snesTime * 4) + m) & 1) === 0) {
        ctx.fillStyle = '#f8f8f8'
        ctx.fillRect(mx - 1, my + 1, size + 2, 1)
        ctx.fillRect(mx + 1, my - 1, 1, size + 2)
      }
    }
  }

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
    spriteId: ReturnType<typeof resolveAmbientAnimatedSpriteId>
    phase: number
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
      14,
      Math.min(ctx.canvas.width, ctx.canvas.height) * (isHorror ? 0.62 : 0.2),
    )
    const rot =
      ent.kind === 'void-tentacle'
        ? Math.sin(animationTime * 0.35 + ent.phase) * 0.14
        : ent.kind === 'leviathan'
          ? Math.sin(animationTime * 0.22 + ent.phase) * 0.08
          : 0
    const alpha =
      ent.parallax < 0.22
        ? 0.22 + ent.parallax
        : isHorror ? 0.8 : 0.62
    drawItems.push({
      parallax: ent.parallax,
      depthZ: projected.depthZ,
      x: projected.x,
      y: projected.y,
      sizePx,
      kind: ent.kind,
      spriteId: resolveAmbientAnimatedSpriteId(ent),
      phase: ent.phase,
      coreColor: ent.coreColor,
      glowColor: ent.glowColor,
      rot,
      alpha,
    })
  }

  // Paint far parallax layers behind closer parallax layers
  drawItems.sort((a, b) => b.depthZ - a.depthZ)
  for (const item of drawItems) {
    ctx.save()
    ctx.translate(Math.round(item.x), Math.round(item.y))
    if (item.rot !== 0) ctx.rotate(item.rot)
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = item.alpha
    const drewAnimated = chrBank.drawAnimatedSprite(
      ctx,
      item.spriteId,
      item.sizePx,
      animationTime,
      item.phase,
    )
    if (!drewAnimated) {
      const sprite = chrBank.decodeBody(item.kind, item.coreColor, item.glowColor)
      ctx.drawImage(
        sprite,
        Math.round(-item.sizePx / 2),
        Math.round(-item.sizePx / 2),
        Math.round(item.sizePx),
        Math.round(item.sizePx),
      )
    }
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
    gateCharge?: number
    tunedInRealm?: number
    totalInRealm?: number
    shardSurgeActive?: boolean
    shieldRatio?: number
    shieldHitFlash?: number
    shieldInvulnActive?: boolean
    speedBoostTimer?: number
    shipScale?: number
    shipAlpha?: number
    shipWarpWake?: number
    projectWorld: (point: Vec3, parallax?: number) => TimelineProjectedWorld
  },
) {
  const {
    ship,
    stageWidth,
    stageHeight,
    animationTime,
    gateCharge = 0,
    tunedInRealm = 0,
    totalInRealm = 0,
    shardSurgeActive = false,
    shieldRatio = 1,
    shieldHitFlash = 0,
    shieldInvulnActive = false,
    speedBoostTimer = 0,
    shipScale = 1,
    shipAlpha = 0.98,
    shipWarpWake = 0,
    projectWorld,
  } = options

  // 1. Inter-Act Warp Zone Gates (with live Act Signal Charge progress ring on Forward Gate)
  for (let i = 0; i < graph.portals.length; i++) {
    const portal = graph.portals[i]
    if (portal.fromRealmId !== ship.currentRealmId) continue
    const projected = projectWorld(portal.pos, 1)
    const dist = Math.hypot(
      portal.pos[0] - ship.pos[0],
      portal.pos[1] - ship.pos[1],
    )

    if (
      !projected.visible ||
      Math.abs(projected.ndcX) > 1.35 ||
      Math.abs(projected.ndcY) > 1.35
    ) {
      continue
    }

    const sizePx = clampSceneValue(
      180 * projected.pixelsPerUnit,
      30,
      200,
    )
    const gateRadius = Math.max(sizePx * 0.58, 26)
    const proximity = clampSceneValue(1 - (dist - 220) / 420, 0, 1)
    const isOvercharged = portal.isForward && gateCharge >= 1
    const px = Math.round(projected.x)
    const py = Math.round(projected.y)

    // Outer dashed Warp Zone containment gate
    ctx.save()
    ctx.translate(px, py)
    ctx.globalCompositeOperation = 'lighter'

    if (proximity > 0.02 || isOvercharged) {
      ctx.fillStyle = isOvercharged ? '#fef08a' : portal.color
      ctx.globalAlpha =
        (isOvercharged ? 0.14 : 0.08) + proximity * 0.14
      ctx.beginPath()
      ctx.arc(0, 0, gateRadius * (1 + proximity * 0.12), 0, Math.PI * 2)
      ctx.fill()
    }

    // Live Act Charge Progress Arc around Forward Warp Gate
    if (portal.isForward && totalInRealm > 0 && gateCharge > 0) {
      ctx.strokeStyle = isOvercharged ? '#fef08a' : '#67e8f9'
      ctx.lineWidth = isOvercharged ? 3 : 2.2
      ctx.globalAlpha = isOvercharged ? 0.95 : 0.78
      ctx.setLineDash([])
      ctx.beginPath()
      ctx.arc(
        0,
        0,
        Math.round(gateRadius + 6),
        -Math.PI * 0.5,
        -Math.PI * 0.5 + Math.PI * 2 * Math.min(1, gateCharge),
      )
      ctx.stroke()
    }

    ctx.rotate(animationTime * (portal.isRetrocausal ? 0.3 : -0.25))
    ctx.strokeStyle = isOvercharged ? '#fef08a' : portal.color
    ctx.lineWidth = proximity > 0.2 || isOvercharged ? 2 : 1.35
    ctx.globalAlpha = 0.58 + proximity * 0.36
    ctx.setLineDash(portal.isRetrocausal ? [6, 4] : [8, 5])
    ctx.beginPath()
    ctx.arc(0, 0, Math.round(gateRadius), 0, Math.PI * 2)
    ctx.stroke()

    // Inner cardinal gate brackets
    ctx.setLineDash([])
    ctx.lineWidth = 1.5
    ctx.globalAlpha = 0.72 + proximity * 0.24
    const innerR = gateRadius * 0.84
    const outerR = gateRadius * 1.12
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2
      ctx.beginPath()
      ctx.moveTo(Math.cos(a) * innerR, Math.sin(a) * innerR)
      ctx.lineTo(Math.cos(a) * outerR, Math.sin(a) * outerR)
      ctx.stroke()
    }
    ctx.restore()

    // Inner rotating animated vortex rift core
    ctx.save()
    ctx.translate(px, py)
    ctx.rotate(animationTime * (portal.isRetrocausal ? -0.45 : 0.35))
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 0.96
    const drewPortal = chrBank.drawAnimatedSprite(
      ctx,
      portal.isRetrocausal ? 'singularity-debris' : 'singularity-vortex',
      sizePx * 0.94,
      animationTime,
      i * 1.37,
      { allowGlitch: false },
    )
    if (!drewPortal) {
      const sprite = chrBank.decodeBody('spiral-rift', portal.color, '#f0abfc')
      ctx.drawImage(
        sprite,
        Math.round(-sizePx / 2),
        Math.round(-sizePx / 2),
        Math.round(sizePx),
        Math.round(sizePx),
      )
    }
    ctx.restore()

    // Visual radial charge arc around Warp Gate + crisp short Act tag (no verbose captions)
    if (portal.isForward && gateCharge > 0) {
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      ctx.strokeStyle = isOvercharged ? '#fde047' : '#67e8f9'
      ctx.lineWidth = isOvercharged ? 2.6 : 2
      ctx.globalAlpha = isOvercharged ? 0.95 : 0.72
      ctx.beginPath()
      ctx.arc(
        px,
        py,
        gateRadius + 5,
        -Math.PI * 0.5,
        -Math.PI * 0.5 + Math.PI * 2 * Math.min(1, gateCharge),
      )
      ctx.stroke()
      ctx.restore()
    }

    ctx.save()
    ctx.textAlign = 'center'
    ctx.font = 'bold 8.5px monospace'
    ctx.fillStyle = isOvercharged ? '#fef08a' : portal.color
    ctx.globalAlpha = 0.82 + proximity * 0.18
    const shortAct = portal.label.split('·')[0]?.trim() || portal.label
    ctx.fillText(
      portal.isForward && !isOvercharged ? `🔒 ${shortAct}` : `◊ ${shortAct}`,
      px,
      Math.round(py + gateRadius + 15),
    )
    ctx.restore()
  }

  // 2. Animated 16-bit Survey Interceptor Vessel (tiny nimble craft dwarfed by colossal worlds!)
  if (shipAlpha > 0.01 && shipScale > 0.02) {
    const isVortex = ship.sceneMode === 'spiral-vortex'
    const cx = Math.round(stageWidth * 0.5)
    const cy = Math.round(stageHeight * (isVortex ? 0.64 : 0.5))
    const shipSize = isVortex ? 42 : 36
    const thrustTime =
      ship.speed > 28 || shipWarpWake > 0.05
        ? animationTime * (ship.speed > 650 || shardSurgeActive || shipWarpWake > 0.1 ? 1.95 : 1.15)
        : 0
    ctx.save()
    ctx.translate(cx, cy)
    if (Math.abs(shipScale - 1) > 0.005) {
      ctx.scale(shipScale, shipScale)
    }

    // Ship Energy Shield Bubble (shimmers softly, flashes rose/gold on impact)
    if (shieldRatio > 0 || shieldHitFlash > 0) {
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      const shieldColor =
        shieldHitFlash > 0.15
          ? '#fb7185'
          : shieldRatio < 0.35
            ? '#f59e0b'
            : '#67e8f9'
      const bubbleR = shipSize * 0.56 + shieldHitFlash * 3
      ctx.strokeStyle = shieldColor
      ctx.lineWidth = shieldHitFlash > 0.15 ? 2.0 : 1.0
      ctx.globalAlpha =
        (shieldHitFlash > 0.15
          ? 0.35 + shieldHitFlash * 0.55
          : shieldInvulnActive
            ? 0.45 + Math.sin(animationTime * 28) * 0.25
            : 0.16 + shieldRatio * 0.14) * Math.min(1, shipAlpha)
      ctx.beginPath()
      ctx.arc(0, 0, Math.round(bubbleR), 0, Math.PI * 2)
      ctx.stroke()
      if (shieldHitFlash > 0.1) {
        ctx.fillStyle = shieldColor
        ctx.globalAlpha = shieldHitFlash * 0.22 * Math.min(1, shipAlpha)
        ctx.fill()
      }
      ctx.restore()
    }

    // Active Speed Power-Up Overdrive aura + slipstream trail (also active during wormhole exit burst)
    if (shardSurgeActive || speedBoostTimer > 0 || shipWarpWake > 0.08) {
      const wakeWeight = shardSurgeActive || speedBoostTimer > 0 ? 1 : Math.min(1, shipWarpWake * 1.25)
      ctx.save()
      ctx.rotate(ship.facingAngle)
      ctx.globalCompositeOperation = 'lighter'
      ctx.strokeStyle = '#fef08a'
      ctx.lineWidth = 1.4
      ctx.globalAlpha = 0.62 * wakeWeight * Math.min(1, shipAlpha)
      ctx.beginPath()
      ctx.moveTo(-9, -5)
      ctx.lineTo(-22 - Math.sin(animationTime * 22) * 5, 0)
      ctx.lineTo(-9, 5)
      ctx.stroke()
      ctx.strokeStyle = '#67e8f9'
      ctx.lineWidth = 1.0
      ctx.globalAlpha = 0.46 * wakeWeight * Math.min(1, shipAlpha)
      ctx.beginPath()
      ctx.arc(0, 0, 13 + Math.sin(animationTime * 16) * 2, 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()
    }
    // Select dynamic multi-angle ship perspective based on flight mode & banking attitude
    let shipSpriteId:
      | 'player-ship'
      | 'player-ship-side'
      | 'player-ship-bank-up'
      | 'player-ship-bank-down'
      | 'player-ship-aft' = 'player-ship'

    if (isVortex) {
      shipSpriteId = 'player-ship-aft'
      ctx.rotate(ship.roll * 0.65)
    } else {
      const vx = ship.vel[0]
      const vy = ship.vel[1]
      const vMag = Math.hypot(vx, vy)
      if (vMag > 45) {
        const climbRatio = vy / vMag
        const goingLeft = Math.cos(ship.facingAngle) < -0.25
        if (Math.abs(climbRatio) < 0.24) {
          shipSpriteId = 'player-ship-side'
        } else if ((climbRatio > 0 && !goingLeft) || (climbRatio < 0 && goingLeft)) {
          shipSpriteId = 'player-ship-bank-up'
        } else {
          shipSpriteId = 'player-ship-bank-down'
        }
        ctx.rotate(ship.facingAngle)
        if (goingLeft) {
          ctx.scale(1, -1)
        }
      } else {
        // Resting cruise silhouette: sleek 3/4 dorsal angle instead of flat overhead stamp
        shipSpriteId = 'player-ship-bank-up'
        ctx.rotate(ship.facingAngle)
        if (Math.cos(ship.facingAngle) < -0.25) {
          ctx.scale(1, -1)
        }
      }
    }

    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = shipAlpha
    const drewShip =
      chrBank.drawAnimatedSprite(ctx, shipSpriteId, shipSize, thrustTime, 0, {
        allowGlitch: false,
      }) ||
      chrBank.drawAnimatedSprite(ctx, 'player-ship', shipSize, thrustTime, 0, {
        allowGlitch: false,
      })
    if (!drewShip) {
      const shipSprite = chrBank.decodeBody('player-ship', '#e0f2fe', '#38bdf8')
      ctx.drawImage(
        shipSprite,
        Math.round(-shipSize / 2),
        Math.round(-shipSize / 2),
        shipSize,
        shipSize,
      )
    }
    ctx.restore()
  }
}

export function paintSpacetimeTreeEdges(
  ctx: CanvasRenderingContext2D,
  chrBank: TimelineChrBank,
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
    ctx.rotate(options.ship.facingAngle)
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 0.98
    const drewMapShip = chrBank.drawAnimatedSprite(
      ctx,
      'player-ship',
      28,
      animationTime,
      0,
      { allowGlitch: false },
    )
    if (!drewMapShip) {
      ctx.rotate(Math.PI * 0.5)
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
    }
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

  // A story destination is a navigable landmark in front of the planetary sky.
  // Keep it at its projected position without filling the entire windshield.
  const chartSprite = resolveNodeAnimatedSpriteId(node)
  // The chart shows the whole world. In orbit we approach its local station.
  const planetary = chartSprite.startsWith('planet-')
  const animatedSpriteId = isMapMode || !planetary ? chartSprite
    : chartSprite === 'planet-terran' ? 'derelict-satellite'
    : chartSprite === 'planet-ice' ? 'derelict-gantry'
    : chartSprite === 'planet-ringed' ? 'derelict-crescent'
    : 'derelict-freighter'
  const shortEdge = Math.min(ctx.canvas.width, ctx.canvas.height)
  const maxPx = isMapMode ? 104 : Math.max(48, shortEdge * (planetary ? 0.17 : 0.24))
  const minPx = isMapMode ? 14 : node.isRedacted ? 22 : 26
  const scaleMult = isMapMode ? (node.isRedacted ? 1.45 : 2.65) : 1.25
  const bodyPx = clampSceneValue(unitPx * scaleMult, minPx, maxPx)
  const orbitPx = clampSceneValue(bodyPx * 1.12, minPx + 4, maxPx * 1.08)

  if (activeAmount > 0.05 || node.isKeyEvent || isMapMode) {
    ctx.save()
    ctx.translate(Math.round(x), Math.round(y))
    ctx.rotate(visual.orbitRotation)
    ctx.globalCompositeOperation = 'lighter'
    const ringAlpha =
      clampSceneValue(
        node.isRedacted ? 0.62 : visual.orbitOpacity * 0.65,
        0.08,
        0.58,
      ) * alphaMultiplier
    ctx.strokeStyle = glowColor
    ctx.globalAlpha = ringAlpha
    ctx.lineWidth = isMapMode ? 1.15 : 1.4
    ctx.setLineDash(isMapMode ? [4, 4] : [10, 12])
    ctx.beginPath()
    ctx.arc(0, 0, Math.round(orbitPx * 0.45), 0, Math.PI * 2)
    ctx.stroke()
    if (!isMapMode && bodyPx > 80) {
      const playable = getStoryPlayableCheckpoint(node)
      ctx.strokeStyle = playable && !isVisited ? '#facc15' : glowColor
      ctx.globalAlpha = playable && !isVisited ? Math.min(0.85, ringAlpha * 1.4) : ringAlpha * 0.52
      ctx.lineWidth = playable && !isVisited ? 1.9 : 1.0
      ctx.setLineDash(playable && !isVisited ? [8, 6] : [4, 14])
      ctx.beginPath()
      ctx.arc(0, 0, Math.round(orbitPx * 0.36), 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.restore()
  }

  ctx.save()
  ctx.translate(Math.round(x), Math.round(y))
  if (animatedSpriteId) {
    // Full-color animated pixel-art celestial body (zero washed-out additive tint)
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = (isVisited ? 0.84 : 1) * alphaMultiplier
    const drewAnimated = chrBank.drawAnimatedSprite(
      ctx,
      animatedSpriteId,
      bodyPx,
      animationTime,
      node.index * 1.13,
      { allowGlitch: !isMapMode },
    )
    if (!drewAnimated) {
      const fallbackSprite = chrBank.decodeBody(
        node.bodyType,
        coreColor,
        glowColor,
      )
      ctx.drawImage(
        fallbackSprite,
        Math.round(-bodyPx / 2),
        Math.round(-bodyPx / 2),
        Math.round(bodyPx),
        Math.round(bodyPx),
      )
    }
  } else {
    const bodySprite = chrBank.decodeBody(node.bodyType, coreColor, glowColor)
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = (isVisited ? 0.78 : 0.98) * alphaMultiplier
    ctx.drawImage(
      bodySprite,
      Math.round(-bodyPx / 2),
      Math.round(-bodyPx / 2),
      Math.round(bodyPx),
      Math.round(bodyPx),
    )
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
      portraitMobile ? 96 : 112,
      (portraitMobile ? 0.42 : 0.48) *
        starScale *
        getTimelineStarHitScale(index, isKeyEvent),
    ),
  )
}

export function projectTimelineSceneNodes(options: {
  graph: TimelineSpacetimeGraph
  ship: TimelineShipState
  timelineStarTargets: Array<{ x: number; y: number; z: number; scale: number }>
  viewMode: TimelineViewMode
  portraitMobile: boolean
  ambientPitch: number
  ambientYaw: number
  mapOrbitX: number
  mapOrbitY: number
  projectWorld: (pt: Vec3, parallax?: number) => TimelineProjectedWorld
}) {
  const {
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
  } = options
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
  const screenPositions: Array<{
    index: number
    x: number
    y: number
    size: number
    visible: boolean
    eraKey: string
    isKeyEvent: boolean
  }> = []

  for (let index = 0; index < graph.nodes.length; index++) {
    const node = graph.nodes[index]
    const star = timelineStarTargets[index]
    if (!node || !star) continue

    if (viewMode === 'travel' && node.realmId !== ship.currentRealmId) {
      screenPositions.push({
        index,
        x: -200,
        y: -200,
        size: 0,
        visible: false,
        eraKey: node.eraKey,
        isKeyEvent: node.isKeyEvent,
      })
      continue
    }

    const projected = projectWorld(
      rotateMapPoint([star.x, star.y, star.z]),
      1,
    )
    projectedByIndex.set(index, projected)
    const inFrame =
      projected.visible &&
      Math.abs(projected.ndcX) <= 1.35 &&
      Math.abs(projected.ndcY) <= 1.35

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

  const nearestTarget = timelineStarTargets[ship.nearestNodeIndex]
  const mapShipPoint =
    viewMode === 'map' && nearestTarget
      ? projectWorld(
          rotateMapPoint([nearestTarget.x, nearestTarget.y, nearestTarget.z]),
        )
      : null

  return {
    rotateMapPoint,
    projectedByIndex,
    projectedStars,
    screenPositions,
    mapShipPoint,
  }
}
