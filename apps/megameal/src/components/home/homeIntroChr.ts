import {
  type PortalChrFaultSettings,
  defaultPortalChrFaultSettings,
  portalChrTileRows,
} from './homeIntroChrSettings'
import layout from './homeIntroSpriteLayout.json'

const { logoWidth, logoHeight, particleSize: tileSize, frames, colors } = layout
const tileBytes = tileSize * Math.log2(colors)
const fragmentBytes = frames * tileBytes
const paletteBytes = colors * 4
const bytesForTiles = (width: number, height: number) =>
  (width / tileSize) * (height / tileSize) * tileBytes

function applyTileFault(
  clean: Uint8Array,
  vram: Uint8Array,
  columns: number,
  rows: number,
  tick: number,
  settings: PortalChrFaultSettings,
  custom: boolean,
) {
  const rowBytes = columns * tileBytes
  const firstRow = 3 + ((tick * 5) % Math.max(1, rows - 7))
  const pin = tileBytes << (tick % 4)
  const fault = tick % 3
  const addressRows = Math.round(
    (settings.addressRows * rows) / portalChrTileRows,
  )
  const bitplaneRows = Math.round(
    (settings.bitplaneRows * rows) / portalChrTileRows,
  )

  if (fault !== 2 || custom) {
    const start = Math.min(firstRow, rows - addressRows) * rowBytes
    const end = start + addressRows * rowBytes
    for (let address = start; address < end; address++) {
      const shorted = fault === 0 ? address & ~pin : address | pin
      // The address bus can select unused space beyond the populated tiles.
      vram[address] = clean[shorted] ?? 0
    }
  }

  if (fault === 2 || custom) {
    const start = Math.min(firstRow, rows - bitplaneRows) * rowBytes
    const end = start + bitplaneRows * rowBytes
    const plane = (tick % 4) * tileSize
    const mask = tick % 2 ? 0xff : 0x7e
    for (let address = start; address < end; address += tileBytes) {
      for (let row = 0; row < tileSize; row += 2) {
        vram[address + plane + row] ^= mask
      }
    }
  }
}

function applyFragmentFault(
  fragments: Uint8Array,
  tick: number,
  bitplaneRows: number,
) {
  // The small sprites have their own writable tile bank. Each write changes a
  // real color plane before the compositor reads out the fragment's pixels.
  if (bitplaneRows === 0) return
  const rowsPerFragment = Math.max(
    1,
    Math.round((bitplaneRows * tileSize) / portalChrTileRows),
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
  const bytes = new Uint8Array(pack)
  const fragments = createSurface(
    layout.columns * tileSize,
    layout.rows * tileSize,
  )
  const fragmentVram = new Uint8Array(fragmentBytes)
  let nextOffset = 0

  function createBank(
    width: number,
    height: number,
    frameCount: number,
    hasFragments = false,
  ) {
    const surface = createSurface(width, height)
    const tileByteCount = bytesForTiles(width, height)
    const frameBytes =
      paletteBytes + tileByteCount + (hasFragments ? fragmentBytes : 0)
    const bankOffset = nextOffset
    nextOffset += frameBytes * frameCount
    const vram = new Uint8Array(tileByteCount)
    let displayedFrame = -1
    let displayedTick: number | null = null
    let displayedSettings: PortalChrFaultSettings | undefined

    return {
      canvas: surface.canvas,
      render(
        frame: number,
        faultTick: number | null,
        settings: PortalChrFaultSettings,
      ) {
        if (
          frame === displayedFrame &&
          faultTick === displayedTick &&
          settings === displayedSettings
        ) {
          return
        }
        const offset = bankOffset + frame * frameBytes
        const palette = new Uint32Array(pack, offset, colors)
        const start = offset + paletteBytes
        const clean = bytes.subarray(start, start + tileByteCount)
        vram.set(clean)
        const custom =
          settings.addressRows !== defaultPortalChrFaultSettings.addressRows ||
          settings.bitplaneRows !== defaultPortalChrFaultSettings.bitplaneRows
        const corrupt = faultTick !== null || custom

        if (corrupt) {
          applyTileFault(
            clean,
            vram,
            width / tileSize,
            height / tileSize,
            faultTick ?? 0,
            settings,
            custom,
          )
        }
        decodeTiles(vram, palette, surface.image, surface.output)
        surface.context.putImageData(surface.image, 0, 0)

        if (hasFragments) {
          const fragmentOffset = start + tileByteCount
          fragmentVram.set(
            bytes.subarray(fragmentOffset, fragmentOffset + fragmentBytes),
          )
          if (corrupt)
            applyFragmentFault(
              fragmentVram,
              faultTick ?? 0,
              settings.bitplaneRows,
            )
          decodeTiles(fragmentVram, palette, fragments.image, fragments.output)
          fragments.context.putImageData(fragments.image, 0, 0)
        }

        displayedFrame = frame
        displayedTick = faultTick
        displayedSettings = settings
      },
    }
  }

  const logo = createBank(logoWidth, logoHeight, frames, true)
  const tentacle = createBank(
    layout.tentacle.width,
    layout.tentacle.height,
    layout.tentacle.frames,
  )
  const screen = createBank(layout.screen.width, layout.screen.height, 1)
  if (pack.byteLength !== nextOffset) {
    throw new Error('Portal CHR pack does not match the sprite layout.')
  }
  return { logo, fragments: fragments.canvas, tentacle, screen }
}
