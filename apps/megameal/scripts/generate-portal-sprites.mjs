import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import layout from '../src/components/home/homeIntroSpriteLayout.json' with { type: 'json' }

const asset = path => fileURLToPath(new URL('../public/' + path, import.meta.url))
const original = JSON.parse(await readFile(asset('assets/sprites/sprite-rest-atlas.json'), 'utf8'))
const { columns, rows, frames, logoWidth: width, logoHeight: height, particleSize: tile } = layout
if (original.frameFiles.length !== frames) {
  throw new Error('The portal sheet layout must match the original logo frame count.')
}

const decode = bytes => sharp(bytes, { failOn: 'none' }).removeAlpha().raw().toBuffer()

function corruptScan(jpeg, frame) {
  const marker = jpeg.indexOf(Buffer.from([0xff, 0xda]))
  if (marker < 0) throw new Error('JPEG scan marker is missing')
  const start = marker + 2 + jpeg.readUInt16BE(marker + 2)
  const end = jpeg.lastIndexOf(Buffer.from([0xff, 0xd9]))
  if (start >= end) throw new Error('JPEG scan is empty')

  // Alter the entropy payload directly. Avoid both marker bytes and edits
  // that would create an unescaped marker.
  const mask = 1 << (frame % 7)
  const fraction = 0.22 + ((frame * 37) % 61) / 100
  const offset = start + Math.floor((end - start) * fraction)
  const index = jpeg.findIndex((byte, i) =>
    i >= offset && i < end - 1 && byte !== 0xff && (byte ^ mask) !== 0xff && jpeg[i - 1] !== 0xff,
  )
  if (index < 0) throw new Error('No editable JPEG data in frame ' + frame)
  const damaged = Buffer.from(jpeg)
  damaged[index] ^= mask
  return damaged
}

const { x: left, y: top, width: cropWidth, height: cropHeight } = original.sourceCrop
const logoFrames = []
const particleFrames = []

for (const [frame, file] of original.frameFiles.entries()) {
  const jpeg = await sharp(asset('assets/sprites/sprite-rest/' + file))
    .extract({ left, top, width: cropWidth, height: cropHeight })
    .resize(width, height, { fit: 'contain', background: '#000' })
    .flatten({ background: '#000' })
    .jpeg({ quality: 76 })
    .toBuffer()

  const [clean, damaged] = await Promise.all([decode(jpeg), decode(corruptScan(jpeg, frame))])
  if (damaged.length !== clean.length || damaged.equals(clean)) {
    throw new Error('Decoder produced no corruption in ' + file)
  }

  const artwork = Buffer.alloc(width * height * 4)
  const scores = new Uint32Array((width / tile) * (height / tile))
  const difference = new Uint8Array(width * height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const pixel = y * width + x
      const rgb = pixel * 3
      const brightness = Math.max(damaged[rgb], damaged[rgb + 1], damaged[rgb + 2])
      const delta = Math.max(
        Math.abs(damaged[rgb] - clean[rgb]),
        Math.abs(damaged[rgb + 1] - clean[rgb + 1]),
        Math.abs(damaged[rgb + 2] - clean[rgb + 2]),
      )
      difference[pixel] = delta
      damaged.copy(artwork, pixel * 4, rgb, rgb + 3)
      // Key out the original black matte while retaining colored scan damage.
      artwork[pixel * 4 + 3] = Math.min(255, Math.max(0, brightness - 16) * 4)
      const cell = Math.floor(y / tile) * (width / tile) + Math.floor(x / tile)
      scores[cell] += delta * brightness
    }
  }

  const cell = scores.indexOf(Math.max(...scores))
  const originX = (cell % (width / tile)) * tile
  const originY = Math.floor(cell / (width / tile)) * tile
  const fragment = Buffer.alloc(tile * tile * 4)
  let peak = 0
  for (let y = 0; y < tile; y++) {
    for (let x = 0; x < tile; x++) {
      const pixel = (originY + y) * width + originX + x
      const rgb = pixel * 3
      const target = (y * tile + x) * 4
      damaged.copy(fragment, target, rgb, rgb + 3)
      fragment[target + 3] = difference[pixel]
      peak = Math.max(peak, difference[pixel])
    }
  }
  if (!peak) throw new Error('No changed pixels available for particle ' + file)
  for (let i = 3; i < fragment.length; i += 4) {
    fragment[i] = Math.round(fragment[i] * 255 / peak)
  }

  logoFrames.push(artwork)
  particleFrames.push(fragment)
}

async function writeSheet(images, width, height, name, quality) {
  const layers = images.map((input, frame) => ({
    input,
    raw: { width, height, channels: 4 },
    left: (frame % columns) * width,
    top: Math.floor(frame / columns) * height,
  }))
  await sharp({
    create: { width: width * columns, height: height * rows, channels: 4, background: '#0000' },
  }).composite(layers).webp({ quality }).toFile(asset('assets/sprites/' + name))
}

await Promise.all([
  writeSheet(logoFrames, width, height, 'portal-logo.webp', 73),
  writeSheet(particleFrames, tile, tile, 'portal-particles.webp', 88),
])
