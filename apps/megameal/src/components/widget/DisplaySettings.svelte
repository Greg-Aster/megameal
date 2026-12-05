<script lang="ts">
import I18nKey from '@i18n/i18nKey'
import { i18n } from '@i18n/translation'
import SharedDisplaySettings from '@merkin/blog-core/components/widget/DisplaySettings.svelte'
import {
  defaultPortalChrFaultSettings,
  portalChrFaultSettings,
  portalChrTileRows,
  type PortalChrFaultSettings,
} from '../home/homeIntroChrSettings'

export let showPortalCorruption = false

const sliders = [
  { key: 'addressRows', label: 'Address shorts' },
  { key: 'bitplaneRows', label: 'Bitplane noise' },
] as const

function setFaultRows(key: keyof PortalChrFaultSettings, rows: number) {
  portalChrFaultSettings.update(settings => ({ ...settings, [key]: rows }))
}
</script>

<SharedDisplaySettings
  themeColorLabel={i18n(I18nKey.themeColor)}
  resetButtonLabel="Reset to Default"
>
  {#if showPortalCorruption}
    <section class="mt-4 border-t border-[var(--btn-regular-bg)] pt-4 text-neutral-900 dark:text-neutral-100" aria-labelledby="portal-corruption-label">
      <div class="flex items-center justify-between gap-2">
        <h2 id="portal-corruption-label" class="font-semibold">Portal corruption</h2>
        <button
          type="button"
          class="btn-plain min-h-[44px] px-2 text-sm"
          aria-label="Reset portal corruption"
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
</SharedDisplaySettings>
