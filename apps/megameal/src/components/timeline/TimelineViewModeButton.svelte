<script lang="ts">
import { createEventDispatcher } from 'svelte'

type TimelineViewMode = 'travel' | 'map'

const dispatch = createEventDispatcher<{ change: TimelineViewMode }>()

export let compact = false
export let viewMode: TimelineViewMode = 'travel'

$: nextViewMode = viewMode === 'map' ? 'travel' : 'map'
$: label = viewMode === 'map' ? 'First-person' : 'Overview'
$: title =
  viewMode === 'map'
    ? 'Switch to first-person chronology'
    : 'Switch to the complete timeline overview'
</script>

<button
  type="button"
  class="inline-flex h-8 min-w-8 items-center justify-center rounded border border-cyan-100/20 bg-cyan-950/50 px-2 leading-none text-[0.62rem] font-black uppercase tracking-[0.14em] text-cyan-100 shadow-[0_0_0.7rem_rgba(8,145,178,0.18)] transition hover:border-cyan-100/45 hover:bg-cyan-900/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-200"
  title={compact ? 'Star chart (M)' : title}
  aria-label={title}
  data-timeline-interactive
  data-timeline-view-toggle
  on:click={() => dispatch('change', nextViewMode)}
>
  {#if compact}
    <svg width="20" height="20" aria-hidden="true"><use href="/assets/sprites/timeline/helm-icons.svg#map" /></svg>
  {:else}
    {label}
  {/if}
</button>
