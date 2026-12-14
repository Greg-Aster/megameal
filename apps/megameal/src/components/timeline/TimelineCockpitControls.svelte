<script lang="ts">
import { createEventDispatcher } from 'svelte'
import { STAGE_METADATA, STAGE_ORDER } from './timelineLevelMechanics'
import type { TimelineRealmId, TimelineSpacetimeNode } from './timelineSpacetimeGraph'
import {
  type TimelineGameplayPerspective,
  type StoryPlayableCheckpointSpec,
} from './timelineMultiverseModes'

export let isMapMode = false
export let isBannerPresentation = false
export let currentRealmId: TimelineRealmId = 'primordial-seam'
export let unlockedRealms: TimelineRealmId[] = ['primordial-seam']
export let hasLockedWorld = false
export let lockedPlayableSpec: StoryPlayableCheckpointSpec | null = null
export let lockedWorldCleared = false
export let lockedCanDeployBeacon = false
export let lockedHasBeacon = false
export let unlockedCoursesCount = 0
export let beaconCount = 0
export let perspective: TimelineGameplayPerspective = 'space-corridor'
export let quantumSauce = 0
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
  enterlevel: undefined
  deploybeacon: undefined
  ascend: undefined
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
$: canPlay = lockedPlayableSpec && !lockedWorldCleared
$: touchAction = perspective === 'unsquadron-sky' ? 'fire' : perspective === 'space-corridor' ? 'scan' : 'pulse'
$: actionName = touchAction === 'scan' ? currentMeta.actionLabel : touchAction === 'fire' ? 'Fire' : 'Pulse'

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
  <!-- 7-Stage Selector Strip + 4X Clean-Plate Kitchen Beacon & 3D World Launchers -->
  <nav
    aria-label="Timeline game stages"
    class="pointer-events-auto absolute left-2 top-2 z-[7] flex max-w-[calc(100%-9.4rem)] flex-col gap-1 md:left-4 md:top-4 md:max-w-[calc(100%-12rem)] md:gap-1.5"
    data-timeline-interactive
    data-timeline-stage-select
  >
    {#if !isMapMode && perspective === 'space-corridor'}
      <div class="flex flex-wrap items-center gap-0.5 rounded border border-cyan-200/20 bg-slate-950 p-0.5 font-mono md:gap-1 md:p-1">
      {#each STAGE_ORDER as realmId, stageIdx}
        {@const meta = STAGE_METADATA[realmId]}
        {@const active = realmId === currentRealmId}
        {@const unlocked = unlockedRealms.includes(realmId)}
        <button
          type="button"
          class={`rounded px-1.5 py-0.5 text-[0.52rem] font-black uppercase tracking-[0.08em] transition md:px-2 md:py-1 md:text-[0.58rem] md:tracking-[0.12em] ${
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
          <span class="md:hidden">{unlocked ? '' : '🔒'}A{stageIdx + 1}</span>
          <span class="hidden md:inline">{unlocked ? '' : '🔒 '}{meta.code}</span>
        </button>
      {/each}
      </div>
      <div class="hidden max-w-xs rounded border border-cyan-100/15 bg-slate-950/78 px-2.5 py-1.5 font-mono text-[0.62rem] leading-snug text-slate-300 backdrop-blur md:block">
        <span class="font-bold text-amber-200">{currentMeta.code}: {currentMeta.title}</span>
        <span class="mt-0.5 block text-slate-300/90">{currentMeta.rule}</span>
      </div>
    {/if}

    <div
      class={`flex max-w-full flex-wrap items-center gap-1 font-mono text-[0.52rem] font-black uppercase tracking-[0.08em] md:gap-1.5 md:text-[0.56rem] md:tracking-[0.1em] ${perspective !== 'space-corridor' ? 'md:ml-10 md:mt-11' : ''}`}
      data-timeline-interactive
      data-timeline-level-checkpoint
    >
      {#if perspective !== 'space-corridor'}
        <button
          type="button"
          class="rounded border border-cyan-200/80 bg-cyan-950/92 px-2 py-1 text-cyan-100 shadow-[0_0_0.9rem_rgba(34,211,238,0.35)] hover:bg-cyan-800/90 md:px-2.5"
          title="Exit playable stage and return to space expedition (R)"
          data-timeline-ascend-btn
          on:click={() => dispatch('ascend')}
        >
          ▲ SPACE [R]
        </button>
      {:else}
        {#if lockedPlayableSpec && !isMapMode}
          <button
            type="button"
            class="max-w-full truncate rounded border border-amber-300/80 bg-amber-950/92 px-2 py-1 text-amber-100 shadow-[0_0_1rem_rgba(251,191,36,0.38)] hover:bg-amber-800/90 md:px-2.5"
            title={lockedPlayableSpec.operationTitle}
            data-timeline-enter-level-btn
            on:click={() => dispatch('enterlevel')}
          >
            <span class="md:hidden">⚔ {lockedWorldCleared ? 'REPLAY LEVEL' : 'ENTER LEVEL'}</span>
            <span class="hidden md:inline">⚔ {lockedWorldCleared ? `REPLAY LEVEL · ${lockedPlayableSpec.badge.replace('PLAYABLE LEVEL · ', '')} [F]` : `ENTER ${lockedPlayableSpec.badge} [E]`}</span>
          </button>
        {/if}
        {#if hasLockedWorld && (lockedCanDeployBeacon || lockedHasBeacon)}
          {#if lockedHasBeacon}
            <span
              class="rounded border border-yellow-300/70 bg-yellow-950/85 px-2 py-1 text-yellow-200"
              data-timeline-beacon-status="lit"
            >
              ★ BEACON LIT
            </span>
          {:else}
            <button
              type="button"
              class="rounded border border-emerald-300/75 bg-emerald-950/90 px-2 py-1 text-emerald-100 shadow-[0_0_0.9rem_rgba(16,185,129,0.3)] hover:bg-emerald-800/90"
              title="Spend 10 Quantum Sauce to light a Clean-Plate Kitchen Beacon and push back Void Hunger (B)"
              data-timeline-deploy-beacon
              on:click={() => dispatch('deploybeacon')}
            >
              ★ LIGHT BEACON (-10 SAUCE) [B]
            </button>
          {/if}
        {/if}
      {/if}
      <span class="rounded border border-amber-300/35 bg-slate-950/84 px-1.5 py-1 text-amber-200 md:px-2" title="Quantum Sauce & Cosmic Menu Courses">
        SAUCE {quantumSauce} · MENU {unlockedCoursesCount}/5{#if beaconCount > 0} · ★{beaconCount}{/if}
      </span>
    </div>
  </nav>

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

  {#if !isMapMode}
    <div
      class="cockpit-touch-rig pointer-events-none absolute inset-x-0 z-[7] flex items-end justify-between px-2 md:hidden"
      data-timeline-interactive
      data-timeline-cockpit-stick
    >
      <div
        bind:this={stickEl}
        class="cockpit-stick-pad pointer-events-auto relative flex h-16 w-16 touch-none select-none items-center justify-center rounded-full border-2 border-cyan-300/50 bg-slate-950/72 shadow-[0_0_0.85rem_rgba(34,211,238,0.22)]"
        role="application"
        aria-label="Spaceship drift stick"
        on:pointerdown={handleStickDown}
        on:pointermove={handleStickMove}
        on:pointerup={handleStickUp}
        on:pointercancel={handleStickUp}
      >
        <div class="pointer-events-none h-px w-10 bg-cyan-400/25"></div>
        <div class="pointer-events-none absolute h-10 w-px bg-cyan-400/25"></div>
        <div
          class="pointer-events-none absolute h-7 w-7 rounded-full border border-cyan-200 bg-cyan-400/35 shadow-[0_0_0.6rem_rgba(103,232,249,0.55)]"
          style={`transform: translate(${Math.round(stickX * 19)}px, ${Math.round(-stickY * 19)}px)`}
        ></div>
      </div>

      <div class="cockpit-touch-actions pointer-events-auto flex items-center gap-1">
        {#if perspective === 'space-corridor' && hasLockedWorld}
          <button
            type="button"
            aria-label={canPlay ? 'Play level' : 'Read transmission'}
            on:click|stopPropagation={() => dispatch('openstory')}
          >
            <svg width="22" height="22" aria-hidden="true"><use href="/assets/sprites/timeline/helm-icons.svg#{canPlay ? 'play' : 'read'}" /></svg>
          </button>
        {/if}
        <button
          type="button"
          aria-label={actionName}
          aria-pressed={actionActive}
          on:pointerdown|preventDefault|stopPropagation={() => setAction(true)}
          on:pointerup|stopPropagation={() => setAction(false)}
          on:pointercancel|stopPropagation={() => setAction(false)}
          on:pointerleave|stopPropagation={() => setAction(false)}
          on:click={handleActionClick}
        >
          <svg width="22" height="22" aria-hidden="true"><use href="/assets/sprites/timeline/helm-icons.svg#{touchAction}" /></svg>
        </button>
        <button
          type="button"
          aria-label="Hold to boost"
          aria-pressed={isBoosting}
          on:pointerdown|preventDefault|stopPropagation={() => dispatch('boost', { active: true })}
          on:pointerup|stopPropagation={() => dispatch('boost', { active: false })}
          on:pointercancel|stopPropagation={() => dispatch('boost', { active: false })}
        >
          <svg width="22" height="22" aria-hidden="true"><use href="/assets/sprites/timeline/helm-icons.svg#bolt" /></svg>
        </button>
      </div>
    </div>
  {/if}
{/if}

<style>
  @media (orientation: landscape) and (max-height: 519px) and (max-width: 959px) {
    .cockpit-touch-rig { display: flex; }
  }
</style>
