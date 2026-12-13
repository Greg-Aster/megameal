<script lang="ts">
import { createEventDispatcher, onMount } from 'svelte'
import { getLoadedSiteSfxManager } from '../../utils/site-audio-loader'
import { guide } from './timelineMultiverseModes'
import { idle, phase, stepRun, type Run } from './timelineRun'
import { makePainter } from './timelineWarpIntro'

export let run: Run
export let reduced = false
export let active = true
export let storage = true
const send = createEventDispatcher<{ finish: Run; exit: undefined; read: undefined }>()
const pad = idle()
const held = new Set<string>()
let field: HTMLCanvasElement
let surface: HTMLDivElement
let paused = false
let drag = -1
let boost = -1
let cursorX = 0,
  cursorY = 0
let origin = { x: 0, y: 0, shipX: 0, shipY: 0 }
let elapsed = 0
let wasActive = false
let snapshot = readout()

function readout() {
  const a = run.strike
  const warn =
    a?.axis === 'quiet'
      ? 'Release all controls'
      : a?.axis === 'echo'
        ? 'Get inside the blue ring'
        : a?.axis === 'iris'
          ? 'Stay inside the opening'
          : 'Clear the stripes'
  const tip =
    run.o.id === 'explainer' && run.time < 13
      ? run.time < 6
        ? 'Steer into the blue rings'
        : 'Pulse near rocks to deflect them'
      : ''
  return {
    hull: run.ticket.hull,
    shield: run.ticket.shield,
    food: Math.ceil(run.ticket.food),
    sauce: run.ticket.sauce,
    count: run.count,
    progress: Math.min(100, (run.travel / run.o.distance) * 100),
    cool: Math.ceil(run.cool),
    boost: run.boost,
    warn: run.exit
      ? 'Fly into the gold ring'
      : a
        ? warn + (a.left > 0 ? ' · ' + a.left.toFixed(1) : ' · NOW')
        : run.ticket.food < 19
          ? 'Food critical'
          : '',
    info:
      run.fade > 0
        ? run.toast
        : run.travel >= run.o.distance && run.count < run.o.need
          ? 'Collect remaining cargo'
          : tip,
    label: run.o.boss
      ? run.o.boss + ' · ' + phase(run) + '/3'
      : run.o.flight === 'echo'
        ? 'Wave in ' + Math.ceil(Math.max(0, run.warningIn + 6)) + 's'
        : run.o.name,
  }
}
function release() {
  held.clear()
  drag = boost = -1
  Object.assign(pad, idle())
  delete pad.target
}
function pause() {
  release()
  paused = true
  elapsed = 0
}
function resume() {
  release()
  paused = false
  elapsed = 0
  surface.focus({ preventScroll: true })
}
$: if (!active && wasActive) pause()
function press(event: KeyboardEvent) {
  if (!active || event.metaKey || event.altKey || event.ctrlKey) return
  const key = event.key.toLowerCase()
  if (key === 'escape' || key === 'p') {
    if (!event.repeat) paused ? resume() : pause()
    event.preventDefault()
    return
  }
  if (
    paused ||
    !['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'a', 'd', 'w', 's', 'shift', ' '].includes(key)
  )
    return
  event.preventDefault()
  held.add(key)
  if (key === ' ') pad.pulse = true
  else if (key !== 'shift') delete pad.target
}
function dragTo(e: PointerEvent) {
  if (drag !== e.pointerId) return
  const area = surface.getBoundingClientRect()
  cursorX = e.clientX - area.left
  cursorY = e.clientY - area.top
  const rect = field.getBoundingClientRect()
  const absolute = e.pointerType === 'mouse'
  const x = absolute
    ? ((e.clientX - rect.left) * 640) / rect.width
    : origin.shipX + (((e.clientX - origin.x) * 640) / rect.width) * 1.36
  const y = absolute
    ? ((e.clientY - rect.top) * 360) / rect.height
    : origin.shipY + (((e.clientY - origin.y) * 360) / rect.height) * 1.36
  pad.target = { x: Math.max(28, Math.min(612, x)), y: Math.max(32, Math.min(328, y)) }
}
function steer(e: PointerEvent) {
  if (paused || e.button !== 0 || drag >= 0) return
  surface.setPointerCapture(e.pointerId)
  drag = e.pointerId
  origin = { x: e.clientX, y: e.clientY, shipX: run.x, shipY: run.y }
  dragTo(e)
}
function stop(e: PointerEvent) {
  if (drag === e.pointerId) {
    drag = -1
    delete pad.target
  }
  if (boost === e.pointerId) boost = -1
}
function visibility() {
  if (document.hidden) pause()
}

onMount(() => {
  const ctx = field.getContext('2d')
  if (!ctx) return
  const paint = makePainter(ctx)
  let last = performance.now(),
    frame = 0,
    lastUI = 0
  surface.focus({ preventScroll: true })
  function loop(now: number) {
    const dt = Math.min(0.1, (now - last) / 1000)
    last = now
    if (active && !paused) {
      wasActive = true
      elapsed += dt
      pad.x =
        Number(held.has('d') || held.has('arrowright')) - Number(held.has('a') || held.has('arrowleft'))
      pad.y = Number(held.has('s') || held.has('arrowdown')) - Number(held.has('w') || held.has('arrowup'))
      pad.boost = boost !== -1 || held.has('shift')
      while (elapsed >= 1 / 60) {
        stepRun(run, pad, 1 / 60)
        pad.pulse = false
        elapsed -= 1 / 60
      }
      paint(run, reduced)
      if (run.sound) {
        getLoadedSiteSfxManager()?.playIfUnlocked(run.sound)
        run.sound = null
      }
      if (now - lastUI >= 55) {
        snapshot = readout()
        lastUI = now
      }
      if (run.outcome) {
        release()
        send('finish', run)
        return
      }
    }
    frame = requestAnimationFrame(loop)
  }
  frame = requestAnimationFrame(loop)
  document.addEventListener('visibilitychange', visibility)
  return () => {
    cancelAnimationFrame(frame)
    document.removeEventListener('visibilitychange', visibility)
    release()
  }
})
</script>
<svelte:window on:keydown={press} on:keyup={e=>held.delete(e.key.toLowerCase())} on:blur={pause} on:pointerup={stop} on:pointercancel={stop} />

<div class="sb-pilot" data-voyage="flight">
  <div class="sb-instruments">
    <span>Hull <b class="sb-gold">{snapshot.hull}/3</b></span>
    <span>Shield <b>{snapshot.shield}/4</b></span>
    <span class:sb-alarm={snapshot.food<20}>Food <b>{snapshot.food}%</b></span>
    <span>Sauce <b>{snapshot.sauce}</b></span>
    <span>Cargo <b>{snapshot.count}/{run.o.need}</b></span>
    <button type="button" on:click={pause} aria-label="Pause flight">Ⅱ</button>
  </div>
  <div class="sb-field" tabindex="-1" role="application" aria-label="Steer the Snack Box with arrows or drag"
    bind:this={surface} on:pointerdown={steer} on:pointermove={dragTo} on:lostpointercapture={stop}>
    <canvas width="640" height="360" bind:this={field}></canvas>
    <div class="sb-stick" aria-hidden="true"><span>Drag to steer</span></div>
    {#if drag>=0}<div class="sb-pointer" style:left={cursorX+'px'} style:top={cursorY+'px'}></div>{/if}
    <div class="sb-track"><div style:width={snapshot.progress+'%'}></div></div>
  </div>
  <div class="sb-controls">
    <button type="button" class:sb-hot={!snapshot.cool} on:pointerdown={()=>pad.pulse=true}
      on:click={e=>{if(!e.detail)pad.pulse=true}}>Pulse {snapshot.cool?snapshot.cool+'s':''}</button>
    <div role="status" class:sb-alarm={!!snapshot.warn}>
      {snapshot.warn || snapshot.info || snapshot.label}
      <small>Drag or WASD · Space pulses · Shift boosts</small>
    </div>
    <button type="button" class:sb-hot={snapshot.boost}
      on:pointerdown={e=>{boost=e.pointerId;e.currentTarget.setPointerCapture(boost)}}
      on:lostpointercapture={stop}>Boost</button>
  </div>
  {#if paused}
    <div class="sb-curtain">
      <section class="sb-card" aria-label="Flight paused">
        <div class="sb-kicker">Flight paused · {guide[run.o.flight][0]}</div>
        <h2>{run.o.name}</h2>
        <p>{guide[run.o.flight][1]} Collect {run.o.need} glowing items and fly into the gold ring at the end.</p>
        <p>Drag anywhere on the field or steer with WASD or arrows. Space pulses. Hold Shift to boost at extra food cost. Esc pauses.</p>
        <p>{storage?'Leaving restores your last dock.':'Storage unavailable. Keep this page open to keep your ticket.'}</p>
        <div class="sb-actions">
          <button class="sb-hot" type="button" on:click={resume}>Resume</button>
          {#if !run.o.id.startsWith('redacted/')}<button type="button" on:click={()=>send('read')}>View source</button>{/if}
          <button type="button" on:click={()=>send('exit')}>Leave flight</button>
        </div>
      </section>
    </div>
  {/if}
</div>
