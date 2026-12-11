<script lang="ts">
import { createEventDispatcher } from 'svelte'
import { STAGE_METADATA, STAGE_ORDER } from './timelineLevelMechanics'
import type { TimelineRealmId, TimelineSpacetimeNode } from './timelineSpacetimeGraph'
import type { TimelineGameplayPerspective, TimelineMissionSubMode } from './timelineMultiverseModes'

export let isMapMode = false
export let isBannerPresentation = false
export let currentRealmId: TimelineRealmId = 'primordial-seam'
export let unlockedRealms: TimelineRealmId[] = ['primordial-seam']
export let hasLockedWorld = false
export let lockedNodeTitle = ''
export let perspective: TimelineGameplayPerspective = 'space-corridor'
export let quantumSauce = 0
export let conqueredCount = 0
export let totalPublished = 37
export let outpostCount = 0
export let voidCorruptionPct = 68
export let canBuildOutpost = false
export let statusToast = ''
export let retrocausalNode: TimelineSpacetimeNode | null = null
export let selectedRedactedNode: TimelineSpacetimeNode | null = null
export let isBoosting = false
export let actionActive = false

const dispatch = createEventDispatcher<{
  steer: { x: number; y: number }
  action: { active: boolean }
  actionpulse: undefined
  selectstage: { realmId: TimelineRealmId }
  descend: { mode?: TimelineMissionSubMode }
  ascend: undefined
  buildoutpost: undefined
  jump: undefined
  boost: { active: boolean }
  openstory: undefined
  dismissredacted: undefined
}>()

let stickEl: HTMLDivElement | null = null
let stickPointerId: number | null = null
let stickX = 0
let stickY = 0
let actionHeldLocally = false
let actionDownAt = 0

$: currentMeta = STAGE_METADATA[currentRealmId]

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

function setAction(active: boolean) {
  if (active) {
    actionHeldLocally = true
    actionDownAt = performance.now()
    dispatch('action', { active: true })
  } else {
    if (!actionHeldLocally) return
    actionHeldLocally = false
    const elapsed = performance.now() - actionDownAt
    dispatch('action', { active: false })
    if (elapsed < 120) {
      dispatch('actionpulse')
    }
  }
}

function handleActionClick(event: MouseEvent) {
  if (event.detail === 0) {
    dispatch('actionpulse')
  }
}
</script>

{#if !isBannerPresentation}
  <!-- 7-Stage Selector Strip (lets players jump between genuinely distinct game levels!) -->
  {#if !isMapMode}
    <nav
      aria-label="Timeline game stages"
      class="pointer-events-auto absolute left-3 top-3 z-[7] flex max-w-[calc(100%-11rem)] flex-col gap-1.5 md:left-4 md:top-4"
      data-timeline-interactive
      data-timeline-stage-select
    >
      <div class="flex flex-wrap items-center gap-1 rounded border border-cyan-200/20 bg-slate-950/82 p-1 font-mono backdrop-blur">
        {#each STAGE_ORDER as realmId}
          {@const meta = STAGE_METADATA[realmId]}
          {@const active = realmId === currentRealmId}
          {@const unlocked = unlockedRealms.includes(realmId)}
          <button
            type="button"
            class={`rounded px-2 py-1 text-[0.58rem] font-black uppercase tracking-[0.12em] transition ${
              active
                ? 'border border-cyan-300/70 bg-cyan-400/25 text-cyan-100 shadow-[0_0_0.6rem_rgba(34,211,238,0.3)]'
                : unlocked
                  ? 'border border-transparent text-slate-300 hover:border-cyan-200/25 hover:text-white'
                  : 'cursor-not-allowed border border-transparent text-slate-500/75 opacity-65'
            }`}
            title={unlocked ? `${meta.code}: ${meta.title}` : `${meta.code}: ${meta.title} (Locked — charge Warp Gate to unlock)`}
            aria-current={active ? 'step' : undefined}
            aria-disabled={!unlocked}
            on:click={() => dispatch('selectstage', { realmId })}
          >
            {unlocked ? '' : '🔒 '}{meta.code}
          </button>
        {/each}
      </div>
      <div class="hidden max-w-xs rounded border border-cyan-100/15 bg-slate-950/78 px-2.5 py-1.5 font-mono text-[0.62rem] leading-snug text-slate-300 backdrop-blur md:block">
        <span class="font-bold text-amber-200">{currentMeta.code}: {currentMeta.title}</span>
        <span class="mt-0.5 block text-slate-300/90">{currentMeta.rule}</span>
      </div>
    </nav>
  {:else}
    <!-- 4X Star Chart Conquest Command Bar -->
    <aside
      aria-label="4X Sector Conquest Telemetry"
      class="pointer-events-auto absolute left-3 top-3 z-[7] flex max-w-[calc(100%-12rem)] flex-wrap items-center gap-1.5 rounded border border-emerald-300/35 bg-slate-950/88 px-2.5 py-1.5 font-mono text-[0.58rem] uppercase tracking-[0.11em] text-slate-100 shadow-[0_0_1.2rem_rgba(16,185,129,0.22)] backdrop-blur md:left-4 md:top-4"
      data-timeline-interactive
      data-timeline-4x-hud
    >
      <span class="font-black text-emerald-300">4X CONQUEST: {conqueredCount}/{totalPublished}</span>
      <span class="text-slate-500">·</span>
      <span class="font-bold text-amber-300">SAUCE: {quantumSauce}</span>
      <span class="text-slate-500">·</span>
      <span class="font-bold text-yellow-200">CITADELS: {outpostCount}</span>
      <span class="text-slate-500">·</span>
      <span class="font-bold text-rose-300">VOID HUNGER: {voidCorruptionPct}%</span>
      {#if hasLockedWorld}
        <button
          type="button"
          class="ml-1 rounded border border-cyan-300/65 bg-cyan-950/85 px-2 py-0.5 font-black text-cyan-100 hover:border-cyan-100 hover:bg-cyan-800/80"
          title="Drop from 4X Star Chart into Planetary / Singularity Action Stage (F)"
          data-timeline-4x-descend
          on:click={() => dispatch('descend', {})}
        >
          ▼ DESCEND TO {lockedNodeTitle.slice(0, 16) || 'WORLD'} [F]
        </button>
      {/if}
      {#if canBuildOutpost}
        <button
          type="button"
          class="rounded border border-amber-300/70 bg-amber-950/85 px-2 py-0.5 font-black text-amber-100 hover:border-amber-100 hover:bg-amber-800/80"
          title="Spend 10 Quantum Sauce to fortify this conquered world with a 4X Relay Citadel (B)"
          data-timeline-4x-outpost
          on:click={() => dispatch('buildoutpost')}
        >
          ★ BUILD CITADEL (10 SAUCE) [B]
        </button>
      {/if}
    </aside>
  {/if}

  <!-- Multidimensional Perspective Mode Switcher & Descent/Ascent Action Strip -->
  {#if !isMapMode}
    <div
      class="pointer-events-auto absolute left-4 top-16 z-[7] flex flex-wrap items-center gap-1 font-mono text-[0.55rem] font-black uppercase tracking-[0.09em] md:left-14 md:top-[4.25rem]"
      data-timeline-interactive
      data-timeline-perspective-bar
    >
      {#if perspective === 'space-corridor'}
        {#if hasLockedWorld}
          <button
            type="button"
            class="rounded border border-amber-300/75 bg-amber-950/88 px-2.5 py-1 text-amber-100 shadow-[0_0_0.9rem_rgba(251,191,36,0.35)] hover:bg-amber-800/85"
            title="Drop into low planetary horizon / cavern shaft / singularity cockpit stage (F)"
            data-timeline-descend-btn
            on:click={() => dispatch('descend', {})}
          >
            ▼ PLANET DESCENT [F]
          </button>
        {/if}
        <button
          type="button"
          class="rounded border border-cyan-300/45 bg-slate-950/82 px-2 py-1 text-cyan-200 hover:border-cyan-200 hover:text-white"
          title="Enter Atmospheric Planet-Horizon Sidescroller"
          on:click={() => dispatch('descend', { mode: 'planet-horizon' })}
        >
          HORIZON SKIM [1]
        </button>
        <button
          type="button"
          class="rounded border border-emerald-300/45 bg-slate-950/82 px-2 py-1 text-emerald-200 hover:border-emerald-200 hover:text-white"
          title="Enter Metroid-Style Subterranean Vertical Shaft"
          on:click={() => dispatch('descend', { mode: 'metroid-shaft' })}
        >
          METROID SHAFT [2]
        </button>
        <button
          type="button"
          class="rounded border border-fuchsia-300/45 bg-slate-950/82 px-2 py-1 text-fuchsia-200 hover:border-fuchsia-200 hover:text-white"
          title="Enter 1st-Person Cockpit Singularity Racer"
          on:click={() => dispatch('descend', { mode: 'cockpit-racer' })}
        >
          1ST-PERSON RACER [3]
        </button>
        <button
          type="button"
          class="rounded border border-sky-300/55 bg-slate-950/82 px-2 py-1 text-sky-200 hover:border-sky-200 hover:text-white"
          title="Enter U.N. Squadron Multi-Layer Cloud & Diagonal Stratosphere Climb (4)"
          on:click={() => dispatch('descend', { mode: 'unsquadron-sky' })}
        >
          U.N. SQUADRON [4]
        </button>
      {:else}
        <button
          type="button"
          class="rounded border border-cyan-200/80 bg-cyan-950/90 px-2.5 py-1 text-cyan-100 shadow-[0_0_0.9rem_rgba(34,211,238,0.35)] hover:bg-cyan-800/90"
          title="Ascend back to Space Overworld / 4X Sector Chart (R)"
          data-timeline-ascend-btn
          on:click={() => dispatch('ascend')}
        >
          ▲ ASCEND TO ORBIT [R]
        </button>
        <button
          type="button"
          class={`rounded border px-2 py-1 ${perspective === 'planet-horizon' ? 'border-amber-300 bg-amber-500/30 text-amber-50' : 'border-slate-600/60 bg-slate-950/80 text-slate-300'}`}
          on:click={() => dispatch('descend', { mode: 'planet-horizon' })}
        >
          1·HORIZON
        </button>
        <button
          type="button"
          class={`rounded border px-2 py-1 ${perspective === 'metroid-shaft' ? 'border-emerald-300 bg-emerald-500/30 text-emerald-50' : 'border-slate-600/60 bg-slate-950/80 text-slate-300'}`}
          on:click={() => dispatch('descend', { mode: 'metroid-shaft' })}
        >
          2·SHAFT
        </button>
        <button
          type="button"
          class={`rounded border px-2 py-1 ${perspective === 'cockpit-racer' ? 'border-fuchsia-300 bg-fuchsia-500/30 text-fuchsia-50' : 'border-slate-600/60 bg-slate-950/80 text-slate-300'}`}
          on:click={() => dispatch('descend', { mode: 'cockpit-racer' })}
        >
          3·COCKPIT
        </button>
        <button
          type="button"
          class={`rounded border px-2 py-1 ${perspective === 'unsquadron-sky' ? 'border-sky-300 bg-sky-500/30 text-sky-50' : 'border-slate-600/60 bg-slate-950/80 text-slate-300'}`}
          on:click={() => dispatch('descend', { mode: 'unsquadron-sky' })}
        >
          4·SQUADRON
        </button>
        <span class="rounded border border-amber-300/35 bg-slate-950/82 px-2 py-1 text-amber-200">
          SAUCE: {quantumSauce}
        </span>
      {/if}
    </div>
  {/if}

  {#if statusToast}
    <div
      class="pointer-events-none absolute left-1/2 top-24 z-[9] -translate-x-1/2 rounded border border-amber-300/70 bg-slate-950/92 px-3 py-1 font-mono text-[0.62rem] font-black uppercase tracking-[0.13em] text-amber-200 shadow-[0_0_1.2rem_rgba(251,191,36,0.35)]"
      role="status"
    >
      {statusToast}
    </div>
  {/if}

  <!-- Retrocausal Jump Rift CTA when approaching a time-loop node -->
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

  <!-- Mobile Portrait & Mobile Landscape Touch Controls (seated cleanly above the slider-free cockpit dock) -->
  {#if !isMapMode}
    <div
      class="cockpit-touch-rig pointer-events-none absolute inset-x-0 bottom-24 z-[7] flex items-end justify-between px-3 md:hidden"
      data-timeline-interactive
      data-timeline-cockpit-stick
    >
      <div
        bind:this={stickEl}
        class="pointer-events-auto relative flex h-24 w-24 touch-none select-none items-center justify-center rounded-full border-2 border-cyan-300/50 bg-slate-950/75 shadow-[0_0_1rem_rgba(34,211,238,0.22)]"
        role="application"
        aria-label="Spaceship drift stick"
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
          DRIFT
        </span>
      </div>

      <!-- Right: Read Locked World + Stage Action + Warp Boost -->
      <div class="pointer-events-auto flex flex-col gap-1.5 font-mono text-[0.58rem] font-black uppercase tracking-[0.12em]">
        {#if hasLockedWorld}
          <button
            type="button"
            class="h-10 w-24 touch-none select-none rounded border border-emerald-300/70 bg-emerald-950/85 px-1.5 text-emerald-100 shadow-[0_0_0.8rem_rgba(52,211,153,0.3)] transition active:bg-emerald-500/40"
            on:click|stopPropagation={() => dispatch('openstory')}
          >
            📖 READ
          </button>
        {/if}
        <button
          type="button"
          class={`h-11 w-24 touch-none select-none rounded border px-1.5 transition ${
            actionActive
              ? 'border-cyan-200 bg-cyan-500/35 text-white'
              : 'border-cyan-300/45 bg-slate-950/80 text-cyan-100'
          }`}
          on:pointerdown|preventDefault|stopPropagation={() => setAction(true)}
          on:pointerup|stopPropagation={() => setAction(false)}
          on:pointercancel|stopPropagation={() => setAction(false)}
          on:pointerleave|stopPropagation={() => setAction(false)}
          on:click={handleActionClick}
        >
          {currentMeta.actionLabel}
        </button>
        <button
          type="button"
          class={`h-10 w-24 touch-none select-none rounded border transition ${
            isBoosting
              ? 'border-amber-300 bg-amber-400/40 text-amber-50'
              : 'border-amber-300/45 bg-slate-950/80 text-amber-200'
          }`}
          on:pointerdown|preventDefault|stopPropagation={() => dispatch('boost', { active: true })}
          on:pointerup|stopPropagation={() => dispatch('boost', { active: false })}
          on:pointercancel|stopPropagation={() => dispatch('boost', { active: false })}
        >
          ⚡ BOOST
        </button>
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
