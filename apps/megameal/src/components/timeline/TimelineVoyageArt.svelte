<script lang="ts">
import { onMount } from 'svelte'
import { createTimelineChrBank, type TimelineAnimatedSpriteId } from './timelineStarChr'
import { backdrop, stamp, stars } from './timelineWarpIntro'
import { acts, type Order } from './timelineOrders'
import { canFly, type Ticket } from './timelineMultiverseModes'

export let title = false
export let origin = false
export let reduced = false
export let departure = ''
export let sector = 0
export let closing = false
export let ticket: Ticket
export let selected: Order
export let choose: (o: Order) => void
export let chart = false
let sky: HTMLCanvasElement, route: HTMLCanvasElement
let width = 1,
  height = 1
let bank: ReturnType<typeof createTimelineChrBank>
const planets: TimelineAnimatedSpriteId[] = [
  'planet-terran',
  'planet-ringed',
  'planet-ice',
  'planet-volcanic',
  'singularity-binary',
]
const enemies: TimelineAnimatedSpriteId[] = [
  'landmark-void-manta',
  'horror-nautilus',
  'horror-dreadnought',
  'landmark-burger-train',
  'horror-eye-ring',
]
const extras: TimelineAnimatedSpriteId[] = [
  'derelict-satellite',
  'derelict-gantry',
  'derelict-crescent',
  'landmark-diner',
  'singularity-quasar',
]
let previous = '',
  movedAt = 0,
  fromX = 0,
  fromY = 0
function point(i: number, n: number) {
  const columns = n <= 5 ? n : n > 10 ? 5 : Math.ceil(n / 2)
  const row = Math.floor(i / columns),
    rows = Math.ceil(n / columns)
  const width = Math.min(columns, n - row * columns)
  const ratio = ((i % columns) + 0.5) / width
  return [8 + (row % 2 ? 1 - ratio : ratio) * 84, 8 + ((row + 0.5) * 84) / rows + Math.sin(i * 2.4) * 8]
}
function plot(t: number) {
  const c = route.getContext('2d')
  if (!c) return
  const all = acts[sector]
  const xy = (i: number) => point(i, all.length).map((n, k) => n * (k ? 2.8 : 5))
  c.imageSmoothingEnabled = false
  c.clearRect(0, 0, 500, 280)
  c.setLineDash([4, 4])
  c.beginPath()
  all.forEach((_, i) => {
    const [x, y] = xy(i)
    c.lineTo(x, y)
  })
  c.strokeStyle = '#7dbddc'
  c.lineWidth = 2
  c.stroke()
  const at = Math.max(
    0,
    all.findIndex((o) => ticket.last === o.id),
  )
  const [x, y] = xy(at)
  bank ??= createTimelineChrBank()
  all.forEach((o, i) => {
    const [cx, cy] = xy(i)
    c.save()
    c.translate(cx, cy)
    const id = o.boss
      ? enemies[sector]
      : o.optional
        ? 'redacted-monolith'
        : i % 2
          ? extras[sector]
          : planets[sector]
    if (o.boss && sector === 2) stamp(c, 12 + (Math.floor(t * 4) % 4), 0, 0, 50)
    else bank.drawAnimatedSprite(c, id, o.boss ? 55 : 43, t, i, { allowGlitch: false })
    c.restore()
  })
  if (previous !== ticket.last) {
    const start = all.findIndex((o) => o.id === departure)
    movedAt = t
    previous = ticket.last
    const [sx, sy] = start < 0 ? [-30, y] : xy(start)
    fromX = sx - 29
    fromY = sy - 29
  }
  const ratio = reduced ? 1 : Math.min(1, (t - movedAt) * 1.5)
  const shipX = fromX + (x - 29 - fromX) * ratio
  const shipY = fromY + (y - 29 - fromY) * ratio
  stamp(c, Math.floor(t * 7) % 4, shipX, shipY + Math.sin(t * 3) * 2, 52)
}
onMount(() => {
  let frame = 0,
    stampTime = -500
  function update(ms: number) {
    frame = requestAnimationFrame(update)
    if (ms - stampTime < 65 || document.hidden) return
    stampTime = ms
    const t = reduced ? 0 : ms * 0.001
    const c = sky.getContext('2d')
    if (!c) return
    const h = 432,
      w = Math.max(1, Math.round((h * width) / Math.max(1, height)))
    if (sky.width !== w) sky.width = w
    c.imageSmoothingEnabled = false
    backdrop(c, closing ? 'closing' : title || origin ? 'first-light' : 'orbits', sector, w, h)
    if (!closing) stars(c, w, h, t * 0.21)
    if (title) {
      const tall = w < h
      stamp(
        c,
        Math.floor(t * 7) % 4,
        w * (tall ? 0.72 : 0.695),
        h * (tall ? 0.55 : 0.53) + Math.sin(t * 2.2) * 4,
        Math.min(235, w * 0.37),
      )
    } else if (!closing) {
      c.fillStyle = '#03062163'
      c.fillRect(0, 0, w, h)
    }
    if (chart && route) plot(t)
    else previous = ''
  }
  frame = requestAnimationFrame(update)
  return () => cancelAnimationFrame(frame)
})
</script>

<div class="sb-sky" bind:clientWidth={width} bind:clientHeight={height}>
  <canvas width="768" height="432" bind:this={sky} aria-hidden="true"></canvas>
</div>
{#if chart}
  <nav class="sb-map" aria-label="Choose a signal">
    <canvas width="500" height="280" bind:this={route} aria-hidden="true"></canvas>
    {#each acts[sector] as stop,i}
      {@const xy=point(i,acts[sector].length)}
      {@const done=ticket.cleared.includes(stop.id)}
      <button type="button" style:left={xy[0]+'%'} style:top={xy[1]+'%'} class:sb-boss={stop.boss}
        class:sb-lit={done} class:sb-secret={stop.optional} aria-pressed={selected===stop}
        aria-label={stop.name+(done?', recovered':!canFly(ticket,stop)?', locked':stop.optional?', optional':'')}
        title={stop.name} on:click={()=>choose(stop)}>
        <span>{ticket.relays.includes(stop.id)?'★':done?'✓':stop.boss?'!':stop.optional?'?':String(i+1).padStart(2,'0')}</span>
      </button>
    {/each}
  </nav>
{/if}
