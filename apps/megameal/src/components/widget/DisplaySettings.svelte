<script lang="ts">
import { getDefaultHue, getHue, setHue } from '@/utils/setting-utils'
import I18nKey from '@i18n/i18nKey'
import { i18n } from '@i18n/translation'
import Icon from '@iconify/svelte/dist/Icon.svelte'
import { onMount } from 'svelte'
import {
  defaultPortalChrFaultSettings,
  portalChrFaultSettings,
  portalChrTileRows,
  type PortalChrFaultSettings,
} from '../home/homeIntroChrSettings'

export let showPortalCorruption = false

const themeColorLabel = i18n(I18nKey.themeColor)
const resetButtonLabel = 'Reset to Default'

let hue = getDefaultHue()
const defaultHue = getDefaultHue()
let portalCorruptionVisible = showPortalCorruption

function syncPortalCorruptionVisibility() {
  if (typeof window === 'undefined') return
  const pathname = window.location.pathname.replace(/\/+$/, '') || '/'
  portalCorruptionVisible =
    pathname === '/' ||
    /(^|\/)timeline$/.test(pathname) ||
    Boolean(document.querySelector('[data-timeline-shell="true"]')) ||
    Boolean(document.querySelector('[data-portal-hero]'))
}

onMount(() => {
  hue = getHue()
  syncPortalCorruptionVisibility()
  document.addEventListener('astro:page-load', syncPortalCorruptionVisibility)
  window.addEventListener('popstate', syncPortalCorruptionVisibility)
  return () => {
    document.removeEventListener(
      'astro:page-load',
      syncPortalCorruptionVisibility,
    )
    window.removeEventListener('popstate', syncPortalCorruptionVisibility)
  }
})

function resetHue() {
  hue = getDefaultHue()
}

$: if (hue || hue === 0) {
  setHue(hue)
}

const sliders = [
  { key: 'addressRows', label: 'Address shorts' },
  { key: 'bitplaneRows', label: 'Bitplane noise' },
] as const

function setFaultRows(key: keyof PortalChrFaultSettings, rows: number) {
  portalChrFaultSettings.update(settings => ({ ...settings, [key]: rows }))
}
</script>

<div id="display-setting" class="float-panel float-panel-closed absolute transition-all w-80 right-4 px-4 py-4" hidden>
    <div class="flex flex-row gap-2 mb-3 items-center justify-between">
        <div class="flex gap-2 font-bold text-lg text-neutral-900 dark:text-neutral-100 transition relative ml-3
            before:w-1 before:h-4 before:rounded-md before:bg-[var(--primary)]
            before:absolute before:-left-3 before:top-[0.33rem]"
        >
            {themeColorLabel}
            <button aria-label={resetButtonLabel} class="btn-regular w-7 h-7 rounded-md active:scale-90"
                    class:opacity-0={hue === defaultHue} class:pointer-events-none={hue === defaultHue} on:click={resetHue}>
                <div class="text-[var(--btn-content)]">
                    <Icon icon="fa6-solid:arrow-rotate-left" class="text-[0.875rem]"></Icon>
                </div>
            </button>
        </div>
        <div class="flex gap-1">
            <div id="hueValue" class="transition bg-[var(--btn-regular-bg)] w-10 h-7 rounded-md flex justify-center
            font-bold text-sm items-center text-[var(--btn-content)]">
                {hue}
            </div>
        </div>
    </div>
    <div class="w-full h-6 px-1 bg-[oklch(0.80_0.10_0)] dark:bg-[oklch(0.70_0.10_0)] rounded select-none">
        <input aria-label={themeColorLabel} type="range" min="0" max="360" bind:value={hue}
               class="slider" id="colorSlider" step="5" style="width: 100%">
    </div>
    {#if portalCorruptionVisible}
      <section class="mt-4 border-t border-[var(--btn-regular-bg)] pt-4 text-neutral-900 dark:text-neutral-100" aria-labelledby="portal-corruption-label">
        <div class="flex items-center justify-between gap-2">
          <h2 id="portal-corruption-label" class="font-semibold">CHR byte glitch</h2>
          <button
            type="button"
            class="btn-plain min-h-[44px] px-2 text-sm"
            aria-label="Reset CHR byte glitch"
            on:click={() => portalChrFaultSettings.set(defaultPortalChrFaultSettings)}
          >Reset</button>
        </div>
        {#each sliders as { key, label } (key)}
          <div class="mt-1">
            <label for={'portal-chr-' + key} class="flex justify-between gap-2 text-sm">
              {label}
              <span aria-hidden="true">{$portalChrFaultSettings[key]} rows</span>
            </label>
            <input
              id={'portal-chr-' + key}
              type="range"
              class="block min-h-[44px] w-full accent-[var(--primary)]"
              min="0"
              max={portalChrTileRows}
              value={$portalChrFaultSettings[key]}
              aria-valuetext={$portalChrFaultSettings[key] + ' tile rows'}
              on:input={(event) => setFaultRows(key, event.currentTarget.valueAsNumber)}
            />
          </div>
        {/each}
      </section>
    {/if}
</div>

<style>
  #display-setting {
    max-width: calc(100vw - 2rem);
  }

  #display-setting.float-panel-closed {
    visibility: hidden;
  }

  #display-setting input[type="range"]#colorSlider {
    -webkit-appearance: none;
    height: 1.5rem;
    background-image: var(--color-selection-bar);
    transition: background-image 0.15s ease-in-out;
  }

  #display-setting input[type="range"]#colorSlider::-webkit-slider-thumb {
    -webkit-appearance: none;
    height: 1rem;
    width: 0.5rem;
    border-radius: 0.125rem;
    background: rgba(255, 255, 255, 0.7);
    box-shadow: none;
  }

  #display-setting input[type="range"]#colorSlider::-webkit-slider-thumb:hover {
    background: rgba(255, 255, 255, 0.8);
  }

  #display-setting input[type="range"]#colorSlider::-webkit-slider-thumb:active {
    background: rgba(255, 255, 255, 0.6);
  }

  #display-setting input[type="range"]#colorSlider::-moz-range-thumb {
    -webkit-appearance: none;
    height: 1rem;
    width: 0.5rem;
    border-radius: 0.125rem;
    border-width: 0;
    background: rgba(255, 255, 255, 0.7);
    box-shadow: none;
  }

  #display-setting input[type="range"]#colorSlider::-moz-range-thumb:hover {
    background: rgba(255, 255, 255, 0.8);
  }

  #display-setting input[type="range"]#colorSlider::-moz-range-thumb:active {
    background: rgba(255, 255, 255, 0.6);
  }

  #display-setting input[type="range"]#colorSlider::-ms-thumb {
    -webkit-appearance: none;
    height: 1rem;
    width: 0.5rem;
    border-radius: 0.125rem;
    background: rgba(255, 255, 255, 0.7);
    box-shadow: none;
  }

  #display-setting input[type="range"]#colorSlider::-ms-thumb:hover {
    background: rgba(255, 255, 255, 0.8);
  }

  #display-setting input[type="range"]#colorSlider::-ms-thumb:active {
    background: rgba(255, 255, 255, 0.6);
  }
</style>
