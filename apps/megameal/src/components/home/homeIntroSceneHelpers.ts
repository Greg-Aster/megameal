import type { createPortalChr } from './homeIntroChr'
import type { PortalChrFaultSettings } from './homeIntroChrSettings'
import {
  type PortalView,
  getPortalScreenRect,
  portalOrbitStep,
} from './homeIntroEnvironmentHelpers'
import type { createScreenReadouts } from './homeIntroScreenTextTextures'
import { homeIntroScreens } from './homeIntroScreens'
import layout from './homeIntroSpriteLayout.json'

type PortalArtwork = ReturnType<typeof createPortalChr>
type ScreenMedia =
  | HTMLVideoElement
  | HTMLImageElement
  | HTMLCanvasElement
  | undefined

type CarouselFrame = {
  width: number
  height: number
  reveal: number
  selectedIndex: number
  tick: number | null
  faultSettings: PortalChrFaultSettings
  view: PortalView
  activeScreenIndex: number
  hoverBlend: number
  elapsed: number
  readouts: ReturnType<typeof createScreenReadouts>
  video: HTMLVideoElement | null
  screenMedia: (index: number) => ScreenMedia
  paintParticles?: (foreground: boolean) => void
}

function paintTentacle(
  ctx: CanvasRenderingContext2D,
  chr: PortalArtwork,
  scene: CarouselFrame,
) {
  const { selectedIndex, reveal, tick, faultSettings } = scene
  const { width, height, frames } = layout.tentacle
  const rotation = selectedIndex * portalOrbitStep - scene.view.yaw
  const step = Math.round((rotation * frames) / (2 * Math.PI))
  const frame = ((step % frames) + frames) % frames
  chr.tentacle.render(frame, tick, faultSettings)

  const displayWidth = Math.min(scene.width * 0.57, scene.height * 0.68)
  const scale = displayWidth / width
  const rise = reveal * scene.height * 0.9
  const travel = Math.max(0, selectedIndex) * scene.height * 0.105
  const top = scene.height * (1 - scene.view.y * 0.025) - rise - travel

  ctx.globalAlpha = Math.min(1, reveal * 4)
  // Rows along the shaft twist at different angles as the carousel moves.
  for (let row = 0; row < height; row += layout.particleSize) {
    const fraction = row / height
    const twist = rotation + fraction * Math.PI * 2
    const bend = Math.sin(twist) * Math.sin(fraction * Math.PI)
    const bandWidth = displayWidth * (0.9 + 0.1 * Math.cos(twist))
    const left =
      scene.width * (0.5 + scene.view.x * 0.025) -
      bandWidth / 2 +
      bend * displayWidth * 0.075
    const y = Math.round(top + row * scale)
    const nextY = Math.round(top + (row + layout.particleSize) * scale)
    ctx.drawImage(
      chr.tentacle.canvas,
      0,
      row,
      width,
      layout.particleSize,
      Math.round(left),
      y,
      Math.round(bandWidth),
      nextY - y,
    )
  }
  ctx.globalAlpha = 1
}

function paintMedia(
  ctx: CanvasRenderingContext2D,
  media: ScreenMedia,
  x: number,
  y: number,
  width: number,
  height: number,
  surfaceAspect: number,
) {
  if (!media) return
  const [sourceWidth, sourceHeight] =
    media instanceof HTMLVideoElement
      ? [media.videoWidth, media.videoHeight]
      : media instanceof HTMLImageElement
        ? [media.naturalWidth, media.naturalHeight]
        : [media.width, media.height]
  if (!sourceWidth || !sourceHeight) return

  // Compute cover crop in the un-foreshortened screen plane so the media
  // compresses horizontally in perspective along with the bezel sprite.
  const scale = Math.max(surfaceAspect / sourceWidth, 1 / sourceHeight)
  const cropWidth = surfaceAspect / scale
  const cropHeight = 1 / scale
  ctx.imageSmoothingEnabled = true
  ctx.drawImage(
    media,
    (sourceWidth - cropWidth) / 2,
    (sourceHeight - cropHeight) / 2,
    cropWidth,
    cropHeight,
    x,
    y,
    width,
    height,
  )
  ctx.imageSmoothingEnabled = false
}

function paintScreen(
  ctx: CanvasRenderingContext2D,
  bezel: HTMLCanvasElement,
  scene: CarouselFrame,
  index: number,
  rect: NonNullable<ReturnType<typeof getPortalScreenRect>>,
) {
  const { width: bezelWidth, height: bezelHeight, inset } = layout.screen
  const frameWidth = rect.portrait ? bezelHeight : bezelWidth
  const frameHeight = rect.portrait ? bezelWidth : bezelHeight
  const insetX = (rect.width * inset) / frameWidth
  const insetY = (rect.height * inset) / frameHeight
  const mediaWidth = rect.width - insetX * 2
  const mediaHeight = rect.height - insetY * 2
  const surfaceAspect = (frameWidth - inset * 2) / (frameHeight - inset * 2)
  const hover =
    index === scene.activeScreenIndex && !rect.portrait ? scene.hoverBlend : 0

  ctx.save()
  ctx.translate(rect.x, rect.y - (rect.skew * rect.width) / 2)
  ctx.transform(1, rect.skew, 0, 1, 0, 0)
  const focusScale = 1 + hover * 0.028
  ctx.translate(
    ((1 - focusScale) * rect.width) / 2,
    ((1 - focusScale) * rect.height) / 2,
  )
  ctx.scale(focusScale, focusScale)

  const opacity =
    Math.min(1, scene.reveal * 6) * (0.48 + (rect.depth + 1) * 0.26)
  ctx.globalAlpha = opacity
  ctx.fillStyle = '#131521'
  ctx.fillRect(insetX, insetY, mediaWidth, mediaHeight)
  ctx.globalAlpha = opacity * (0.86 + 0.14 * hover)
  paintMedia(
    ctx,
    scene.screenMedia(index),
    insetX,
    insetY,
    mediaWidth,
    mediaHeight,
    surfaceAspect,
  )
  if (scene.video && hover > 0) {
    ctx.globalAlpha = opacity * hover
    paintMedia(
      ctx,
      scene.video,
      insetX,
      insetY,
      mediaWidth,
      mediaHeight,
      surfaceAspect,
    )
  }

  if (hover < 0.995) {
    const title = scene.readouts.label(index, rect.portrait)
    ctx.globalAlpha = opacity * (1 - hover) * 0.88
    if (title) ctx.drawImage(title, insetX, insetY, mediaWidth, mediaHeight)
  }
  if (hover > 0.34) {
    const ticker = scene.readouts.ticker(index)
    if (ticker) {
      const tickerOffset = ((scene.elapsed * 0.08) % 1) * mediaHeight
      ctx.save()
      ctx.beginPath()
      ctx.rect(insetX, insetY, mediaWidth, mediaHeight)
      ctx.clip()
      ctx.globalAlpha = opacity * ((hover - 0.34) / 0.66) * 0.92
      ctx.drawImage(
        ticker,
        insetX,
        insetY - tickerOffset,
        mediaWidth,
        mediaHeight,
      )
      ctx.drawImage(
        ticker,
        insetX,
        insetY + mediaHeight - tickerOffset,
        mediaWidth,
        mediaHeight,
      )
      ctx.restore()
    }
  }

  ctx.globalAlpha = opacity
  if (rect.portrait) {
    ctx.translate(rect.width, 0)
    ctx.rotate(Math.PI / 2)
    ctx.drawImage(bezel, 0, 0, rect.height, rect.width)
  } else {
    ctx.drawImage(bezel, 0, 0, rect.width, rect.height)
  }
  ctx.restore()
}

export function paintPortalCarousel(
  context: CanvasRenderingContext2D,
  chr: PortalArtwork,
  scene: CarouselFrame,
) {
  const { width, height, selectedIndex } = scene
  chr.screen.render(0, scene.tick, scene.faultSettings)
  const projected = homeIntroScreens
    .flatMap((_, index) => {
      const rect = getPortalScreenRect(
        width,
        height,
        index - selectedIndex,
        scene.view,
      )
      return rect ? [{ rect, index }] : []
    })
    .sort((a, b) => a.rect.depth - b.rect.depth)
  for (const { rect, index } of projected) {
    if (rect.depth < 0)
      paintScreen(context, chr.screen.canvas, scene, index, rect)
  }
  scene.paintParticles?.(false)
  paintTentacle(context, chr, scene)
  scene.paintParticles?.(true)
  for (const { rect, index } of projected) {
    if (rect.depth >= 0)
      paintScreen(context, chr.screen.canvas, scene, index, rect)
  }
}
