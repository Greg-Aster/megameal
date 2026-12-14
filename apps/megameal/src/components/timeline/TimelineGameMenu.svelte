<script lang="ts">
import { createEventDispatcher, onDestroy, onMount } from 'svelte'
import { loadSiteAudioManager, readStoredSiteAudioPreference } from '../../utils/site-audio-loader'
import { defaultPortalChrFaultSettings, portalChrFaultSettings } from '../home/homeIntroChrSettings'
import { STAGE_METADATA, STAGE_ORDER } from './timelineLevelMechanics'
import { COSMIC_MENU_COURSES, getUnlockedCosmicMenuCourses } from './timelineMultiverseModes'
import {
  type TimelineChrFaultPreset, type TimelineSaveSnapshot,
  decodeTimelinePasscode, encodeTimelinePasscode,
} from './timelinePortalProgress'
import type { TimelineRealmId } from './timelineSpacetimeGraph'

export type TimelineGameSessionState = 'title' | 'demo' | 'playing'
type MenuTab = 'main' | 'save' | 'load' | 'settings'

export let sessionState: TimelineGameSessionState = 'title'
export let menuOpen = false
export let isMapMode = false
export let currentRealmId: TimelineRealmId = 'primordial-seam'
export let unlockedRealms: TimelineRealmId[] = ['primordial-seam']
export let visitedSlugs: string[] = []
export let orderedSlugs: string[] = []
export let totalRecords = 0
export let introPhase = 'done'

const dispatch = createEventDispatcher<{
  startgame: undefined
  startdemo: undefined
  togglemenu: { open: boolean }
  togglemap: undefined
  applypasscode: { snapshot: TimelineSaveSnapshot; tunedIndexes: number[] }
  restart: undefined
}>()

const DEMO_SLIDES = [
  { step: 'STAGE 1 // GENESIS', heading: 'BIG BANG ORIGIN', body: 'START AT YEAR 1. FLY ACROSS 5 GATED ACTS OF SPACE-TIME AND SURVIVE COSMIC HAZARDS.' },
  { step: 'CONTROLS // HELM', heading: 'FLY & PULSE SCAN', body: 'WASD OR ARROWS TO FLY. HOLD SHIFT TO BOOST. TAP SPACE FOR PULSE SCAN TO STUN WATCHERS.' },
  { step: 'RECORDS // DECODER', heading: 'READ WORLDS IN GAME', body: 'FLY TO ANY WORLD AND CLICK OR PRESS [E] TO OPEN ITS STORY TRANSMISSION IN YOUR COCKPIT.' },
  { step: 'WARP // PASSWORDS', heading: 'CHARGE WARP GATES', body: 'DECODE 3 WORLDS TO UNLOCK THE ACT WARP GATE. OPEN [START] TOP-RIGHT FOR YOUR PASSWORD!' },
] as const

const GRID_ROWS = ['A', 'B', 'C', 'D'] as const
const GRID_COLS = ['1', '2', '3', '4'] as const

let activeTab: MenuTab = 'main'
let titleCursor = 0
let passcodeInput = ''
let passcodeError = ''
let passcodeSuccess = ''
let copiedFeedback = false
let chrFaultPreset: TimelineChrFaultPreset = 'standard'
let audioEnabled = false
let demoSlideIndex = 0
let demoSlideTimer = 0
let copyResetTimer = 0

$: generatedPasscode = encodeTimelinePasscode(
  { currentRealmId, unlockedRealms, visitedSlugs, chrFaultPreset, audioEnabled },
  orderedSlugs,
)
$: unlockedCourseIds = new Set(getUnlockedCosmicMenuCourses(unlockedRealms, visitedSlugs).map(c => c.courseNumber))

$: passwordPips = (() => {
  const raw = generatedPasscode.replace(/^CHR-/, '').replaceAll('-', '')
  return Array.from({ length: 16 }, (_, idx) => {
    const kind = (raw.charCodeAt(idx) || 48) % 3
    return kind === 0 && idx % 4 === 0 ? 1 : kind
  })
})()

$: if (typeof document !== 'undefined') {
  if (menuOpen) document.documentElement.dataset.timelineMenuOpen = 'true'
  else delete document.documentElement.dataset.timelineMenuOpen
}

$: if (sessionState === 'demo') startDemoSlideTicker()
else stopDemoSlideTicker()

function startDemoSlideTicker() {
  if (typeof window === 'undefined' || demoSlideTimer) return
  demoSlideIndex = 0
  demoSlideTimer = window.setInterval(() => {
    demoSlideIndex = (demoSlideIndex + 1) % DEMO_SLIDES.length
  }, 4600)
}

function stopDemoSlideTicker() {
  if (!demoSlideTimer || typeof window === 'undefined') return
  window.clearInterval(demoSlideTimer)
  demoSlideTimer = 0
}

function openMenu(tab: MenuTab = 'main') {
  activeTab = tab; passcodeError = ''; passcodeSuccess = ''
  dispatch('togglemenu', { open: true })
}

function closeMenu() {
  activeTab = 'main'; passcodeError = ''; passcodeSuccess = ''
  dispatch('togglemenu', { open: false })
}

function triggerTitleChoice(index: number) {
  titleCursor = index
  if (index === 0) dispatch('startgame')
  else if (index === 1) openMenu('load')
  else dispatch('startdemo')
}

function handleTitleKeydown(event: KeyboardEvent) {
  if (sessionState !== 'title' || menuOpen) return
  if (event.key === 'ArrowDown' || event.key.toLowerCase() === 's') {
    titleCursor = (titleCursor + 1) % 3; event.preventDefault(); event.stopPropagation()
  } else if (event.key === 'ArrowUp' || event.key.toLowerCase() === 'w') {
    titleCursor = (titleCursor + 2) % 3; event.preventDefault(); event.stopPropagation()
  } else if (event.key === 'Enter' || event.key === ' ') {
    triggerTitleChoice(titleCursor); event.preventDefault(); event.stopPropagation()
  }
}

async function copyPasscode() {
  if (typeof navigator === 'undefined' || !navigator.clipboard) return
  try {
    await navigator.clipboard.writeText(generatedPasscode)
    copiedFeedback = true
    if (copyResetTimer) window.clearTimeout(copyResetTimer)
    copyResetTimer = window.setTimeout(() => { copiedFeedback = false }, 2200)
  } catch { copiedFeedback = false }
}

function submitPasscode() {
  passcodeError = ''; passcodeSuccess = ''
  const result = decodeTimelinePasscode(passcodeInput, orderedSlugs)
  if (!result.ok) { passcodeError = result.error; return }
  applyChrPreset(result.snapshot.chrFaultPreset)
  void applyAudioPreference(result.snapshot.audioEnabled)
  passcodeSuccess = `OK! ${STAGE_METADATA[result.snapshot.currentRealmId].code} (${result.snapshot.visitedSlugs.length} CLEAR)`
  dispatch('applypasscode', { snapshot: result.snapshot, tunedIndexes: result.tunedIndexes })
}

function applyChrPreset(preset: TimelineChrFaultPreset) {
  chrFaultPreset = preset
  if (preset === 'clean') portalChrFaultSettings.set({ addressRows: 0, bitplaneRows: 0 })
  else if (preset === 'corrupted') portalChrFaultSettings.set({ addressRows: 9, bitplaneRows: 10 })
  else portalChrFaultSettings.set(defaultPortalChrFaultSettings)
}

async function applyAudioPreference(nextEnabled: boolean) {
  audioEnabled = nextEnabled
  try {
    const manager = await loadSiteAudioManager()
    manager.setEnabled(nextEnabled)
  } catch {}
}

onMount(() => {
  audioEnabled = readStoredSiteAudioPreference()
  window.addEventListener('keydown', handleTitleKeydown, true)
  const unsubFault = portalChrFaultSettings.subscribe(val => {
    if (val.addressRows === 0 && val.bitplaneRows === 0) chrFaultPreset = 'clean'
    else if (val.addressRows >= 8 || val.bitplaneRows >= 8) chrFaultPreset = 'corrupted'
    else chrFaultPreset = 'standard'
  })
  return () => { window.removeEventListener('keydown', handleTitleKeydown, true); unsubFault() }
})

onDestroy(() => {
  stopDemoSlideTicker()
  if (copyResetTimer && typeof window !== 'undefined') window.clearTimeout(copyResetTimer)
  if (typeof document !== 'undefined') delete document.documentElement.dataset.timelineMenuOpen
})
</script>

<div class="nes-corner-hud pointer-events-auto" data-timeline-interactive data-timeline-console-corner>
  {#if sessionState === 'playing'}
    <button
      type="button" class="nes-plate-btn" class:is-active={isMapMode}
      aria-pressed={isMapMode} title="Toggle Star Chart Overview (M)"
      on:click={() => dispatch('togglemap')}
    >{isMapMode ? '◄ SHIP' : 'MAP·M'}</button>
  {/if}
  {#if introPhase !== 'big-bang' || menuOpen}
    <button
      type="button" class="nes-plate-btn nes-plate-btn--start" class:is-active={menuOpen}
      aria-expanded={menuOpen} aria-controls="timeline-retro-pause-menu"
      aria-label={menuOpen ? 'Close game menu and hide site navbar' : 'Open game menu and reveal site navbar'}
      data-timeline-hamburger
      on:click={() => (menuOpen ? closeMenu() : openMenu('main'))}
    ><span class="nes-plate-icon" aria-hidden="true">{menuOpen ? '✕' : '☰'}</span><span>START</span></button>
  {/if}
</div>

{#if sessionState === 'title' && !menuOpen}
  {#if introPhase === 'await-takeover' || introPhase === 'done'}
    <section class="nes-title-stage pointer-events-none" aria-label="Chronology Expedition Title Screen" data-timeline-title-screen>
      <div class="nes-arrival-sign pointer-events-auto" data-timeline-interactive>
        <img src="/assets/sprites/timeline/menu-title-plaque.webp" width="640" height="229" alt="" />
        <div class="nes-arrival-copy">
          <div class="nes-plaque-kicker">ACT I</div>
          <h2 class="nes-plaque-logo">THE BEGINNING OF TIME</h2>
        </div>
      </div>

      <div class="nes-helm-sign pointer-events-auto" data-timeline-interactive>
        <img src="/assets/sprites/timeline/menu-command-slab.webp" width="480" height="268" alt="" />
        <div class="nes-helm-choices">
          <button
            type="button" class="nes-cursor-row" class:is-selected={titleCursor === 0}
            data-timeline-start-btn
            on:mouseenter={() => (titleCursor = 0)} on:focus={() => (titleCursor = 0)}
            on:click={() => triggerTitleChoice(0)}
          ><span class="nes-cursor-eye" aria-hidden="true"></span><span>START</span></button>

          <button
            type="button" class="nes-cursor-row" class:is-selected={titleCursor === 1}
            on:mouseenter={() => (titleCursor = 1)} on:focus={() => (titleCursor = 1)}
            on:click={() => triggerTitleChoice(1)}
          ><span class="nes-cursor-eye" aria-hidden="true"></span><span>PASSWORD</span></button>

          <button
            type="button" class="nes-cursor-row" class:is-selected={titleCursor === 2}
            on:mouseenter={() => (titleCursor = 2)} on:focus={() => (titleCursor = 2)}
            on:click={() => triggerTitleChoice(2)}
          ><span class="nes-cursor-eye" aria-hidden="true"></span><span>DEMO</span></button>

          <div class="nes-copyright">{visitedSlugs.length}/{totalRecords}</div>
        </div>
      </div>
    </section>
  {/if}
{/if}

{#if sessionState === 'demo' && !menuOpen}
  {@const slide = DEMO_SLIDES[demoSlideIndex]}
  <div class="nes-demo-top pointer-events-auto" data-timeline-interactive data-timeline-demo-overlay>
    <button type="button" class="nes-demo-pill" on:click={() => dispatch('startgame')}>
      <span class="nes-cursor-eye nes-cursor-eye--always" aria-hidden="true"></span><span>DEMO PLAY — PUSH START</span>
    </button>
  </div>

  <aside class="nes-demo-dialog pointer-events-auto" aria-live="polite" data-timeline-interactive>
    <div class="nes-demo-dialog__step">{slide.step}</div>
    <div class="nes-demo-dialog__title">{slide.heading}</div>
    <p class="nes-demo-dialog__body">{slide.body}</p>
    <div class="nes-demo-dialog__pips" aria-hidden="true">
      {#each DEMO_SLIDES as _, idx}<span class:is-lit={idx === demoSlideIndex}></span>{/each}
    </div>
  </aside>
{/if}

{#if menuOpen}
  <div
    id="timeline-retro-pause-menu" class="nes-pause-backdrop pointer-events-auto"
    role="dialog" aria-modal="true" aria-label="Timeline Retro Game Menu"
    data-timeline-interactive data-timeline-pause-menu
  >
    <div class="nes-mm-window">
      <div class="nes-mm-header">
        <span>MENU</span>
        <span>{STAGE_METADATA[currentRealmId].code}</span>
      </div>

      <div class="nes-mm-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={activeTab === 'main'} class:is-active={activeTab === 'main'} on:click={() => (activeTab = 'main')}>STAGE</button>
        <button type="button" role="tab" aria-selected={activeTab === 'save'} class:is-active={activeTab === 'save'} on:click={() => (activeTab = 'save')}>SAVE</button>
        <button type="button" role="tab" aria-selected={activeTab === 'load'} class:is-active={activeTab === 'load'} on:click={() => (activeTab = 'load')}>LOAD</button>
        <button type="button" role="tab" aria-selected={activeTab === 'settings'} class:is-active={activeTab === 'settings'} on:click={() => (activeTab = 'settings')}>OPT</button>
      </div>

      <div class="nes-mm-body">
        <div class="nes-energy-rail" aria-label="Unlocked Acts">
          {#each STAGE_ORDER as rId, idx}
            {@const unlocked = unlockedRealms.includes(rId)}
            {@const current = rId === currentRealmId}
            <div class="nes-energy-row" class:is-unlocked={unlocked} class:is-current={current}>
              <span class="nes-energy-tag">A{idx + 1}</span>
              <span class="nes-energy-pips" aria-hidden="true">
                {#each [0, 1, 2, 3, 4] as pip}<i class:is-filled={unlocked && (current || pip < 4)}></i>{/each}
              </span>
            </div>
          {/each}
          <div class="nes-clear-stat">{visitedSlugs.length}/{totalRecords}</div>
          <div class="nes-clear-stat" title="Cosmic Menu Courses Recovered">MENU {unlockedCourseIds.size}/{COSMIC_MENU_COURSES.length}</div>
        </div>

        <div class="nes-mm-well">
          {#if activeTab === 'main'}
            <div class="nes-submenu-list">
              <button type="button" class="nes-action-btn nes-action-btn--gold" on:click={() => { closeMenu(); if (sessionState !== 'playing') dispatch('startgame') }}>
                <span class="nes-cursor-eye nes-cursor-eye--always" aria-hidden="true"></span><span>{sessionState === 'playing' ? 'RESUME GAME' : '1P START'}</span>
              </button>
              <button type="button" class="nes-action-btn" on:click={() => (activeTab = 'save')}>
                <span class="nes-cursor-eye" aria-hidden="true"></span><span>GET PASSWORD</span>
              </button>
              <button type="button" class="nes-action-btn" on:click={() => (activeTab = 'load')}>
                <span class="nes-cursor-eye" aria-hidden="true"></span><span>ENTER PASSWORD</span>
              </button>
              <button type="button" class="nes-action-btn" on:click={() => { closeMenu(); if (sessionState !== 'playing') dispatch('startgame'); dispatch('togglemap') }}>
                <span class="nes-cursor-eye" aria-hidden="true"></span><span>{isMapMode ? 'FLIGHT VIEW' : 'STAR MAP [M]'}</span>
              </button>
              <button type="button" class="nes-action-btn" on:click={() => (activeTab = 'settings')}>
                <span class="nes-cursor-eye" aria-hidden="true"></span><span>OPTIONS</span>
              </button>
              <div class="nes-cosmic-menu" data-timeline-cosmic-menu>
                <div class="nes-cosmic-menu__head">COSMIC MENU QUEST ({unlockedCourseIds.size}/{COSMIC_MENU_COURSES.length})</div>
                {#each COSMIC_MENU_COURSES as course}
                  {@const found = unlockedCourseIds.has(course.courseNumber)}
                  <div class="nes-cosmic-menu__row" class:is-found={found}>
                    <i class="nes-cosmic-menu__pip" class:is-found={found} aria-hidden="true"></i>
                    <span>C{course.courseNumber}: {found ? course.title : `${course.actCode} UNDISCOVERED`}</span>
                  </div>
                {/each}
              </div>
            </div>
          {:else if activeTab === 'save'}
            <div class="nes-pass-layout">
              <div class="nes-mm-grid" aria-hidden="true">
                <div class="nes-mm-grid__head">
                  <span></span>{#each GRID_COLS as col}<span>{col}</span>{/each}
                </div>
                {#each GRID_ROWS as row, rIdx}
                  <div class="nes-mm-grid__row">
                    <span class="nes-mm-grid__lbl">{row}</span>
                    {#each [0, 1, 2, 3] as cIdx}
                      {@const pip = passwordPips[rIdx * 4 + cIdx]}
                      <span class="nes-mm-cell">
                        {#if pip === 1}<i class="pip-blue"></i>{:else if pip === 2}<i class="pip-red"></i>{/if}
                      </span>
                    {/each}
                  </div>
                {/each}
              </div>

              <div class="nes-pass-readout">
                <div class="nes-pass-caption">RECORD THIS PASSWORD:</div>
                <output class="nes-pass-code" data-timeline-passcode-output>{generatedPasscode}</output>
                <div class="nes-btn-pair">
                  <button type="button" class="nes-action-btn nes-action-btn--gold" on:click={copyPasscode}>
                    {copiedFeedback ? '★ COPIED!' : 'COPY CODE'}
                  </button>
                  <button type="button" class="nes-action-btn" on:click={() => (activeTab = 'main')}>EXIT</button>
                </div>
              </div>
            </div>
          {:else if activeTab === 'load'}
            <div class="nes-load-box">
              <label class="nes-pass-caption" for="timeline-passcode-input">INPUT 16-CHAR PASSWORD:</label>
              <input
                id="timeline-passcode-input" type="text" bind:value={passcodeInput}
                placeholder="CHR-XXXX-XXXX-XXXX-XXXX" autocomplete="off" spellcheck="false"
                class="nes-pass-input" on:keydown={(e) => { if (e.key === 'Enter') submitPasscode() }}
              />
              {#if passcodeError}<p class="nes-msg nes-msg--err" role="alert">{passcodeError}</p>{/if}
              {#if passcodeSuccess}<p class="nes-msg nes-msg--ok" role="status">{passcodeSuccess}</p>{/if}
              <div class="nes-btn-pair">
                <button type="button" class="nes-action-btn nes-action-btn--gold" on:click={submitPasscode}>START</button>
                <button type="button" class="nes-action-btn" on:click={() => (activeTab = 'main')}>EXIT</button>
              </div>
            </div>
          {:else if activeTab === 'settings'}
            <div class="nes-opt-list">
              <div class="nes-opt-row">
                <span>SOUND / SFX</span>
                <button type="button" class="nes-action-btn" on:click={() => applyAudioPreference(!audioEnabled)}>
                  {audioEnabled ? 'ON' : 'OFF'}
                </button>
              </div>
              <div class="nes-opt-row">
                <span>CHR GLITCH</span>
                <div class="nes-pill-group">
                  {#each ['clean', 'standard', 'corrupted'] as preset}
                    <button
                      type="button" class:is-active={chrFaultPreset === preset}
                      on:click={() => applyChrPreset(preset as TimelineChrFaultPreset)}
                    >{preset === 'clean' ? 'OFF' : preset === 'standard' ? 'NES' : 'MAX'}</button>
                  {/each}
                </div>
              </div>
              <div class="nes-opt-row">
                <span>STAGE 1 RESET</span>
                <button type="button" class="nes-action-btn" on:click={() => { closeMenu(); dispatch('restart') }}>RESET</button>
              </div>
            </div>
          {/if}
        </div>
      </div>
    </div>
  </div>
{/if}
