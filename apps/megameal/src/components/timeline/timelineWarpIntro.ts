import { url } from '../../utils/url-utils'
import { createTimelineChrBank, type TimelineAnimatedSpriteId } from './timelineStarChr'
import { floorY, shelter, type Run } from './timelineRun'

const sheets = new Map<string, HTMLImageElement>()
export function sheet(name: string) {
  let img = sheets.get(name)
  if (!img) {
    img = new Image()
    img.src = url('/assets/sprites/timeline/' + name + '.webp')
    sheets.set(name, img)
  }
  return img
}
type Context = CanvasRenderingContext2D
export function stamp(c: Context, frame: number, x: number, y: number, size: number, crew = false) {
  const img = sheet(crew ? 'crew' : 'snack-box')
  if (!img.naturalWidth) return
  const columns = crew ? 3 : 4,
    pixels = 384 / columns
  c.drawImage(
    img,
    (frame % columns) * pixels,
    Math.floor(frame / columns) * pixels,
    pixels,
    pixels,
    Math.round(x - size / 2),
    Math.round(y - size / 2),
    size,
    size,
  )
}
export function stars(c: Context, w: number, h: number, time: number, vertical = 0) {
  for (let i = 1; i <= 98; i++) {
    const z = 1 + (i % 3)
    const speed = z * z * time * 6
    const x = (((i * i * 31.56 - (vertical ? 0 : speed)) % w) + w) % w
    const y = (((i * 73.95 + vertical * speed) % h) + h) % h
    c.fillStyle = ['#506890', '#7e91b8', '#b8e4ff'][z - 1]
    c.fillRect(Math.round(x), Math.round(y), z === 3 ? 2 : 1, 1)
  }
}
export function backdrop(c: Context, name: string, sector: number, w: number, h: number) {
  const img = sheet(name)
  c.fillStyle = '#03041a'
  c.fillRect(0, 0, w, h)
  if (!img.naturalWidth) return
  if (name === 'orbits' && sector === 4) return
  const sw = name === 'orbits' ? 640 : 768,
    sh = (sw * 9) / 16
  const scale = Math.max(w / sw, h / sh)
  const left = (sw - w / scale) * (name === 'first-light' ? 0.69 : name === 'closing' ? 0.86 : 0.5)
  c.drawImage(
    img,
    Math.floor(left) + (name === 'orbits' ? (sector % 2) * 640 : 0),
    (name === 'orbits' ? Math.floor(sector / 2) * 360 : 0) + (sh - h / scale) / 2,
    w / scale,
    h / scale,
    0,
    0,
    w,
    h,
  )
}
const bosses: TimelineAnimatedSpriteId[] = [
  'landmark-void-manta',
  'horror-nautilus',
  'horror-dreadnought',
  'landmark-burger-train',
  'horror-eye-ring',
]
const stones: TimelineAnimatedSpriteId[] = [
  'asteroid-crater',
  'asteroid-sponge',
  'asteroid-crystal',
  'asteroid-magma',
  'asteroid-shard',
]
function circle(c: Context, x: number, y: number, r: number, color: string) {
  c.strokeStyle = color
  c.lineWidth = 1.5
  c.beginPath()
  c.arc(x, y, r, 0, 2 * Math.PI)
  c.stroke()
}
function stripe(c: Context, x: number, y: number, w: number, h: number, flash: boolean) {
  c.save()
  c.beginPath()
  c.rect(x, y, w, h)
  c.clip()
  c.fillStyle = flash ? '#ff483877' : '#f4365629'
  c.fill()
  c.strokeStyle = flash ? '#ffeda2' : '#ff839f'
  c.lineWidth = 2
  c.stroke()
  c.strokeStyle = '#ff737781'
  c.lineWidth = 1
  for (let k = -h; k < w; k += 16) {
    c.beginPath()
    c.moveTo(x + k, y)
    c.lineTo(x + k + h, y + h)
    c.stroke()
  }
  c.restore()
}
function threats(c: Context, s: Run) {
  const a = s.strike
  if (!a) return
  const flash = a.left <= 0
  if (a.axis === 'iris') {
    stripe(c, 0, 0, a.mark - a.span, 360, flash)
    stripe(c, a.mark + a.span, 0, 640 - a.mark - a.span, 360, flash)
  } else if (a.axis === 'safe') {
    stripe(c, 0, 0, 640, a.mark - a.span, flash)
    stripe(c, 0, a.mark + a.span, 640, 360 - a.mark - a.span, flash)
  } else if (a.axis === 'x') stripe(c, a.mark - a.span, 0, a.span * 2, 360, flash)
  else if (a.axis === 'y') stripe(c, 0, a.mark - a.span, 640, a.span * 2, flash)
  else if (a.axis === 'echo') {
    circle(c, shelter.x, shelter.y, shelter.r, '#51ffff')
    circle(c, shelter.x, shelter.y, shelter.r + Math.max(0, a.left * 66), '#ff8293')
  } else {
    circle(c, s.x, s.y, 36 + Math.max(0, a.left * 36), flash ? '#ff6478' : '#ffce63')
  }
}
export function makePainter(c: Context) {
  const bank = createTimelineChrBank()
  c.imageSmoothingEnabled = false
  return function paint(s: Run, reduced: boolean) {
    const time = reduced ? 0 : s.time
    function sprite(id: TimelineAnimatedSpriteId, x: number, y: number, size: number) {
      c.save()
      c.translate(Math.round(x), Math.round(y))
      if (!bank.drawAnimatedSprite(c, id, size, time, 0, { allowGlitch: false }))
        circle(c, 0, 0, size * 0.36, '#ff9b78')
      c.restore()
    }
    backdrop(c, 'orbits', s.sector, 640, 360)
    c.fillStyle = '#04061955'
    c.fillRect(0, 0, 640, 360)
    if (!reduced) stars(c, 640, 360, s.travel, s.vertical ? s.dir : 0)
    const f = s.o.flight
    if (!s.exit && (s.o.boss || f === 'quiet')) {
      c.globalAlpha = s.strike ? 0.92 : 0.64
      const strike = s.strike
      const lunge =
        !reduced && strike && strike.left < 0.5
          ? Math.sin((Math.PI * (0.5 - strike.left)) / 1.15)
          : 0
      const x =
        550 + Math.sin(time * 0.59) * 34 - Math.min(1, s.travel / s.o.distance) * 61 - lunge * 108
      const y = 170 + Math.cos(time * 0.64) * 44
      if (s.sector === 2 && s.o.boss)
        stamp(c, 12 + (Math.floor(time * 4) % 4), x, y, 300 + lunge * 60)
      else
        sprite(
          s.o.boss ? bosses[s.sector] : 'horror-eye-ring',
          x,
          y,
          s.o.boss ? 338 + lunge * 66 : 240,
        )
      c.globalAlpha = 1
    }
    if (!s.exit && f === 'echo') {
      c.globalAlpha = 0.66
      sprite('stage-tachyon-shelter', shelter.x, shelter.y, 115)
      c.globalAlpha = 1
      circle(c, shelter.x, shelter.y, shelter.r, '#5fdce6')
    }
    if (f === 'skim') {
      for (let x = 0; x < 640; x += 4) {
        const y = Math.floor(floorY(s, x))
        c.fillStyle = '#180e28'
        c.fillRect(x, y, 4, 360 - y)
        c.fillStyle = '#e84749'
        c.fillRect(x, y, 4, 7)
        c.fillStyle = '#ffdc7b'
        c.fillRect(x, y, 4, 2)
        c.fillStyle = '#702549'
        c.fillRect(x, y + 10, 4, 1)
      }
    }
    for (const wall of s.walls) {
      c.save()
      if (s.vertical) c.transform(0, 1, 1, 0, 0, 0)
      const x = Math.floor(wall.pos)
      for (const [y, len] of [
        [0, wall.gap - wall.size],
        [wall.gap + wall.size, (s.vertical ? 640 : 360) - wall.gap - wall.size],
      ]) {
        c.fillStyle = '#dc5261'
        c.fillRect(x - 8, y, 16, len)
        c.fillStyle = '#351944'
        c.fillRect(x - 6, y, 12, len)
        for (let i = 1; i < len - 5; i += 12) {
          c.fillStyle = '#fdba62'
          c.fillRect(x - 5, y + i, 10, 4)
        }
      }
      c.restore()
    }
    if (s.exit) {
      const { x, y } = s.exit
      sprite('stage-sauce-rift', x, y, 108)
      circle(c, x, y, 38, '#ffda61')
      circle(c, x, y, 45 + Math.sin(time * 5) * 4, '#ffe489')
    }
    threats(c, s)
    for (const f of s.rocks) {
      if (f.kind === 'well') {
        sprite('singularity-vortex', f.x, f.y, 104)
        circle(c, f.x, f.y, 78, '#b3abff66')
      } else if (f.kind === 'rock') sprite(stones[f.frame], f.x, f.y, f.r * 2.9)
      else {
        c.fillStyle = '#060923c9'
        c.beginPath()
        c.arc(f.x, f.y, 20, 0, Math.PI * 2)
        c.fill()
        circle(c, f.x, f.y, 21, f.frame === 2 ? '#eeadff' : '#84fcff')
        stamp(c, f.frame + 4, f.x, f.y, 39)
      }
    }
    if (s.scan > 0) circle(c, s.x, s.y, reduced ? 125 : 126 - 90 * s.scan * s.scan, '#6ffffe')
    if (s.immune > 0) circle(c, s.x, s.y, 29, '#ff765e')
    c.save()
    c.translate(Math.round(s.x), Math.round(s.y))
    if (s.vertical) c.rotate((-s.dir * Math.PI) / 2)
    if (s.boost) {
      c.fillStyle = '#4abefe'
      c.fillRect(-58, -2, 36, 4)
      c.fillStyle = '#fbfffb'
      c.fillRect(-46, -1, 22, 2)
    }
    stamp(c, Math.floor(time * 9) % 4, 0, 0, 60)
    c.restore()
  }
}
