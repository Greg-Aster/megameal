<script lang="ts">
import { formatTimelineYear } from '@merkin/shared-content'
import { createEventDispatcher, onDestroy, tick } from 'svelte'
import type {
  TimelineCarouselScreen,
  TimelinePortalEvent,
} from './timelinePortalCarouselModel'
import {
  type TimelineDecodedStory,
  loadTimelineStoryPacket,
} from './timelineStoryLoader'

export let activeEvent: TimelinePortalEvent | null = null
export let activeScreen: TimelineCarouselScreen | null = null

const dispatch = createEventDispatcher<{
  close: undefined
  decoded: { slug: string }
}>()

// Real 4-bitplane 8x8 CHR VRAM loader buffer (16x4 = 64 planar tiles, 32 bytes/tile = 2048 bytes VRAM)
const TILE_SIZE = 8
const COLS = 16
const ROWS = 4
const WIDTH = COLS * TILE_SIZE // 128
const HEIGHT = ROWS * TILE_SIZE // 32
const TILE_BYTES = 32
const VRAM_BYTES = COLS * ROWS * TILE_BYTES

let loaderCanvas: HTMLCanvasElement | null = null
let readerEl: HTMLDivElement | null = null
let loading = false
let progress = 0
let statusLine = 'INITIALIZING CHR DECODER...'
let packet: TimelineDecodedStory | null = null
let activeLoadToken = 0
let loaderAnimFrame = 0
let loaderTick = 0

function packRgba(r: number, g: number, b: number, a = 255): number {
  return ((a & 0xff) << 24) | ((b & 0xff) << 16) | ((g & 0xff) << 8) | (r & 0xff)
}

const LOADER_PALETTE = new Uint32Array([
  0,
  packRgba(8, 22, 42),
  packRgba(14, 116, 144),
  packRgba(34, 211, 238),
  packRgba(103, 232, 249),
  packRgba(254, 240, 138),
  packRgba(250, 204, 21),
  packRgba(255, 255, 255),
  packRgba(49, 16, 46),
  packRgba(192, 132, 252),
  packRgba(244, 114, 182),
  packRgba(251, 113, 133),
  packRgba(16, 185, 129),
  packRgba(52, 211, 153),
  packRgba(148, 163, 184),
  packRgba(226, 232, 240),
])

function paintChrTelemetryLoader() {
  if (!loaderCanvas) return
  const ctx = loaderCanvas.getContext('2d')
  if (!ctx) return

  const vram = new Uint8Array(VRAM_BYTES)
  const lockedCols = Math.round(progress * COLS)

  for (let ty = 0; ty < ROWS; ty++) {
    for (let tx = 0; tx < COLS; tx++) {
      const tileIdx = ty * COLS + tx
      const addr = tileIdx * TILE_BYTES
      const isLocked = tx < lockedCols
      const isFrontier = tx === lockedCols

      if (isLocked) {
        // Clean verified 4bpp CHR sector block + signal carrier wave
        for (let y = 1; y < 7; y++) {
          const border = y === 1 || y === 6 ? 0x7e : 0x42
          const fill =
            y >= 2 && y <= 5 && ((tx + ty + loaderTick) % 4 === 0 ? 0x3c : 0x7e)
              ? 0x3c
              : 0x00
          // Color index 4 (cyan) or 5 (gold on carrier row)
          const useGold =
            ty === ((tx + Math.floor(loaderTick / 2)) & 3) && y >= 3 && y <= 4
          if (useGold) {
            vram[addr + y] = fill | border // plane 0
            vram[addr + 16 + y] = fill | border // plane 2 -> idx 5
          } else {
            vram[addr + 16 + y] = border | fill // plane 2 -> idx 4
          }
        }
      } else {
        // Real unverified planar VRAM static & address-pin bitplane XOR noise
        const seed = (loaderTick * 13 + tileIdx * 29) & 0xff
        for (let p = 0; p < 4; p++) {
          if (!isFrontier && p === 2) continue
          for (let y = 0; y < TILE_SIZE; y += isFrontier ? 1 : 2) {
            const noise = ((seed ^ (y * 37 + p * 53)) * 73) & 0xff
            vram[addr + p * TILE_SIZE + y] = isFrontier
              ? noise & 0x7e
              : noise & 0x24
          }
        }
      }
    }
  }

  // Decode planar 4bpp VRAM directly to 32-bit pixels (100% authentic hardware tile decode)
  const image = ctx.createImageData(WIDTH, HEIGHT)
  const out = new Uint32Array(image.data.buffer)
  for (let tile = 0; tile < COLS * ROWS; tile++) {
    const addr = tile * TILE_BYTES
    const top = Math.floor(tile / COLS) * TILE_SIZE
    const left = (tile % COLS) * TILE_SIZE
    for (let row = 0; row < TILE_SIZE; row++) {
      const p0 = vram[addr + row]
      const p1 = vram[addr + 8 + row]
      const p2 = vram[addr + 16 + row]
      const p3 = vram[addr + 24 + row]
      const dst = (top + row) * WIDTH + left
      for (let x = 0; x < TILE_SIZE; x++) {
        const shift = 7 - x
        const idx =
          ((p0 >> shift) & 1) |
          (((p1 >> shift) & 1) << 1) |
          (((p2 >> shift) & 1) << 2) |
          (((p3 >> shift) & 1) << 3)
        out[dst + x] = LOADER_PALETTE[idx]
      }
    }
  }
  ctx.putImageData(image, 0, 0)
}

function stepLoaderLoop() {
  loaderAnimFrame = 0
  if (!loading || typeof window === 'undefined') return
  loaderTick += 1
  paintChrTelemetryLoader()
  loaderAnimFrame = window.requestAnimationFrame(stepLoaderLoop)
}

async function beginDecode(target: TimelinePortalEvent) {
  const token = ++activeLoadToken
  loading = true
  packet = null
  progress = 0.08
  statusLine = 'LOCKING CHRONO-BEACON...'
  loaderTick = 0
  await tick()

  if (typeof window !== 'undefined') {
    if (loaderAnimFrame) window.cancelAnimationFrame(loaderAnimFrame)
    paintChrTelemetryLoader()
    loaderAnimFrame = window.requestAnimationFrame(stepLoaderLoop)
  }

  const startedAt = typeof performance !== 'undefined' ? performance.now() : 0
  const decoded = await loadTimelineStoryPacket(target, (frac, msg) => {
    if (token !== activeLoadToken) return
    progress = Math.max(progress, frac * 0.88)
    statusLine = msg
  })
  if (token !== activeLoadToken) return

  // Ensure the authentic 4bpp CHR sector-verify sweep plays cleanly (~420ms minimum beat)
  const elapsed =
    (typeof performance !== 'undefined' ? performance.now() : 420) - startedAt
  const remaining = Math.max(120, 440 - elapsed)
  const steps = 4
  for (let s = 1; s <= steps; s++) {
    await new Promise(r => setTimeout(r, remaining / steps))
    if (token !== activeLoadToken) return
    progress = 0.88 + (0.12 * s) / steps
    paintChrTelemetryLoader()
  }

  loading = false
  if (loaderAnimFrame && typeof window !== 'undefined') {
    window.cancelAnimationFrame(loaderAnimFrame)
    loaderAnimFrame = 0
  }
  packet = decoded
  dispatch('decoded', { slug: target.slug })
  await tick()
  readerEl?.focus({ preventScroll: true })
}

$: if (activeEvent) {
  void beginDecode(activeEvent)
} else {
  activeLoadToken += 1
  loading = false
  packet = null
}

onDestroy(() => {
  activeLoadToken += 1
  if (loaderAnimFrame && typeof window !== 'undefined') {
    window.cancelAnimationFrame(loaderAnimFrame)
  }
})
</script>

{#if activeEvent}
  <div
    class="timeline-story-backdrop pointer-events-auto"
    role="dialog"
    aria-modal="true"
    aria-label={`Archival transmission: ${activeEvent.title}`}
    data-timeline-interactive
    data-timeline-story-window
    on:click|self={() => dispatch('close')}
  >
    <div class="timeline-story-terminal">
      <header class="timeline-story-terminal__header">
        <div class="timeline-story-terminal__meta">
          <span class="timeline-story-terminal__badge">
            {formatTimelineYear(activeEvent.year)}
          </span>
          <span class="timeline-story-terminal__sep" aria-hidden="true"></span>
          <span class="timeline-story-terminal__era">
            {(activeScreen?.eraKey || activeEvent.era || 'archive').replaceAll('-', ' ')}
          </span>
        </div>
        <button
          type="button"
          class="timeline-story-terminal__close"
          aria-label="Close story window and return to expedition"
          data-timeline-story-close
          on:click={() => dispatch('close')}
        >
          <span aria-hidden="true">✕</span> ESC
        </button>
      </header>

      {#if loading}
        <div class="timeline-story-loader" role="status" aria-live="polite" data-timeline-chr-loader>
          <div class="timeline-story-loader__kicker">
            DECODING SIGNAL · {Math.min(16, Math.max(1, Math.ceil(progress * 16)))}/16
          </div>
          <h2 class="timeline-story-loader__title">{activeEvent.title}</h2>
          <canvas
            bind:this={loaderCanvas}
            width={WIDTH}
            height={HEIGHT}
            class="timeline-story-loader__canvas"
            aria-hidden="true"
          ></canvas>
          <div class="timeline-story-loader__status">
            <span>{statusLine}</span>
            <strong>{Math.round(progress * 100)}%</strong>
          </div>
        </div>
      {:else if packet}
        <div
          class="timeline-story-terminal__scroll"
          bind:this={readerEl}
          role="region"
          aria-label={packet.title}
          tabindex="0"
        >
          <h2 class="timeline-story-terminal__title">{packet.title}</h2>
          {#if activeScreen?.stillSrc && !packet.videoEmbedSrc && !packet.nativeVideoSrc}
            <div class="timeline-story-terminal__hero">
              <img src={activeScreen.stillSrc} alt="" loading="eager" decoding="async" />
            </div>
          {/if}

          {#if packet.videoEmbedSrc}
            <div class="timeline-story-terminal__video">
              <iframe
                src={packet.videoEmbedSrc}
                title={packet.title}
                loading="lazy"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowfullscreen
              ></iframe>
            </div>
          {:else if packet.nativeVideoSrc}
            <div class="timeline-story-terminal__video">
              <!-- svelte-ignore a11y_media_has_caption -->
              <video src={packet.nativeVideoSrc} controls playsinline preload="metadata"></video>
            </div>
          {/if}

          <div class="timeline-story-terminal__prose">
            {@html packet.html}
          </div>
        </div>

        <footer class="timeline-story-terminal__footer">
          <button
            type="button"
            class="timeline-story-terminal__return"
            on:click={() => dispatch('close')}
          >
            <span class="timeline-story-terminal__eye" aria-hidden="true"></span>
            <span>Back to ship</span>
          </button>
          {#if packet.standaloneHref}
            <a
              href={packet.standaloneHref}
              target="_blank"
              rel="noopener noreferrer"
              class="timeline-story-terminal__ext"
            >
              <span>Full page</span>
              <span aria-hidden="true">↗</span>
            </a>
          {/if}
        </footer>
      {/if}
    </div>
  </div>
{/if}
