import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import sharp from 'sharp'
import layout from '../src/components/home/homeIntroSpriteLayout.json' with { type: 'json' }

const asset = path => fileURLToPath(new URL('../public/' + path, import.meta.url))
const original = JSON.parse(await readFile(asset('assets/sprites/sprite-rest-atlas.json'), 'utf8'))
const { frames, logoWidth: width, logoHeight: height, particleSize: size, colors } = layout
const planes = Math.log2(colors)
const tileBytes = size * planes
const tilesAcross = width / size
const tilesDown = height / size
const { x: left, y: top, width: cropWidth, height: cropHeight } = original.sourceCrop

if (original.frameFiles.length !== frames) {
  throw new Error('The CHR pack must contain all original portal logo frames.')
}

async function encodeFrame(file) {
  const rgba = await sharp(asset('assets/sprites/sprite-rest/' + file))
    .extract({ left, top, width: cropWidth, height: cropHeight })
    .resize(width, height, { fit: 'contain', background: '#000' })
    .ensureAlpha()
    .raw()
    .toBuffer()

  for (let i = 0; i < rgba.length; i += 4) {
    rgba[i + 3] = Math.max(rgba[i], rgba[i + 1], rgba[i + 2]) > 16 ? 255 : 0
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
            tiles[address + plane * size + y] |= ((index >> plane) & 1) << (7 - x)
          }
        }
      }
      if (score) visibleTiles.push({ address, score })
    }
  }

  visibleTiles.sort((a, b) => b.score - a.score)
  if (visibleTiles.length < frames) throw new Error(`Too few visible tiles in ${file}`)
  const fragments = Array.from({ length: frames }, (_, i) => {
    const pick = Math.floor(i * visibleTiles.length / frames)
    const { address } = visibleTiles[pick]
    return tiles.subarray(address, address + tileBytes)
  })

  return Buffer.concat([palette, tiles, ...fragments])
}

const pack = Buffer.concat(await Promise.all(original.frameFiles.map(encodeFrame)))
await writeFile(asset('assets/sprites/portal-sprites.chrpack'), gzipSync(pack, { level: 9 }))
