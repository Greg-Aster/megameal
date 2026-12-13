import { acts, type FlightKind, type Order } from './timelineOrders'
import type { TimelineSpacetimeNode } from './timelineSpacetimeGraph'

export const eras = [
  'Earth signals',
  'Machine awakening',
  'Quarnivor & Miranda',
  'Orion Corporate Empire',
  'The end of time',
]
export const routes = acts.flat()
export const charted = new Map(routes.map((o) => [o.id, o]))
export const pass = (act: number) => acts[act][acts[act].length - 1]
export const actOf = (o: Order) => acts.findIndex((a) => a.includes(o))
export const guide: Record<FlightKind, [string, string]> = {
  haul: ['Salvage', 'Catch glowing cargo. A pulse pulls in supplies and deflects nearby rocks.'],
  skim: ['Low orbit', 'Gravity pulls you toward the surface. Keep above the glowing ridge.'],
  drift: ['Slingshot', 'The vortices pull in the ship. Countersteer early and avoid the core.'],
  quiet: [
    'Silent running',
    'A watcher tracks movement. Release steering, boost and pulse before its eye opens.',
  ],
  echo: ['Time loop', 'Every 42 seconds a wave hits. Wait inside the blue shelter to ride it out.'],
  shaft: [
    'Descent',
    'Steer left and right through the rising gaps. A pulse cannot break the walls.',
  ],
  climb: ['Ascent', 'Climb between falling platforms. The slipstream pushes you sideways.'],
  breach: ['Trench', 'Slip through narrow gates. Watch for breaks between the walls.'],
  watch: [
    'Intercept',
    'Move out of the striped zones before the creature strikes. A pulse cannot stop it.',
  ],
}
export type StoryPlayableCheckpointSpec = {
  operationTitle: string
  badge: string
  mode: FlightKind
}
export function getStoryPlayableCheckpoint(
  node: TimelineSpacetimeNode | string | null | undefined,
): StoryPlayableCheckpointSpec | null {
  const o = charted.get((typeof node === 'string' ? node : node?.id)?.toLowerCase() || '')
  if (
    !o ||
    ![
      'the-forgotten-masses',
      'digital-awakening',
      'the-first-singularities',
      'spork-uprising',
      'snuggaliod-emergence',
      'singularity-battle',
      'corporate-empire',
      'end-of-time',
    ].includes(o.id.split('timelines/')[1])
  )
    return null
  return { operationTitle: o.name, badge: 'PLAYABLE LEVEL · ' + guide[o.flight][0], mode: o.flight }
}
export type Ticket = {
  cleared: string[]
  relays: string[]
  choices: Record<string, number>
  hull: number
  shield: number
  food: number
  sauce: number
  seconds: number
  endings: number[]
  last: string
}
export const blankTicket = (): Ticket => ({
  cleared: [],
  relays: [],
  choices: {},
  hull: 3,
  shield: 4,
  food: 100,
  sauce: 15,
  seconds: 0,
  endings: [],
  last: 'timeline',
})
export const saveKey = 'megameal.snack-box.v1'
export function canFly(t: Ticket, o: Order) {
  const i = actOf(o)
  if (i > 0 && !t.cleared.includes(pass(i - 1).id)) return false
  if (i === 0 && o !== acts[0][0] && !t.cleared.includes('timeline')) return false
  if (i === 0 && o !== acts[0][0] && o !== acts[0][1] && !t.cleared.includes('explainer'))
    return false
  return !o.boss || acts[i].every((a) => a.boss || a.optional || t.cleared.includes(a.id))
}
export function nextStop(t: Ticket) {
  return routes.find((o) => !o.optional && !t.cleared.includes(o.id)) || pass(4)
}
export function decodeTicket(raw: string | null) {
  const t = blankTicket()
  if (!raw) return t
  try {
    const saved = JSON.parse(raw)
    if (!Array.isArray(saved?.cleared)) return t
    for (const o of routes) {
      if (!saved.cleared.includes(o.id) || !canFly(t, o)) continue
      t.cleared.push(o.id)
      if (
        Array.isArray(saved.relays) &&
        saved.relays.includes(o.id) &&
        !o.id.startsWith('redacted/')
      )
        t.relays.push(o.id)
      if (o.choice) t.choices[o.id] = saved.choices?.[o.id] === 1 ? 1 : 0
    }
    if (t.cleared.includes(saved.last)) t.last = saved.last
    if (t.cleared.includes(pass(4).id) && Array.isArray(saved.endings))
      t.endings = [0, 1, 2].filter((v) => saved.endings.includes(v))
    for (const k of ['food', 'shield', 'sauce', 'hull', 'seconds'] as const) {
      const value = saved[k]
      if (Number.isFinite(value))
        t[k] = Math.max(
          k === 'hull' ? 1 : k === 'food' ? 53 : 0,
          Math.min(
            k === 'food' || k === 'seconds' ? value : Math.floor(value),
            { food: 100, shield: 4, sauce: 999, hull: 3, seconds: 1e7 }[k],
          ),
        )
    }
    return t
  } catch {
    return blankTicket()
  }
}
export function lightRelay(t: Ticket, o: Order) {
  if (
    t.sauce < 10 ||
    !t.cleared.includes(o.id) ||
    t.relays.includes(o.id) ||
    o.id.startsWith('redacted/')
  )
    return false
  t.relays.push(o.id)
  t.sauce -= 10
  t.food = 100
  t.hull = 3
  t.shield = 4
  return true
}
export const reach = (t: Ticket) =>
  Object.entries(t.choices).filter(([id, n]) => charted.get(id)?.choice?.[n][2] === 'range').length
export function dock(t: Ticket, o: Order, choice: number) {
  t.last = o.id
  if (!t.cleared.includes(o.id)) {
    t.cleared.push(o.id)
    if (o.choice) {
      t.choices[o.id] = choice
      const gift = o.choice[choice][2]
      if (gift === 'sauce') t.sauce += 6
      if (gift === 'patch') {
        t.hull = 3
        t.shield = 4
      }
      if (gift === 'meal') t.food = 100
    }
  }
  // A minimum departure ration and dry-dock repair keep every checkpoint winnable.
  t.food = Math.min(100, Math.max(53, t.food + 15))
  t.hull = Math.min(3, t.hull + 1)
  t.shield = Math.min(4, Math.max(2, t.shield + 1))
}

const codes = [3, 6, 9, 12, 13, 17, 20, 23, 25, 26, 28, 31]
export const toggle = (lights: number, n: number) => lights ^ (((7 << n) >> 1) & 31)
const firstLights = (o: Order) => codes[routes.indexOf(o) % codes.length]
export function switches(lights: number) {
  // A five-lamp strip has a null space. Only issue patterns reachable from all lit.
  for (let mask = 0; mask < 32; mask++) {
    let state = lights
    const moves: number[] = []
    for (let n = 0; n < 5; n++)
      if (mask & (1 << n)) {
        state = toggle(state, n)
        moves.push(n)
      }
    if (state === 31) return moves
  }
  return []
}
export function startLights(o: Order) {
  return [0, 1, 2, 3, 4].reduce((s, n) => (firstLights(o) & (1 << n) ? toggle(s, n) : s), 31) || 0
}
