import {
  type PortalChrFaultSettings,
  defaultPortalChrFaultSettings,
  portalChrTileRows as tilesDown,
} from './homeIntroChrSettings'
import layout from './homeIntroSpriteLayout.json'

const { logoWidth, logoHeight, particleSize: tileSize, frames, colors } = layout
const tilesAcross = logoWidth / tileSize
const tileBytes = tileSize * Math.log2(colors)
const logoBytes = tilesAcross * tilesDown * tileBytes
const fragmentBytes = frames * tileBytes
const paletteBytes = colors * 4
const frameBytes = paletteBytes + logoBytes + fragmentBytes

function applyFault(
  clean: Uint8Array,
  vram: Uint8Array,
  fragments: Uint8Array,
  tick: number,
  settings: PortalChrFaultSettings,
  custom: boolean,
) {
  const rowBytes = tilesAcross * tileBytes
  const firstRow = 3 + ((tick * 5) % (tilesDown - 7))
  const pin = tileBytes << (tick % 4)
  const fault = tick % 3

  if (fault !== 2 || custom) {
    const start =
      Math.min(firstRow, tilesDown - settings.addressRows) * rowBytes
    const end = start + settings.addressRows * rowBytes
    for (let address = start; address < end; address++) {
      const shorted = fault === 0 ? address & ~pin : address | pin
      // The address bus can select unused space beyond the populated tiles.
      vram[address] = clean[shorted] ?? 0
    }
  }

  if (fault === 2 || custom) {
    const start =
      Math.min(firstRow, tilesDown - settings.bitplaneRows) * rowBytes
    const end = start + settings.bitplaneRows * rowBytes
    const plane = (tick % 4) * tileSize
    const mask = tick % 2 ? 0xff : 0x7e
    for (let address = start; address < end; address += tileBytes) {
      for (let row = 0; row < tileSize; row += 2) {
        vram[address + plane + row] ^= mask
      }
    }
  }

  // The small sprites have their own writable tile bank. Each write changes a
  // real color plane before the compositor reads out the fragment's pixels.
  if (settings.bitplaneRows === 0) return
  const rowsPerFragment = Math.max(
    1,
    Math.round((settings.bitplaneRows * tileSize) / tilesDown),
  )
  for (let tile = 0; tile < fragments.length / tileBytes; tile++) {
    const plane = ((tick + tile) % 4) * tileSize
    const row = (tick + tile * 3) % tileSize
    for (let offset = 0; offset < rowsPerFragment; offset++) {
      const address = tile * tileBytes + plane + ((row + offset) % tileSize)
      fragments[address] ^= 0xf0 >> (tile % 3)
    }
  }
}

function decodeTiles(
  vram: Uint8Array,
  palette: Uint32Array,
  image: ImageData,
  output: Uint32Array,
) {
  const stride = image.width
  const columns = stride / tileSize
  for (let tile = 0; tile < vram.length / tileBytes; tile++) {
    const tileAddress = tile * tileBytes
    const top = Math.floor(tile / columns) * tileSize
    const left = (tile % columns) * tileSize
    for (let row = 0; row < tileSize; row++) {
      const plane0 = vram[tileAddress + row]
      const plane1 = vram[tileAddress + tileSize + row]
      const plane2 = vram[tileAddress + tileSize * 2 + row]
      const plane3 = vram[tileAddress + tileSize * 3 + row]
      const destination = (top + row) * stride + left
      for (let x = 0; x < tileSize; x++) {
        const shift = tileSize - 1 - x
        const index =
          ((plane0 >> shift) & 1) |
          (((plane1 >> shift) & 1) << 1) |
          (((plane2 >> shift) & 1) << 2) |
          (((plane3 >> shift) & 1) << 3)
        output[destination + x] = palette[index]
      }
    }
  }
}

function createSurface(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Could not initialize the portal CHR surface.')
  const image = context.createImageData(width, height)
  return { canvas, context, image, output: new Uint32Array(image.data.buffer) }
}

export function createPortalChr(pack: ArrayBuffer) {
  if (pack.byteLength !== frameBytes * frames) {
    throw new Error('Portal CHR pack does not match the sprite layout.')
  }

  const bytes = new Uint8Array(pack)
  const logo = createSurface(logoWidth, logoHeight)
  const fragments = createSurface(
    layout.columns * tileSize,
    layout.rows * tileSize,
  )
  const logoVram = new Uint8Array(logoBytes)
  const fragmentVram = new Uint8Array(fragmentBytes)
  let displayedFrame = -1
  let displayedTick: number | null = null
  let displayedSettings: PortalChrFaultSettings | undefined

  return {
    logo: logo.canvas,
    fragments: fragments.canvas,
    render(
      frame: number,
      faultTick: number | null,
      settings: PortalChrFaultSettings,
    ) {
      if (
        frame === displayedFrame &&
        faultTick === displayedTick &&
        settings === displayedSettings
      )
        return
      const offset = frame * frameBytes
      const palette = new Uint32Array(pack, offset, colors)
      const start = offset + paletteBytes
      const clean = bytes.subarray(start, start + logoBytes)
      logoVram.set(clean)
      fragmentVram.set(
        bytes.subarray(start + logoBytes, start + logoBytes + fragmentBytes),
      )
      const custom =
        settings.addressRows !== defaultPortalChrFaultSettings.addressRows ||
        settings.bitplaneRows !== defaultPortalChrFaultSettings.bitplaneRows
      if (faultTick !== null || custom) {
        applyFault(
          clean,
          logoVram,
          fragmentVram,
          faultTick ?? 0,
          settings,
          custom,
        )
      }

      decodeTiles(logoVram, palette, logo.image, logo.output)
      decodeTiles(fragmentVram, palette, fragments.image, fragments.output)
      logo.context.putImageData(logo.image, 0, 0)
      fragments.context.putImageData(fragments.image, 0, 0)
      displayedFrame = frame
      displayedTick = faultTick
      displayedSettings = settings
    },
  }
}
