<script lang="ts">
import { createEventDispatcher } from 'svelte'
import type { TimelineSpacetimeNode } from './timelineSpacetimeGraph'

export let isMapMode = false
export let isBannerPresentation = false
export let retrocausalNode: TimelineSpacetimeNode | null = null
export let selectedRedactedNode: TimelineSpacetimeNode | null = null
export let isBoosting = false

const dispatch = createEventDispatcher<{
  steer: { x: number; y: number }
  throttle: { value: number }
  jump: undefined
  boost: { active: boolean }
  dismissredacted: undefined
}>()

let stickEl: HTMLDivElement | null = null
let stickPointerId: number | null = null
let stickX = 0
let stickY = 0
let throttleVal = 0

function updateStickFromPointer(clientX: number, clientY: number) {
  if (!stickEl) return
  const rect = stickEl.getBoundingClientRect()
  const radius = Math.max(1, rect.width * 0.42)
  const dx = (clientX - (rect.left + rect.width / 2)) / radius
  const dy = (clientY - (rect.top + rect.height / 2)) / radius
  const mag = Math.hypot(dx, dy)
  const clampedMag = Math.min(1, mag)
  const scale = mag > 0.001 ? clampedMag / mag : 0
  stickX = dx * scale
  stickY = -dy * scale
  dispatch('steer', { x: stickX, y: stickY })
}

function handleStickDown(event: PointerEvent) {
  if (!stickEl) return
  event.preventDefault()
  event.stopPropagation()
  stickPointerId = event.pointerId
  stickEl.setPointerCapture(event.pointerId)
  updateStickFromPointer(event.clientX, event.clientY)
}

function handleStickMove(event: PointerEvent) {
  if (stickPointerId !== event.pointerId) return
  event.preventDefault()
  event.stopPropagation()
  updateStickFromPointer(event.clientX, event.clientY)
}

function handleStickUp(event: PointerEvent) {
  if (stickPointerId !== event.pointerId) return
  try {
    stickEl?.releasePointerCapture(event.pointerId)
  } catch {
    // Capture may already have ended.
  }
  stickPointerId = null
  stickX = 0
  stickY = 0
  dispatch('steer', { x: 0, y: 0 })
}

function setThrottle(value: number) {
  throttleVal = value
  dispatch('throttle', { value })
}
</script>

{#if !isBannerPresentation}
  <!-- Retrocausal Jump Rift CTA when approaching or locked onto a time-loop node -->
  {#if !isMapMode && retrocausalNode && retrocausalNode.retrocausalTargetIndex !== null}
    <div
      class="pointer-events-auto absolute left-1/2 top-14 z-[7] -translate-x-1/2"
      data-timeline-interactive
      data-timeline-rift-jump
    >
      <button
        type="button"
        class="flex items-center gap-2 rounded border border-fuchsia-300/65 bg-slate-950/90 px-3 py-1.5 font-mono text-[0.65rem] font-black uppercase tracking-[0.14em] text-fuchsia-200 shadow-[0_0_1.2rem_rgba(232,121,249,0.4)] transition hover:border-fuchsia-200 hover:bg-fuchsia-950/80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-fuchsia-200"
        on:click={() => dispatch('jump')}
      >
        <span class="h-2 w-2 animate-pulse rounded-full bg-fuchsia-400"></span>
        <span>[J] Jump Rift · {retrocausalNode.retrocausalLabel ?? 'Retrocausal Arc'}</span>
      </button>
    </div>
  {/if}

  <!-- REDACTED Pruned Branch Lockout Readout -->
  {#if selectedRedactedNode}
    <aside
      class="pointer-events-auto absolute left-1/2 top-24 z-[8] w-[min(22rem,calc(100%-2rem))] -translate-x-1/2 rounded border border-rose-400/60 bg-slate-950/92 p-3 font-mono text-xs text-rose-100 shadow-[0_0_1.6rem_rgba(251,113,133,0.35)] backdrop-blur"
      data-timeline-interactive
      data-timeline-redacted-notice
    >
      <div class="flex items-center justify-between gap-2 text-[0.62rem] font-black uppercase tracking-[0.16em] text-rose-400">
        <span>{selectedRedactedNode.title}</span>
        <button
          type="button"
          class="rounded border border-rose-400/40 px-1.5 py-0.5 text-[0.6rem] text-rose-200 hover:border-rose-200"
          on:click={() => dispatch('dismissredacted')}
        >
          ESC
        </button>
      </div>
      <p class="mt-1.5 leading-relaxed text-slate-200">
        {selectedRedactedNode.redactedHint}
      </p>
      <div class="mt-2 flex items-center justify-between text-[0.6rem] uppercase tracking-[0.12em] text-rose-300/80">
        <span>STATUS: PRUNED TIMELINE</span>
        <span>CHR FAULT: CRITICAL</span>
      </div>
    </aside>
  {/if}

  <!-- Mobile Portrait & Mobile Landscape Touch Cockpit Controls -->
  {#if !isMapMode}
    <div
      class="cockpit-touch-rig pointer-events-none absolute inset-x-0 bottom-28 z-[7] flex items-end justify-between px-3 md:hidden"
      data-timeline-interactive
      data-timeline-cockpit-stick
    >
      <!-- Left: Virtual Starfighter Flight Stick (Yaw & Pitch) -->
      <div
        bind:this={stickEl}
        class="pointer-events-auto relative flex h-24 w-24 touch-none select-none items-center justify-center rounded-full border-2 border-cyan-300/50 bg-slate-950/75 shadow-[0_0_1rem_rgba(34,211,238,0.22)]"
        role="application"
        aria-label="Spaceship steering stick"
        on:pointerdown={handleStickDown}
        on:pointermove={handleStickMove}
        on:pointerup={handleStickUp}
        on:pointercancel={handleStickUp}
      >
        <div class="pointer-events-none h-px w-14 bg-cyan-400/25"></div>
        <div class="pointer-events-none absolute h-14 w-px bg-cyan-400/25"></div>
        <div
          class="pointer-events-none absolute h-9 w-9 rounded-full border border-cyan-200 bg-cyan-400/35 shadow-[0_0_0.7rem_rgba(103,232,249,0.55)]"
          style={`transform: translate(${Math.round(stickX * 26)}px, ${Math.round(-stickY * 26)}px)`}
        ></div>
        <span class="pointer-events-none absolute bottom-1 font-mono text-[0.52rem] font-bold uppercase tracking-widest text-cyan-200/80">
          STEER
        </span>
      </div>

      <!-- Right: Throttle / Reverse / Warp Boost Touch Triggers -->
      <div class="pointer-events-auto flex flex-col gap-1.5 font-mono text-[0.62rem] font-black uppercase tracking-[0.14em]">
        <button
          type="button"
          class={`h-11 w-20 touch-none select-none rounded border transition ${
            throttleVal > 0
              ? 'border-cyan-200 bg-cyan-500/35 text-white'
              : 'border-cyan-300/45 bg-slate-950/80 text-cyan-100'
          }`}
          on:pointerdown|preventDefault|stopPropagation={() => setThrottle(1)}
          on:pointerup|stopPropagation={() => setThrottle(0)}
          on:pointercancel|stopPropagation={() => setThrottle(0)}
          on:pointerleave|stopPropagation={() => setThrottle(0)}
        >
          THRUST ▲
        </button>
        <div class="flex gap-1.5">
          <button
            type="button"
            class={`h-10 w-10 touch-none select-none rounded border transition ${
              throttleVal < 0
                ? 'border-amber-200 bg-amber-500/35 text-white'
                : 'border-cyan-300/35 bg-slate-950/80 text-slate-200'
            }`}
            aria-label="Reverse thrust"
            on:pointerdown|preventDefault|stopPropagation={() => setThrottle(-0.7)}
            on:pointerup|stopPropagation={() => setThrottle(0)}
            on:pointercancel|stopPropagation={() => setThrottle(0)}
            on:pointerleave|stopPropagation={() => setThrottle(0)}
          >
            ▼
          </button>
          <button
            type="button"
            class={`h-10 w-10 touch-none select-none rounded border transition ${
              isBoosting
                ? 'border-amber-300 bg-amber-400/40 text-amber-50'
                : 'border-amber-300/45 bg-slate-950/80 text-amber-200'
            }`}
            aria-label="Warp boost"
            on:pointerdown|preventDefault|stopPropagation={() => {
              dispatch('boost', { active: true })
              setThrottle(1)
            }}
            on:pointerup|stopPropagation={() => {
              dispatch('boost', { active: false })
              setThrottle(0)
            }}
            on:pointercancel|stopPropagation={() => {
              dispatch('boost', { active: false })
              setThrottle(0)
            }}
          >
            ⚡
          </button>
        </div>
      </div>
    </div>
  {/if}
{/if}

<style>
  @media (orientation: landscape) and (max-height: 560px) {
    .cockpit-touch-rig {
      bottom: 4.5rem;
      padding-left: 1rem;
      padding-right: 1rem;
    }
  }
</style>
