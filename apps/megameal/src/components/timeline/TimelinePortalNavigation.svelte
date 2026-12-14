<script lang="ts">
import { formatTimelineYear } from '@merkin/shared-content'
import { createEventDispatcher } from 'svelte'
import TimelineCameraPanControls from './TimelineCameraPanControls.svelte'
import TimelineMotionControls from './TimelineMotionControls.svelte'
import TimelineViewModeButton from './TimelineViewModeButton.svelte'
import { STAGE_METADATA } from './timelineLevelMechanics'
import type {
  TimelinePortalEraSegment,
  TimelinePortalEvent,
} from './timelinePortalCarouselModel'
import type { TimelineAutopilotPhase } from './timelinePortalFlight'
import type { TimelineRealmId } from './timelineSpacetimeGraph'

type TimelineViewMode = 'travel' | 'map'

export let activeEraSegment: TimelinePortalEraSegment | null = null
export let activeTimelineEvent: TimelinePortalEvent | null = null
export let currentRealmId: TimelineRealmId = 'primordial-seam'
export let viewMode: TimelineViewMode = 'travel'
export let isMapMode = false
export let isBannerPresentation = false
export let autopilotEnabled = false
export let autopilotPhase: TimelineAutopilotPhase = 'manual'
export let isBoosting = false
export let boostDisabled = false
export let actionActive = false
export let timelineDockStyle = ''
export let cameraPanStep = 0.2
export let idleHint = ''
export let canReadLocked = false

const dispatch = createEventDispatcher<{
  pan: { x: number; y: number }
  thrust: { x: number; y: number }
  nudge: { x: number; y: number }
  action: { active: boolean }
  actionpulse: undefined
  zoom: { multiplier: number }
  orbit: { x: number; y: number }
  reset: undefined
  viewmode: TimelineViewMode
  autopilottoggle: undefined
  boosttoggle: undefined
  openstory: undefined
}>()

let actionPointerId: number | null = null
let actionPointerDownAt = 0

$: flightDock = !isBannerPresentation && !isMapMode
$: currentStageMeta = STAGE_METADATA[currentRealmId]

const actionButtonBase =
  'inline-flex h-8 shrink-0 touch-none select-none items-center justify-center rounded-md border px-2 font-mono text-[0.56rem] font-black uppercase leading-none tracking-[0.08em] shadow-[0_0_0.9rem_rgba(8,145,178,0.18)] transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-200'

function handleActionPointerDown(event: PointerEvent) {
  event.preventDefault()
  event.stopPropagation()
  actionPointerId = event.pointerId
  actionPointerDownAt = performance.now()
  try {
    ;(event.currentTarget as HTMLElement | null)?.setPointerCapture(
      event.pointerId,
    )
  } catch {
    // Capture unsupported or already active.
  }
  dispatch('action', { active: true })
}

function handleActionPointerUp(event: PointerEvent) {
  if (actionPointerId !== null && event.pointerId !== actionPointerId) return
  const elapsed = performance.now() - actionPointerDownAt
  actionPointerId = null
  dispatch('action', { active: false })
  if (elapsed < 120) {
    dispatch('actionpulse')
  }
}

function handleActionClick(event: MouseEvent) {
  if (event.detail === 0) {
    dispatch('actionpulse')
  }
}
</script>

{#if isBannerPresentation || isMapMode}
  <div
    class="timeline-mobile-readout pointer-events-none"
    class:timeline-mobile-readout--map-game={!isBannerPresentation && isMapMode}
  >
    <div class="timeline-mobile-readout__era truncate">
      {isMapMode
        ? activeEraSegment?.displayName ?? 'Unknown Era'
        : `${currentStageMeta.code} · ${currentStageMeta.title}`}
    </div>
    <div class="timeline-mobile-readout__title truncate">
      {activeTimelineEvent?.title ?? 'No timeline record'}
    </div>
    <div class="timeline-mobile-readout__year">
      {formatTimelineYear(activeTimelineEvent?.year)}
    </div>
  </div>
{/if}

<div
  class="pointer-events-auto absolute bottom-4 left-1/2 z-[6] flex w-[min(46rem,calc(100%_-_2rem))] -translate-x-1/2 flex-col gap-1.5 rounded-lg border border-cyan-100/20 bg-slate-950/76 px-2.5 py-1.5 text-slate-50 shadow-[0_0_1.4rem_rgba(8,145,178,0.24)] backdrop-blur-md md:gap-2 md:px-4 md:py-2.5"
  class:timeline-helm={flightDock}
  style={timelineDockStyle}
  data-timeline-dock
  data-timeline-interactive
>
  {#if idleHint}
    <div
      class="rounded border border-amber-300/35 bg-amber-950/55 px-2.5 py-1 text-center font-mono text-[0.6rem] font-bold tracking-[0.06em] text-amber-100"
      role="status"
      aria-live="polite"
      data-timeline-idle-hint
    >
      {idleHint}
    </div>
  {/if}
  <div class="hidden min-w-0 {flightDock ? '' : 'grid-cols-[minmax(9rem,1fr)_auto]'} items-center gap-2 text-left font-mono uppercase tracking-[0.12em] text-slate-50 md:grid md:gap-3 md:tracking-[0.14em]">
    {#if !flightDock}
      <div class="grid min-w-0 flex-1 gap-0.5">
        <div class="truncate text-[0.68rem] font-extrabold text-cyan-200">
          {isMapMode
            ? activeEraSegment?.displayName ?? 'Unknown Era'
            : `${currentStageMeta.code} · ${currentStageMeta.title}`}
        </div>
        <div class="truncate text-[0.66rem] font-bold text-slate-200/85">
          {activeTimelineEvent?.title ?? 'No timeline record'}
        </div>
      </div>
    {/if}

    <div class="flex min-w-0 flex-wrap items-center justify-end gap-1.5">
      <TimelineCameraPanControls
        step={cameraPanStep}
        showMapControls={isMapMode}
        on:pan={(event) => dispatch('pan', event.detail)}
        on:thrust={(event) => dispatch('thrust', event.detail)}
        on:nudge={(event) => dispatch('nudge', event.detail)}
        on:zoom={(event) => dispatch('zoom', event.detail)}
        on:orbit={(event) => dispatch('orbit', event.detail)}
        on:reset={() => dispatch('reset')}
      />
      {#if canReadLocked}
        <button
          type="button"
          class={`${actionButtonBase} border-emerald-300/60 bg-emerald-950/75 text-emerald-100 hover:border-emerald-200 hover:bg-emerald-900/80`}
          title="Read transmission (E)"
          aria-label="Read transmission"
          aria-keyshortcuts="E"
          data-timeline-interactive
          data-timeline-read-action
          on:click={() => dispatch('openstory')}
        >
          {#if flightDock}
            <svg width="20" height="20" aria-hidden="true"><use href="/assets/sprites/timeline/helm-icons.svg#read" /></svg>
          {:else}
            DECODE [E]
          {/if}
        </button>
      {/if}
      {#if !isMapMode}
        <button
          type="button"
          class={`${actionButtonBase} ${
            actionActive
              ? 'border-amber-200/75 bg-amber-500/25 text-amber-100'
              : 'border-cyan-200/35 bg-cyan-950/65 text-cyan-100 hover:border-cyan-100/60 hover:bg-cyan-900/70'
          }`}
          aria-label={`${currentStageMeta.actionLabel} (Space)`}
          aria-pressed={actionActive}
          aria-keyshortcuts="Space"
          title={`${currentStageMeta.actionLabel} · Space — ${currentStageMeta.rule}`}
          data-timeline-interactive
          data-timeline-stage-action
          on:pointerdown={handleActionPointerDown}
          on:pointerup={handleActionPointerUp}
          on:pointercancel={handleActionPointerUp}
          on:lostpointercapture={handleActionPointerUp}
          on:click={handleActionClick}
        >
          {#if flightDock}
            <svg width="20" height="20" aria-hidden="true"><use href="/assets/sprites/timeline/helm-icons.svg#scan" /></svg>
          {:else}
            {currentStageMeta.actionLabel}
          {/if}
        </button>
      {/if}
      <TimelineViewModeButton {viewMode} compact={flightDock} on:change={(event) => dispatch('viewmode', event.detail)} />
      {#if !isMapMode}
        <TimelineMotionControls
          compact={flightDock}
          {autopilotEnabled}
          {autopilotPhase}
          {isBoosting}
          {boostDisabled}
          on:autopilottoggle={() => dispatch('autopilottoggle')}
          on:boosttoggle={() => dispatch('boosttoggle')}
        />
      {/if}
    </div>
  </div>

  <div class="flex min-w-0 flex-wrap items-center justify-between gap-1.5 md:hidden">
    <div class="flex items-center gap-1">
      <TimelineCameraPanControls
        step={cameraPanStep}
        showMapControls={isMapMode}
        compactFlightOnly={!isMapMode}
        compactMapMobile={isMapMode}
        on:pan={(event) => dispatch('pan', event.detail)}
        on:thrust={(event) => dispatch('thrust', event.detail)}
        on:nudge={(event) => dispatch('nudge', event.detail)}
        on:zoom={(event) => dispatch('zoom', event.detail)}
        on:orbit={(event) => dispatch('orbit', event.detail)}
        on:reset={() => dispatch('reset')}
      />
      {#if isBannerPresentation}
        <TimelineViewModeButton {viewMode} on:change={(event) => dispatch('viewmode', event.detail)} />
      {/if}
    </div>
    {#if !isMapMode}
      <div class="flex min-w-0 flex-1 justify-end">
        <TimelineMotionControls
          compact={flightDock}
          {autopilotEnabled}
          {autopilotPhase}
          {isBoosting}
          {boostDisabled}
          on:autopilottoggle={() => dispatch('autopilottoggle')}
          on:boosttoggle={() => dispatch('boosttoggle')}
        />
      </div>
    {:else if !isBannerPresentation}
      <button
        type="button"
        class="inline-flex h-7 items-center rounded border border-cyan-200/35 bg-cyan-950/70 px-2.5 font-mono text-[0.55rem] font-black uppercase tracking-[0.1em] text-cyan-100"
        on:click={() => dispatch('viewmode', 'travel')}
      >
        ◄ FLIGHT
      </button>
    {/if}
  </div>
</div>
