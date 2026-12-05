import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import sharp from 'sharp'
import layout from '../src/components/home/homeIntroSpriteLayout.json' with {
  type: 'json',
}

const asset = path =>
  fileURLToPath(new URL('../public/' + path, import.meta.url))
const original = JSON.parse(
  await readFile(asset('assets/sprites/sprite-rest-atlas.json'), 'utf8'),
)
const {
  frames,
  logoWidth: width,
  logoHeight: height,
  particleSize: size,
  colors,
} = layout
const planes = Math.log2(colors)
const tileBytes = size * planes
const {
  x: left,
  y: top,
  width: cropWidth,
  height: cropHeight,
} = original.sourceCrop

if (original.frameFiles.length !== frames) {
  throw new Error('The CHR pack must contain all original portal logo frames.')
}

async function encodeSprite(rgba, width, height, fragmentCount = 0) {
  const tilesAcross = width / size
  const tilesDown = height / size
  for (let i = 3; i < rgba.length; i += 4) {
    rgba[i] = rgba[i] >= 32 ? 255 : 0
  }

  const indexedPng = await sharp(rgba, { raw: { width, height, channels: 4 } })
    .png({ palette: true, colours: colors, dither: 0 })
    .toBuffer()
  const quantized = await sharp(indexedPng).ensureAlpha().raw().toBuffer()
  const palette = Buffer.alloc(colors * 4)
  const slots = new Map()
  const indices = new Uint8Array(width * height)
  for (let i = 0; i < indices.length; i++) {
    const offset = i * 4
    if (quantized[offset + 3] < 128) continue
    const rgb = quantized.readUIntBE(offset, 3)
    if (!slots.has(rgb)) {
      const slot = slots.size + 1
      if (slot >= colors) throw new Error(`Palette overflow in ${file}`)
      palette.writeUIntBE(rgb, slot * 4, 3)
      palette[slot * 4 + 3] = 255
      slots.set(rgb, slot)
    }
    indices[i] = slots.get(rgb)
  }

  const tiles = Buffer.alloc(tilesAcross * tilesDown * tileBytes)
  const visibleTiles = []
  for (let ty = 0; ty < tilesDown; ty++) {
    for (let tx = 0; tx < tilesAcross; tx++) {
      const address = (ty * tilesAcross + tx) * tileBytes
      let score = 0
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const index = indices[(ty * size + y) * width + tx * size + x]
          if (index) {
            const p = index * 4
            score += Math.max(palette[p], palette[p + 1], palette[p + 2])
          }
          for (let plane = 0; plane < planes; plane++) {
            tiles[address + plane * size + y] |=
              ((index >> plane) & 1) << (7 - x)
          }
        }
      }
      if (score) visibleTiles.push({ address, score })
    }
  }

  if (!fragmentCount) return Buffer.concat([palette, tiles])

  visibleTiles.sort((a, b) => b.score - a.score)
  if (visibleTiles.length < fragmentCount)
    throw new Error('Too few visible tiles for portal particles.')
  const fragments = Array.from({ length: fragmentCount }, (_, i) => {
    const pick = Math.floor((i * visibleTiles.length) / fragmentCount)
    const { address } = visibleTiles[pick]
    return tiles.subarray(address, address + tileBytes)
  })

  return Buffer.concat([palette, tiles, ...fragments])
}

async function encodeLogo(file) {
  const rgba = await sharp(asset('assets/sprites/sprite-rest/' + file))
    .extract({ left, top, width: cropWidth, height: cropHeight })
    .resize(width, height, { fit: 'contain', background: '#000' })
    .ensureAlpha()
    .raw()
    .toBuffer()

  for (let i = 0; i < rgba.length; i += 4) {
    rgba[i + 3] = Math.max(rgba[i], rgba[i + 1], rgba[i + 2]) > 16 ? 255 : 0
  }
  return encodeSprite(rgba, width, height, frames)
}

const tentacle = layout.tentacle
const tentacleFrames = []
for (let frame = 0; frame < tentacle.frames; frame++) {
  const source = String(25 + frame).padStart(4, '0')
  const rgba = await sharp(
    asset(`assets/sprites/tentacle/24 frame/ComfyUI_${source}.webp`),
  )
    .extract({ left: 400, top: 0, width: 1440, height: 3840 })
    .resize(tentacle.width, tentacle.height)
    .ensureAlpha()
    .raw()
    .toBuffer()
  tentacleFrames.push(await encodeSprite(rgba, tentacle.width, tentacle.height))
}

function makeScreenSprite() {
  const { width, height, inset } = layout.screen
  const rgba = Buffer.alloc(width * height * 4)
  const colors = [
    0x131521, 0x252c3e, 0x4f5869, 0x77706c, 0xcb8b55, 0xffb65b, 0xb9563d,
  ]
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const edgeX = Math.min(x, width - 1 - x)
      const edgeY = Math.min(y, height - 1 - y)
      const edge = Math.min(edgeX, edgeY)
      if (edgeX + edgeY < 6 || (edgeX >= inset && edgeY >= inset)) continue

      let ink = 1
      if (edge <= 1 || edge === inset - 1) ink = 0
      else if (y < inset - 2) ink = edge === 2 ? 4 : 3
      else if (edge === 2) ink = 2
      else if (x < 16 && x >= 10 && y >= height - 6 && y < height - 3) ink = 5
      else if (
        x > width - 21 &&
        x % 3 === 0 &&
        y >= height - 6 &&
        y < height - 2
      )
        ink = 6
      const offset = (y * width + x) * 4
      rgba.writeUIntBE(colors[ink], offset, 3)
      rgba[offset + 3] = 255
    }
  }
  return encodeSprite(rgba, width, height)
}

const logoFrames = await Promise.all(original.frameFiles.map(encodeLogo))
const pack = Buffer.concat([
  ...logoFrames,
  ...tentacleFrames,
  await makeScreenSprite(),
])
await writeFile(
  asset('assets/sprites/portal-scene.chrpack'),
  gzipSync(pack, { level: 9 }),
)
