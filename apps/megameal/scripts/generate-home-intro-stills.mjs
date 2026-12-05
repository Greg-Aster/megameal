import { mkdir, stat } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

const outputDir = path.join('public', 'assets', 'banner', 'home-intro-stills')
const width = 768
const height = 432
const aspectRatio = height / width
const stills = [
  {
    name: 'home-intro',
    src: path.join('public', 'assets', 'banner', 'ComfyUI_00138_.webp'),
  },
  {
    name: 'timeline',
    src: path.join('public', 'posts', 'timeline', 'universe.png'),
  },
  {
    name: 'cookbook',
    src: path.join('public', 'posts', 'cookbook', 'cookbook.png'),
  },
  {
    name: 'archive',
    src: path.join('public', 'assets', 'banner', 'archive_still.png'),
  },
  {
    name: 'game',
    src: path.join('public', 'assets', 'banner', 'ComfyUI_0144.png'),
  },
  {
    name: 'store',
    src: path.join('public', 'assets', 'banner', 'ultra-headquarters.png'),
  },
  {
    name: 'community',
    src: path.join('public', 'posts', 'timeline', 'golden-era.png'),
  },
  {
    name: 'story-mode',
    src: path.join('public', 'posts', 'building.png'),
  },
]

function formatBytes(value) {
  return `${(value / 1024).toFixed(1)} KiB`
}

function toMultipleOfFour(value) {
  return Math.max(4, Math.floor(value / 4) * 4)
}

await mkdir(outputDir, { recursive: true })
for (const still of stills) {
  const webpDestination = path.join(outputDir, `${still.name}.webp`)
  const sourceStats = await stat(still.src)
  const metadata = await sharp(still.src).metadata()
  const targetWidth = toMultipleOfFour(Math.min(width, metadata.width ?? width))
  const targetHeight = toMultipleOfFour(targetWidth * aspectRatio)

  await sharp(still.src)
    .rotate()
    .resize({
      width: targetWidth,
      height: targetHeight,
      fit: 'cover',
      position: 'centre',
    })
    .webp({
      quality: 76,
      effort: 5,
      smartSubsample: true,
    })
    .toFile(webpDestination)

  const webpStats = await stat(webpDestination)
  console.log(
    `${still.name}: ${formatBytes(sourceStats.size)} -> ${formatBytes(webpStats.size)} WebP`,
  )
}
