<script lang="ts">
import Icon from '@iconify/svelte/dist/Icon.svelte'
import { createEventDispatcher } from 'svelte'

export let step = 0.2
export let showMapControls = false
export let compactFlightOnly = false
export let compactMapMobile = false

type CameraControl = {
  id: string
  label: string
  title: string
  x?: number
  y?: number
  multiplier?: number
  icon: string
  kind: 'pan' | 'thrust' | 'zoom' | 'orbit' | 'reset'
}

const dispatch = createEventDispatcher<{
  pan: { x: number; y: number }
  thrust: { x: number; y: number }
  nudge: { x: number; y: number }
  zoom: { multiplier: number }
  orbit: { x: number; y: number }
  reset: undefined
}>()

let activeThrustId: string | null = null
let activePointerId: number | null = null

const buttonClass =
  'inline-flex h-7 w-7 touch-none select-none items-center justify-center rounded-md border border-cyan-100/20 bg-cyan-950/50 p-0 leading-none text-cyan-100 shadow-[0_0_0.8rem_rgba(8,145,178,0.16)] transition hover:border-cyan-100/45 hover:bg-cyan-900/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-200'
const activeButtonClass =
  'border-amber-200/75 bg-amber-500/25 text-amber-100 shadow-[0_0_0.9rem_rgba(251,191,36,0.3)]'
const resetButtonClass =
  'inline-flex h-7 w-7 touch-none select-none items-center justify-center rounded-md border border-cyan-100/20 bg-slate-950/60 p-0 leading-none text-cyan-100 shadow-[0_0_0.8rem_rgba(8,145,178,0.16)] transition hover:border-cyan-100/45 hover:bg-cyan-900/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-200'

$: flightControls = (
  compactFlightOnly
    ? [
        {
          id: 'recenter',
          label: 'Recenter ship on nearest signal',
          title: 'Recenter ship on nearest signal',
          icon: 'mdi:crosshairs-gps',
          kind: 'reset',
        },
      ]
    : [
        {
          id: 'thrust-left',
          label: 'Thrust ship left',
          title: 'Thrust left (Hold · A / ←)',
          x: -1,
          y: 0,
          icon: 'material-symbols:keyboard-arrow-left-rounded',
          kind: 'thrust',
        },
        {
          id: 'thrust-up',
          label: 'Thrust ship up',
          title: 'Thrust up (Hold · W / ↑)',
          x: 0,
          y: 1,
          icon: 'material-symbols:keyboard-arrow-up-rounded',
          kind: 'thrust',
        },
        {
          id: 'recenter',
          label: 'Recenter ship on nearest signal',
          title: 'Recenter ship on nearest signal',
          icon: 'mdi:crosshairs-gps',
          kind: 'reset',
        },
        {
          id: 'thrust-down',
          label: 'Thrust ship down',
          title: 'Thrust down (Hold · S / ↓)',
          x: 0,
          y: -1,
          icon: 'material-symbols:keyboard-arrow-down-rounded',
          kind: 'thrust',
        },
        {
          id: 'thrust-right',
          label: 'Thrust ship right',
          title: 'Thrust right (Hold · D / →)',
          x: 1,
          y: 0,
          icon: 'material-symbols:keyboard-arrow-right-rounded',
          kind: 'thrust',
        },
      ]
) satisfies CameraControl[]

$: mapPanControls = [
  {
    id: 'pan-left',
    label: 'Pan camera left',
    title: 'Pan left',
    x: -step,
    y: 0,
    icon: 'material-symbols:keyboard-arrow-left-rounded',
    kind: 'pan',
  },
  {
    id: 'pan-up',
    label: 'Pan camera up',
    title: 'Pan up',
    x: 0,
    y: step,
    icon: 'material-symbols:keyboard-arrow-up-rounded',
    kind: 'pan',
  },
  {
    id: 'map-reset',
    label: 'Reset map camera view',
    title: 'Reset view',
    x: 0,
    y: 0,
    icon: 'mdi:crosshairs-gps',
    kind: 'reset',
  },
  {
    id: 'pan-down',
    label: 'Pan camera down',
    title: 'Pan down',
    x: 0,
    y: -step,
    icon: 'material-symbols:keyboard-arrow-down-rounded',
    kind: 'pan',
  },
  {
    id: 'pan-right',
    label: 'Pan camera right',
    title: 'Pan right',
    x: step,
    y: 0,
    icon: 'material-symbols:keyboard-arrow-right-rounded',
    kind: 'pan',
  },
] satisfies CameraControl[]

$: mapControls = [
  {
    id: 'zoom-out',
    label: 'Zoom timeline map out',
    title: 'Zoom out',
    multiplier: 1 / 1.16,
    icon: 'mdi:magnify-minus-outline',
    kind: 'zoom',
  },
  {
    id: 'orbit-left',
    label: 'Orbit timeline map left',
    title: 'Orbit left',
    x: -0.18,
    y: 0,
    icon: 'mdi:rotate-left',
    kind: 'orbit',
  },
  {
    id: 'orbit-up',
    label: 'Orbit timeline map up',
    title: 'Orbit up',
    x: 0,
    y: -0.18,
    icon: 'material-symbols:keyboard-double-arrow-up-rounded',
    kind: 'orbit',
  },
  {
    id: 'orbit-down',
    label: 'Orbit timeline map down',
    title: 'Orbit down',
    x: 0,
    y: 0.18,
    icon: 'material-symbols:keyboard-double-arrow-down-rounded',
    kind: 'orbit',
  },
  {
    id: 'orbit-right',
    label: 'Orbit timeline map right',
    title: 'Orbit right',
    x: 0.18,
    y: 0,
    icon: 'mdi:rotate-right',
    kind: 'orbit',
  },
  {
    id: 'zoom-in',
    label: 'Zoom timeline map in',
    title: 'Zoom in',
    multiplier: 1.16,
    icon: 'mdi:magnify-plus-outline',
    kind: 'zoom',
  },
] satisfies CameraControl[]

$: controls = showMapControls
  ? compactMapMobile
    ? [
        mapControls[0],
        mapPanControls[0],
        mapPanControls[1],
        mapPanControls[2],
        mapPanControls[3],
        mapPanControls[4],
        mapControls[5],
      ]
    : [mapControls[0], ...mapPanControls, ...mapControls.slice(1)]
  : flightControls

function releaseThrust(event?: PointerEvent) {
  if (
    event &&
    activePointerId !== null &&
    event.pointerId !== activePointerId
  ) {
    return
  }
  if (activeThrustId !== null) {
    activeThrustId = null
    activePointerId = null
    dispatch('thrust', { x: 0, y: 0 })
  }
}

function handlePointerDown(event: PointerEvent, control: CameraControl) {
  if (control.kind !== 'thrust') return
  event.preventDefault()
  event.stopPropagation()
  activeThrustId = control.id
  activePointerId = event.pointerId
  try {
    ;(event.currentTarget as HTMLElement | null)?.setPointerCapture(
      event.pointerId,
    )
  } catch {
    // Capture unsupported or already active.
  }
  dispatch('thrust', { x: control.x ?? 0, y: control.y ?? 0 })
}

function handleControlClick(event: MouseEvent, control: CameraControl) {
  if (control.kind === 'thrust') {
    if (event.detail === 0) {
      dispatch('nudge', { x: control.x ?? 0, y: control.y ?? 0 })
    }
    return
  }

  if (control.kind === 'reset') {
    dispatch('reset')
    return
  }

  if (control.kind === 'zoom') {
    dispatch('zoom', { multiplier: control.multiplier ?? 1 })
    return
  }

  if (control.kind === 'orbit') {
    dispatch('orbit', { x: control.x ?? 0, y: control.y ?? 0 })
    return
  }

  dispatch('pan', { x: control.x ?? 0, y: control.y ?? 0 })
}
</script>

<div
  class="flex max-w-full shrink-0 flex-wrap items-center justify-center gap-1 font-mono text-[0.62rem] font-black uppercase tracking-[0.14em] text-cyan-100"
  aria-label={showMapControls ? 'Timeline map camera controls' : 'Ship thruster controls'}
  data-timeline-interactive
>
  {#each controls as control (control.id)}
    <button
      type="button"
      class={`${control.kind === 'reset' ? resetButtonClass : buttonClass} ${activeThrustId === control.id ? activeButtonClass : ''}`}
      aria-label={control.label}
      aria-pressed={control.kind === 'thrust' ? activeThrustId === control.id : undefined}
      title={control.title}
      on:pointerdown={(event) => handlePointerDown(event, control)}
      on:pointerup={(event) => releaseThrust(event)}
      on:pointercancel={(event) => releaseThrust(event)}
      on:lostpointercapture={(event) => releaseThrust(event)}
      on:click={(event) => handleControlClick(event, control)}
    >
      <Icon icon={control.icon} class="block h-4 w-4 shrink-0" aria-hidden="true" />
    </button>
  {/each}
</div>
