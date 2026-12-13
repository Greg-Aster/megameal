// pnpm --dir apps/megameal exec tsx scripts/test-snack-box.ts
import { strict as assert } from 'node:assert'
import data from '../../../packages/shared-data/generated/timeline.json'
import { isPublishedManifestRecord } from '../src/contracts/manifests'
import { buildTimelineSpacetimeGraph } from '../src/components/timeline/timelineSpacetimeGraph'
import { acts, receipts, orderFor, endings } from '../src/components/timeline/timelineOrders'
import {
  blankTicket,
  canFly,
  decodeTicket,
  dock,
  getStoryPlayableCheckpoint,
  lightRelay,
  nextStop,
  pass,
  routes,
  startLights,
  switches,
  toggle,
} from '../src/components/timeline/timelineMultiverseModes'
import { idle, launch, shelter, stepRun, type Run } from '../src/components/timeline/timelineRun'

const graph = buildTimelineSpacetimeGraph(data.items.filter(isPublishedManifestRecord))
assert.equal(new Set(routes.map((o) => o.id)).size, routes.length)
assert.deepEqual(new Set(graph.nodes.map((n) => n.id)), new Set(routes.map((o) => o.id)))
assert.equal(routes.filter((o) => getStoryPlayableCheckpoint(o.id)).length, 8)
assert.equal(routes.filter((o) => o.boss).length, 5)
assert.equal(endings.length, 3)
for (const o of routes) {
  assert(orderFor(graph, o.id))
  assert(receipts[o.id])
  if (o.lock && !o.lock.sequence.length) {
    const state = startLights(o)
    assert.notEqual(state, 31)
    assert.equal(switches(state).reduce(toggle, state), 31)
  }
}
assert.deepEqual(decodeTicket('{'), blankTicket())
assert.deepEqual(decodeTicket('{"cleared":["timelines/end-of-time"]}'), blankTicket())

const dt = 1 / 60
const pad = idle()
const impact = launch(pass(4), blankTicket())
for (let hit = 0; hit < 7; hit++) {
  impact.immune = 0
  impact.rocks.push({ x: impact.x, y: impact.y, vx: 0, vy: 0, r: 14, frame: 1, kind: 'rock' })
  stepRun(impact, pad, dt)
  assert.equal(impact.ticket.shield, Math.max(0, 3 - hit))
}
assert.equal(impact.outcome, 'Hull lost')
const hungry = launch(pass(0), blankTicket())
hungry.ticket.food = 0.01
stepRun(hungry, pad, dt)
assert.equal(hungry.outcome, 'Starved')
const start = blankTicket()
assert.equal(lightRelay(start, routes[0]), false)
assert.equal(canFly(start, pass(0)), false)
assert.equal(canFly(start, acts[1][0]), false)
assert(!canFly(start, acts[0][3]))
const probe = launch(acts[0][1], start)
probe.rocks.push({ x: probe.x + 90, y: probe.y, vx: 0, vy: 0, r: 14, frame: 2, kind: 'cargo' })
stepRun(probe, { ...idle(), pulse: true }, dt)
assert.equal(probe.ticket.sauce, 17)
assert.equal(start.sauce, 15)
assert(probe.cool > 0)

// Fly with ordinary controls. Re-evaluate at 10 Hz, with no future spawn knowledge.
function steer(s: Run, boost: boolean) {
  const input = idle()
  if (s.exit) return { ...input, target: s.exit }
  const a = s.strike
  if (a?.axis === 'quiet' && a.left < 0.9) return input
  const loot = s.rocks.filter(
    (f) => f.kind === 'cargo' && (s.vertical ? (f.y - s.y) * s.dir < 50 : f.x > s.x - 50),
  )
  let x = loot[0]?.x ?? (s.vertical ? 320 : 148),
    y = loot[0]?.y ?? (s.o.flight === 'skim' ? 115 : 180)
  if (s.o.flight === 'skim') y = Math.min(182, y)
  if (s.vertical) y = 180
  else x = Math.min(x, 280)
  if (s.o.flight === 'breach') x = 165
  const wall = s.walls.find((w) => Math.abs(w.pos - (s.vertical ? s.y : s.x)) < 125)
  if (wall) {
    if (s.vertical) x = wall.gap
    else y = wall.gap
  }
  if (a && a.left < 1.25) {
    if (a.axis === 'echo') {
      x = shelter.x
      y = shelter.y
    }
    if (a.axis === 'iris') x = a.mark
    if (a.axis === 'safe') y = a.mark
    if (a.axis === 'x') x = a.mark > 320 ? a.mark - 95 : a.mark + 95
    if (a.axis === 'y') y = a.mark > 180 ? a.mark - 96 : a.mark + 96
  }
  if (s.cool > 0.1 && !s.scan && (!a || a.axis === 'x')) {
    for (const rock of s.rocks) {
      if (rock.kind === 'cargo') continue
      const dx = rock.x - s.x,
        dy = rock.y - s.y
      if (!s.vertical && !wall && dx > -14 && dx < 98 && Math.abs(dy) < 49)
        y = s.y + (dy > 0 ? -74 : 74)
      if (s.vertical && !wall && Math.abs(dy) < 76 && Math.abs(dx) < 47)
        x = s.x + (dx > 0 ? -74 : 74)
    }
  }
  input.target = { x, y }
  input.boost = boost && s.ticket.food > 52
  input.pulse = s.rocks.some((f) => f.kind === 'rock' && Math.hypot(f.x - s.x, f.y - s.y) < 96)
  return input
}
for (const all of [false, true]) {
  let t = blankTicket(),
    hits = 0,
    flights = 0,
    loot = 0
  for (const [i, act] of acts.entries()) {
    assert(!canFly(t, pass(i)))
    for (const o of act) {
      if (o.optional && !all) continue
      if (!all) assert.equal(nextStop(t).id, o.id)
      assert(canFly(t, o))
      if (o.distance) {
        const s = launch(o, t)
        flights++
        let input = idle()
        for (let frame = 0; frame < 60 * (o.distance + 100) && !s.outcome; frame++) {
          if (frame % 6 === 0) input = steer(s, false)
          stepRun(s, input, dt)
          input.pulse = false
        }
        assert.equal(
          s.outcome,
          'Docked',
          o.name +
            ' after ' +
            s.time.toFixed(1) +
            's, ' +
            s.count +
            ' salvaged, ' +
            s.hits +
            ' hits',
        )
        hits += s.hits
        loot += s.count
        t = s.ticket
      }
      dock(t, o, Number(all))
      if (o.boss || o.id === 'qarnivor-snuggloid-emergence') {
        if (all) {
          assert(lightRelay(t, o))
          assert(!lightRelay(t, o))
        }
      }
      assert.deepEqual(decodeTicket(JSON.stringify(t)), t)
    }
    assert(t.cleared.includes(pass(i).id))
  }
  console.log({
    stops: t.cleared.length,
    flights,
    seconds: t.seconds.toFixed(1),
    loot,
    hits,
    relays: t.relays.length,
  })
}

// Passive drift is never enough to complete a flight, even when it collects the quota.
for (const o of routes.filter((stop) => stop.distance)) {
  const unattended = launch(o, blankTicket())
  for (let n = 0; n < 60 * 260 && !unattended.outcome; n++) stepRun(unattended, idle(), dt)
  assert.notEqual(unattended.outcome, 'Docked', o.name)
}
const normal = launch(routes[1], blankTicket())
const boosted = launch(routes[1], blankTicket())
stepRun(normal, idle(), dt)
stepRun(boosted, { ...idle(), boost: true }, dt)
assert(boosted.travel > normal.travel && boosted.ticket.food < normal.ticket.food)
const watch = routes.find((o) => o.flight === 'quiet')!
for (const moving of [false, true]) {
  const ship = launch(watch, blankTicket())
  ship.strike = { axis: 'quiet', left: dt, mark: 0, span: 0, hit: false }
  stepRun(ship, { ...idle(), x: Number(moving) }, dt)
  assert.equal(ship.hits, Number(moving))
}
const echo = routes.find((o) => o.flight === 'echo')!
for (const safe of [false, true]) {
  const ship = launch(echo, blankTicket())
  ship.strike = { axis: 'echo', left: dt, mark: 0, span: 0, hit: false }
  ship.x = safe ? shelter.x : 500
  stepRun(ship, idle(), dt)
  assert.equal(ship.hits, Number(!safe))
}
