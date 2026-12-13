import { actOf, reach, routes, type Ticket } from './timelineMultiverseModes'
import type { Order } from './timelineOrders'

export const cargo = [
  ['The Dip', 19],
  ['Sad Snax', 25],
  ['Quantum Sauce', 0],
  ['Rescue chili', 33],
  ['Shield cell', 0],
  ['Fries', 16],
  ['Perfect Mary', 22],
  ['Black coffee', 12],
] as const
export type Pad = {
  x: number
  y: number
  boost: boolean
  pulse: boolean
  target?: { x: number; y: number }
}
export const idle = (): Pad => ({ x: 0, y: 0, boost: false, pulse: false })
type Float = {
  x: number
  y: number
  vx: number
  vy: number
  kind: 'rock' | 'cargo' | 'well'
  r: number
  frame: number
}
type Gate = { pos: number; gap: number; size: number }
type Strike = {
  axis: 'x' | 'y' | 'safe' | 'iris' | 'quiet' | 'echo'
  mark: number
  left: number
  span: number
  hit: boolean
}
export type Run = ReturnType<typeof launch>
type Sound = 'cart-add' | 'warning' | 'portal-impact' | 'sweep' | 'error' | 'success'
export function launch(o: Order, save: Ticket) {
  const vertical = o.flight === 'climb' || o.flight === 'shaft'
  const sector = actOf(o)
  const ticket = {
    ...save,
    choices: { ...save.choices },
    cleared: [...save.cleared],
    relays: [...save.relays],
  }
  return {
    o,
    sector,
    ticket,
    vertical,
    range: reach(save),
    dir: o.flight === 'climb' ? 1 : -1,
    seed: 9871 + routes.indexOf(o) * 4157,
    x: vertical ? 320 : 150,
    y: 180,
    time: 0,
    travel: 0,
    exit: null as { x: number; y: number } | null,
    count: 0,
    serial: 0,
    immune: 0,
    cool: 0,
    scan: 0,
    boost: false,
    rocks: [] as Float[],
    walls: [] as Gate[],
    strike: null as Strike | null,
    hits: 0,
    rockIn: o.id === 'explainer' ? 6 : 2,
    wellIn: 6,
    lootIn: 0,
    wallIn: 4,
    warningIn: o.flight === 'echo' ? 36 : 6,
    waves: 0,
    toast: '',
    fade: 0,
    sound: null as Sound | null,
    outcome: '' as '' | 'Starved' | 'Hull lost' | 'Docked',
  }
}
const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x))
function dice(s: Run) {
  s.seed = (Math.imul(1664525, s.seed) + 1013904223) >>> 0
  return s.seed / 4294967296
}
export function floorY(s: Run, x: number) {
  return 278 + 26 * Math.sin((x + s.travel * 105) / 76) + 17 * Math.sin((x + s.travel * 105) / 38)
}
function note(s: Run, msg: string, sound: Sound) {
  s.toast = msg
  s.fade = 1.25
  s.sound = sound
}
function hurt(s: Run, reason: string) {
  if (s.immune > 0) return
  s.hits++
  if (s.ticket.shield > 0) s.ticket.shield--
  else s.ticket.hull--
  s.immune = 1.65
  note(s, reason + (s.ticket.shield > 0 ? '' : ' · Hull exposed'), 'portal-impact')
}
function take(s: Run, index: number) {
  const [label, ration] = cargo[index]
  const t = s.ticket
  if (index === 2) t.sauce += 2
  if (index === 4) t.shield = Math.min(4, t.shield + 1)
  t.food = Math.min(100, t.food + ration)
  s.count++
  note(s, label + (ration ? '  +' + ration : '') + (index === 2 ? '  +2' : ''), 'cart-add')
}
const specials: Record<string, number> = {
  'the-dip': 0,
  'sad-snax': 1,
  'puppy-rescue-rations': 3,
  'perfect-miranda-bloody-mary': 6,
  'timelines/the-forgotten-masses': 7,
}
function spawn(s: Run, kind: Float['kind']) {
  const vertical = s.vertical
  const speed = kind === 'rock' ? 110 + dice(s) * 48 + s.sector * 8 : kind === 'well' ? 65 : 104
  const x = vertical ? 82 + dice(s) * 476 : 665
  const y = vertical
    ? s.dir === 1
      ? -24
      : 384
    : s.serial === 0 && kind === 'cargo'
      ? 180
      : 60 + dice(s) * (s.o.flight === 'skim' ? 156 : 236)
  const loot = [specials[s.o.id] ?? routes.indexOf(s.o) % 2, 2, 5, 4, 3, 1, 6, 2, 7, 0]
  const frame = kind === 'cargo' ? loot[s.serial++ % loot.length] : Math.floor(dice(s) * 5)
  s.rocks.push({
    x,
    y,
    vx: vertical ? 0 : -speed,
    vy: vertical ? s.dir * speed : kind === 'rock' ? (dice(s) - 0.5) * 40 : 0,
    kind,
    r: kind === 'well' ? 23 : kind === 'rock' ? 13 + 9 * dice(s) : 13,
    frame,
  })
}
function track(s: Run, dt: number, advance: number) {
  if ((s.lootIn -= advance) <= 0) {
    spawn(s, 'cargo')
    s.lootIn = s.travel >= s.o.distance ? 2.4 : 3.9 + dice(s) * 1.8
  }
  if ((s.rockIn -= advance) <= 0) {
    spawn(s, 'rock')
    s.rockIn =
      (s.o.id === 'explainer'
        ? 3.5
        : s.vertical
          ? 2.1
          : s.o.flight === 'haul'
            ? 1.1
            : s.o.boss
              ? 2.08
              : 1.65) +
      dice(s) * 0.9 -
      s.sector * 0.09
  }
  if (s.o.flight === 'drift' && (s.wellIn -= advance) <= 0) {
    spawn(s, 'well')
    s.wellIn = 7 + dice(s) * 4
  }
  for (let i = s.rocks.length - 1; i >= 0; i--) {
    const f = s.rocks[i]
    f.x += advance * f.vx
    f.y += advance * f.vy
    const dx = f.x - s.x,
      dy = f.y - s.y,
      d = Math.hypot(dx, dy)
    if (f.kind === 'cargo' && d < 34 + s.range * 3 + (s.scan > 0 ? 98 : 0)) {
      take(s, f.frame)
      s.rocks.splice(i, 1)
      continue
    }
    if (f.kind === 'rock' && s.scan > 0 && d < 126) {
      f.vy = (dy > 0 ? 1 : -1) * 210
      f.vx = (dx > 0 ? 1 : -1) * 175
    } else if (f.kind !== 'cargo' && d < f.r + 11) {
      hurt(s, f.kind === 'rock' ? 'Impact' : 'Tidal shear')
    }
    if (f.kind === 'well' && d < 176) {
      const pull = (dt * (176 - d) * 0.84) / Math.max(d, 1)
      s.x += dx * pull
      s.y += dy * pull
    }
    if (f.x < -52 || f.x > 710 || f.y < -58 || f.y > 418) s.rocks.splice(i, 1)
  }
}
function tunnels(s: Run, advance: number) {
  if (!s.vertical && s.o.flight !== 'breach') return
  if ((s.wallIn -= advance) <= 0) {
    const gap = s.vertical ? 125 + 390 * dice(s) : 91 + 178 * dice(s)
    s.walls.push({
      pos: s.vertical ? (s.dir === 1 ? -10 : 370) : 650,
      gap,
      size: (s.vertical ? 89 : 68) - s.sector * 4,
    })
    s.wallIn = (s.vertical ? 3.55 : 3.2) + dice(s) * 0.9
  }
  s.walls = s.walls.filter((w) => {
    w.pos += s.dir * advance * (s.vertical ? 86 : 124)
    if (
      Math.abs((s.vertical ? s.y : s.x) - w.pos) < 19 &&
      Math.abs((s.vertical ? s.x : s.y) - w.gap) > w.size - 10
    )
      hurt(s, 'Bulkhead')
    return w.pos > -25 && w.pos < (s.vertical ? 385 : 680)
  })
}
export const shelter = { x: 184, y: 152, r: 60 }
export function inDanger(s: Run, a: Strike, moving: boolean) {
  switch (a.axis) {
    case 'quiet':
      return moving
    case 'echo':
      return Math.hypot(s.x - shelter.x, s.y - shelter.y) > shelter.r
    case 'iris':
      return Math.abs(s.x - a.mark) > a.span
    case 'safe':
      return Math.abs(s.y - a.mark) > a.span
    case 'x':
      return Math.abs(s.x - a.mark) < a.span
    case 'y':
      return Math.abs(s.y - a.mark) < a.span
  }
}
export const phase = (s: Run) =>
  Math.min(3, 1 + Math.floor((3 * s.travel) / Math.max(s.o.distance, 1)))
function ambush(s: Run, dt: number, moving: boolean) {
  const echo = s.o.flight === 'echo',
    silent = s.o.flight === 'quiet'
  if (!echo && !silent && !s.o.boss) return
  if ((s.warningIn -= dt) <= 0) {
    // A trench may force a change of altitude. Keep its attack perpendicular to the gates.
    const patterns: Strike['axis'][][] = [
      ['y', 'y', 'x'],
      ['x', 'y', 'x'],
      ['x'],
      ['x', 'x', 'safe'],
      ['iris', 'x'],
    ]
    const axes = patterns[s.sector]
    const axis = echo ? 'echo' : silent ? 'quiet' : axes[s.waves % axes.length]
    const mark =
      axis === 'iris'
        ? clamp(s.x, 104, 536)
        : axis === 'safe'
          ? 98 + dice(s) * 164
          : axis === 'x'
            ? s.x
            : s.y
    s.strike = {
      axis,
      mark,
      left: echo ? 6 : silent ? 2.5 : 2.55 - phase(s) * 0.24,
      span: axis === 'iris' ? 110 - 12 * phase(s) : axis === 'safe' ? 58 : 39 + s.sector * 3,
      hit: false,
    }
    s.waves++
    s.warningIn = echo ? 42 : silent ? 11 : 8.7 - phase(s) * 1.35
    s.sound = 'warning'
  }
  const a = s.strike
  if (!a) return
  a.left -= dt
  if (a.left <= 0 && !a.hit && inDanger(s, a, moving)) {
    hurt(s, silent ? 'Heard you' : echo ? 'Loop surge' : s.o.boss || 'Strike')
    a.hit = true
  }
  if (a.left < (silent ? -1.45 : -0.65)) {
    if (!a.hit && echo) {
      const lines =
        s.o.id === 'miranda-fragments'
          ? ['Observer · She ordered', 'Visitor · She took the glass', 'Mirror · The fries stayed']
          : ['Signal held · Loop 1342', 'Voice note recovered', 'Loop intact']
      note(s, lines[Math.min(2, s.waves - 1)], 'success')
      s.ticket.shield = Math.min(4, s.ticket.shield + 1)
    }
    s.strike = null
  }
}
export function stepRun(s: Run, pad: Pad, dt: number) {
  if (s.outcome) return
  s.time += dt
  s.ticket.seconds += dt
  for (const k of ['immune', 'cool', 'scan', 'fade'] as const) s[k] = Math.max(0, s[k] - dt)
  const silent = s.strike?.axis === 'quiet'
  s.boost = pad.boost
  const advance = dt * (s.boost ? 1.65 : 1)
  s.travel += advance
  s.ticket.food = Math.max(
    0,
    s.ticket.food -
      dt *
        (1.29 + s.sector * 0.065) *
        (s.boost ? 2.4 : 1) *
        (1 - Math.min(0.24, s.ticket.relays.length * 0.035)),
  )
  if (pad.pulse && !s.cool) {
    s.scan = 0.72
    s.cool = 4
    s.sound = 'sweep'
  }
  let { x, y } = pad
  if (pad.target) {
    x = (pad.target.x - s.x) / 24
    y = (pad.target.y - s.y) / 24
    if (Math.abs(x) < 0.05) x = 0
    if (Math.abs(y) < 0.05) y = 0
  }
  const speed = (dt * (s.boost ? 282 : 207)) / Math.max(1, Math.hypot(x, y))
  const moving = !!(x || y || s.boost || s.scan)
  s.x += x * speed
  s.y += y * speed
  if (s.exit) {
    if (s.ticket.food <= 0) s.outcome = 'Starved'
    else if (Math.hypot(s.x - s.exit.x, s.y - s.exit.y) < 38) s.outcome = 'Docked'
    if (s.outcome) s.sound = s.outcome === 'Docked' ? 'success' : 'error'
    return
  }
  if (s.o.flight === 'climb') s.x += dt * 68 * Math.sin(s.time * 1.4)
  if (s.o.flight === 'skim') {
    s.y += dt * 37
    if (s.y > floorY(s, s.x) - 10) {
      hurt(s, 'Ground strike')
      s.y = floorY(s, s.x) - 28
    }
  }
  const hidden = silent && s.strike && s.strike.left < 0.45 && !moving
  if (!hidden) track(s, dt, advance)
  tunnels(s, advance)
  s.x = clamp(s.x, 28, 612)
  s.y = clamp(s.y, 32, 328)
  ambush(s, dt, moving)
  if (s.ticket.hull <= 0) s.outcome = 'Hull lost'
  else if (s.ticket.food <= 0) s.outcome = 'Starved'
  else if (s.travel >= s.o.distance && s.count >= s.o.need && !s.strike) {
    // Crossing the finish line opens the dock. The pilot still has to bring the food in.
    s.exit = s.vertical
      ? { x: 320, y: s.dir > 0 ? 62 : 298 }
      : { x: 556, y: s.o.flight === 'skim' ? 130 : 180 }
    s.rocks.length = 0
    s.walls.length = 0
    s.sound = 'sweep'
  }
  if (s.outcome) s.sound = 'error'
}
