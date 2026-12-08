<script lang="ts">
import { afterUpdate, onMount } from 'svelte'
import { url } from '../../utils/url-utils'
import { createPortalChr } from './homeIntroChr'
import {
  defaultPortalChrFaultSettings,
  portalChrFaultSettings,
} from './homeIntroChrSettings'
import {
  type PortalView,
  getPortalScreenRect,
  portalOrbitStep,
} from './homeIntroEnvironmentHelpers'
import { paintPortalCarousel } from './homeIntroSceneHelpers'
import { createScreenReadouts } from './homeIntroScreenTextTextures'
import { createHomeIntroScreenVideoPlayback } from './homeIntroScreenVideoPlayback'
import { homeIntroScreens } from './homeIntroScreens'
import layout from './homeIntroSpriteLayout.json'

export let reveal = 0
export let visible = true
export let selectedIndex: number
export let activeScreenIndex: number
export let playPreview = false
export let view: PortalView
export let onSettled: () => void

const fallDuration = 2.05
const playbackRate = 0.25
const spriteFps = 12
const faultFps = 4
const maxStageEdge = 512
const frameInterval = 1000 / 30
const column = Array.from({ length: 96 }, (_, index) => ({
  angle: index * 2.399963229728653,
  radius: 0.55 + ((index * 17) % 10) * 0.068,
  orbitSpeed: (index % 2 === 0 ? 1 : -1) * (0.32 + (index % 5) * 0.09),
  y: index / 96,
  size: 1.2 + (index % 5) * 0.5,
  cell: (index * 7) % layout.frames,
}))
const stills = new Map<number, HTMLImageElement>()
const video = createHomeIntroScreenVideoPlayback()
const readouts = createScreenReadouts()
const rings = [
  { count: 72, radius: 0.77, tilt: -0.53, flatten: 0.45, speed: 0.85 },
  { count: 68, radius: 0.87, tilt: 0.35, flatten: 0.53, speed: -0.68 },
  { count: 64, radius: 0.96, tilt: 1.02, flatten: 0.34, speed: 0.58 },
].map((ring, index) => ({
  ...ring,
  cosTilt: Math.cos(ring.tilt),
  sinTilt: Math.sin(ring.tilt),
  fragments: Array.from({ length: ring.count }, (_, i) => {
    const angle = (i * 2 * Math.PI) / ring.count + index
    return {
      cos: Math.cos(angle),
      sin: Math.sin(angle),
      distance: 0.92 + (i % 7) * 0.025,
      frame: (i * 7 + index * 5) % layout.frames,
      size: 2 + (i % 5) * 0.8,
      x: 0,
      y: 0,
      depth: 0,
    }
  }),
}))

let canvas: HTMLCanvasElement
let context: CanvasRenderingContext2D | null = null
let chr: ReturnType<typeof createPortalChr> | undefined
let faultSettings = defaultPortalChrFaultSettings
let reduced = false
let settled = false
let stageWidth = 1
let stageHeight = 1
let frame = 0
let started: number | undefined
let lastPaint = -Infinity
let hoverBlend = 0
let mediaLifecycle: AbortSignal | undefined

function settle() {
  if (settled) return
  settled = true
  onSettled()
}

function drawSprite(
  ctx: CanvasRenderingContext2D,
  sheet: CanvasImageSource,
  index: number,
  cellWidth: number,
  cellHeight: number,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  ctx.drawImage(
    sheet,
    (index % layout.columns) * cellWidth,
    Math.floor(index / layout.columns) * cellHeight,
    cellWidth,
    cellHeight,
    Math.round(x - width / 2),
    Math.round(y - height / 2),
    Math.max(1, Math.round(width)),
    Math.max(1, Math.round(height)),
  )
}

function positionFragments(
  x: number,
  y: number,
  span: number,
  elapsed: number,
) {
  for (const ring of rings) {
    const rotation = elapsed * ring.speed
    const cos = Math.cos(rotation)
    const sin = Math.sin(rotation)
    for (const piece of ring.fragments) {
      const orbitX = piece.cos * cos - piece.sin * sin
      const orbitY = piece.sin * cos + piece.cos * sin
      const radius = span * ring.radius * piece.distance
      const horizontal = orbitX * radius
      const vertical = orbitY * radius * ring.flatten
      piece.x = x + horizontal * ring.cosTilt - vertical * ring.sinTilt
      piece.y = y + horizontal * ring.sinTilt + vertical * ring.cosTilt
      piece.depth = orbitY
    }
  }
}

function paintFragments(
  ctx: CanvasRenderingContext2D,
  foreground: boolean,
  opacity: number,
) {
  if (!chr) return
  ctx.globalAlpha = (foreground ? 1 : 0.58) * opacity
  for (const ring of rings) {
    for (const piece of ring.fragments) {
      if (piece.depth >= 0 !== foreground) continue
      const size = piece.size * (1 + piece.depth * 0.28)
      drawSprite(
        ctx,
        chr.fragments,
        piece.frame,
        layout.particleSize,
        layout.particleSize,
        piece.x,
        piece.y,
        size,
        size,
      )
    }
  }
  ctx.globalAlpha = 1
}

function paintParticleColumn(
  ctx: CanvasRenderingContext2D,
  elapsed: number,
  foreground: boolean,
) {
  if (!chr) return
  const center = stageWidth * (0.5 + view.x * 0.025)
  const spread = Math.min(stageWidth * 0.22, stageHeight * 0.29)
  const columnRotation = selectedIndex * portalOrbitStep - view.yaw
  ctx.globalAlpha = foreground ? 0.84 : 0.44
  for (const [index, piece] of column.entries()) {
    const travel =
      piece.y - elapsed * (0.08 + (index % 4) * 0.015) - selectedIndex * 0.08
    const y = (travel - Math.floor(travel)) * stageHeight
    const orbitAngle =
      piece.angle +
      columnRotation * 0.7 +
      elapsed * piece.orbitSpeed +
      (y / Math.max(1, stageHeight)) * 1.4
    const depth = Math.sin(orbitAngle)
    if (depth >= 0 !== foreground) continue
    const x = center + Math.cos(orbitAngle) * spread * piece.radius
    const size = piece.size * (1 + depth * 0.28)
    drawSprite(
      ctx,
      chr.fragments,
      piece.cell,
      layout.particleSize,
      layout.particleSize,
      x,
      y,
      size,
      size,
    )
  }
  ctx.globalAlpha = 1
}

function loadStills(index: number, signal: AbortSignal) {
  for (
    let position = Math.max(0, index - 2);
    position <= Math.min(index + 2, homeIntroScreens.length - 1);
    position++
  ) {
    const screen = homeIntroScreens[position]
    const src = screen.previewStillSrc ?? screen.stillSrc
    if (!src || stills.has(position)) continue
    const image = new Image()
    stills.set(position, image)
    image.addEventListener('load', () => syncPainting(visible), {
      once: true,
      signal,
    })
    image.addEventListener(
      'error',
      () => console.error('Could not load the portal screen still:', src),
      { once: true, signal },
    )
    image.src = src
  }
}

function paint(now: number) {
  if (!context || !chr) return
  started ??= now
  const width = stageWidth
  const height = stageHeight
  const realElapsed = reduced ? 0 : (now - started) / 1000
  const delta = Math.min(0.05, (now - lastPaint) / 1000)
  const hoverTarget = !reduced && playPreview ? 1 : 0
  hoverBlend += (hoverTarget - hoverBlend) * (1 - Math.exp(-delta * 8))
  const elapsed = reduced ? fallDuration : realElapsed * playbackRate
  const fall = reduced ? 1 : Math.min(1, realElapsed / fallDuration)
  const impact = Math.max(0, realElapsed - fallDuration)
  const bounce =
    impact < 0.34
      ? Math.sin((impact / 0.34) * Math.PI) * (1 - impact / 0.34)
      : 0
  const x = width / 2
  const landingY = height * (0.5 - reveal * 0.25)
  const span = Math.min(width * 0.78, height * 0.62)
  const logoWidth = span * (1 + (1 - fall) * 0.38)
  const startY = -logoWidth * 0.27
  const y = startY + (landingY - startY) * fall ** 2 - bounce * height * 0.07
  const sprite = reduced ? 0 : Math.floor(elapsed * spriteFps) % layout.frames

  const faultTick = reduced ? null : Math.floor(realElapsed * faultFps)
  chr.logo.render(sprite, faultTick, faultSettings)

  context.clearRect(0, 0, width, height)
  if (reveal > 0) {
    paintPortalCarousel(context, chr, {
      width,
      height,
      reveal,
      selectedIndex,
      tick: faultTick,
      faultSettings,
      view,
      hoverBlend,
      elapsed: realElapsed,
      activeScreenIndex,
      readouts,
      video: video.frame,
      screenMedia: index =>
        stills.get(index) ?? (index === 0 ? chr?.logo.canvas : undefined),
      paintParticles: foreground =>
        paintParticleColumn(context, realElapsed, foreground),
    })
  } else {
    paintParticleColumn(context, realElapsed, false)
    paintParticleColumn(context, realElapsed, true)
  }

  const logoOpacity = 1 - Math.min(1, reveal / 0.68)
  if (logoOpacity > 0) {
    drawLogo(
      context,
      x,
      y,
      landingY,
      span,
      elapsed,
      logoWidth,
      bounce,
      logoOpacity,
    )
  }
  if (fall === 1) settle()
}

function drawLogo(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  landingY: number,
  span: number,
  elapsed: number,
  logoWidth: number,
  bounce: number,
  opacity: number,
) {
  if (!chr) return
  positionFragments(x, landingY + (y - landingY) * 0.3, span, elapsed)
  paintFragments(ctx, false, opacity)
  ctx.globalAlpha = opacity
  drawSprite(
    ctx,
    chr.logo.canvas,
    0,
    layout.logoWidth,
    layout.logoHeight,
    x,
    y,
    logoWidth,
    (logoWidth / 2) * (1 - bounce * 0.1),
  )
  paintFragments(ctx, true, opacity)
}

function tick(now: number) {
  frame = 0
  if (!visible || !chr) return
  if (now - lastPaint >= frameInterval - 1 || reduced) {
    paint(now)
    lastPaint = now
  }
  if (!reduced) frame = requestAnimationFrame(tick)
}

function syncPainting(show: boolean) {
  if (!context) return
  if (!show) {
    cancelAnimationFrame(frame)
    frame = 0
    if (chr) settle()
  } else if (chr && !frame) {
    frame = requestAnimationFrame(tick)
  }
}

afterUpdate(() => syncPainting(visible))
$: if (mediaLifecycle && visible && reveal > 0)
  loadStills(activeScreenIndex, mediaLifecycle)
$: if (mediaLifecycle) {
  const frameInView = getPortalScreenRect(
    stageWidth,
    stageHeight,
    activeScreenIndex - selectedIndex,
    view,
  )
  video.sync(
    visible && !reduced && reveal > 0.08 && frameInView
      ? homeIntroScreens[activeScreenIndex].videoSrc
      : '',
    playPreview,
  )
}

async function loadChr(signal: AbortSignal) {
  try {
    const response = await fetch(url('/assets/sprites/portal-scene.chrpack'), {
      signal,
    })
    if (!response.ok || !response.body) {
      throw new Error(`Portal CHR pack returned HTTP ${response.status}.`)
    }
    const stream = response.body.pipeThrough(new DecompressionStream('gzip'))
    const pack = await new Response(stream).arrayBuffer()
    if (signal.aborted) return
    chr = createPortalChr(pack)
    syncPainting(visible)
  } catch (error) {
    if (signal.aborted) return
    console.error('The homepage portal CHR pack could not be loaded.', error)
    settle()
  }
}

onMount(() => {
  context = canvas.getContext('2d', { alpha: true })
  if (!context) {
    console.error('The homepage sprite layer could not initialize Canvas 2D.')
    settle()
    return
  }

  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const updateMotion = () => {
    reduced = motion.matches
    syncPainting(visible)
  }
  updateMotion()
  motion.addEventListener('change', updateMotion)

  const sizeCanvas = () => {
    const { width, height } = canvas.getBoundingClientRect()
    const scale = Math.min(1, maxStageEdge / Math.max(width, height, 1))
    stageWidth = Math.max(1, Math.round(width * scale))
    stageHeight = Math.max(1, Math.round(height * scale))
    const ratio = layout.canvasPixelRatio
    canvas.width = stageWidth * ratio
    canvas.height = stageHeight * ratio
    if (context) {
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
      context.imageSmoothingEnabled = false
    }
    syncPainting(visible)
  }
  sizeCanvas()
  const resize = new ResizeObserver(sizeCanvas)
  resize.observe(canvas)

  const lifecycle = new AbortController()
  const { signal } = lifecycle
  mediaLifecycle = signal
  const unsubscribeFaults = portalChrFaultSettings.subscribe(settings => {
    faultSettings = settings
    syncPainting(visible)
  })
  void loadChr(signal)
  return () => {
    lifecycle.abort()
    video.release()
    stills.clear()
    readouts.clear()
    unsubscribeFaults()
    resize.disconnect()
    motion.removeEventListener('change', updateMotion)
    cancelAnimationFrame(frame)
  }
})
</script>

<canvas
  bind:this={canvas}
  class="portal-sprites"
  class:is-hidden={!visible}
  aria-hidden="true"
></canvas>

<style>
  canvas.portal-sprites {
    position: absolute;
    inset: 0;
    z-index: 2;
    width: 100%;
    height: 100%;
    pointer-events: none;
    image-rendering: pixelated;
  }

  .is-hidden {
    visibility: hidden;
  }
</style>
