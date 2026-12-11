<script lang="ts">
import {
  getRichMediaCapabilities,
  scheduleRichMediaActivation,
} from '@/utils/richMediaCapabilities'
import { createEventDispatcher, onMount, tick } from 'svelte'

type TimelineBackgroundMediaState =
  | 'poster'
  | 'loading'
  | 'playing'
  | 'paused'
  | 'unavailable'
type TimelineBackgroundMediaPolicy =
  | 'pending'
  | 'automatic'
  | 'manual'
  | 'reduced-motion'

export let videoSrc = '/assets/banner/universbg0001-0121.webm'
export let posterSrc = '/assets/banner/posters/universe-poster.webp'
export let endPosterSrc = ''
export let endLoopVideoSrc = ''
export let playbackRate = 0.25
export let eraKey = 'ancient-epoch'
export let tintColor = 'rgba(15, 23, 42, 0.22)'
export let loopStartSeconds = 0
export let playOnceHoldEnd = false
export let pauseVideo = false

const dispatch = createEventDispatcher<{
  settled: { settled: boolean }
  crescendo: { currentTime: number }
}>()

let container: HTMLDivElement | null = null
let video: HTMLVideoElement | null = null
let showVideo = false
let mediaState: TimelineBackgroundMediaState = 'poster'
let mediaPolicy: TimelineBackgroundMediaPolicy = 'pending'
let failureMessage = ''
let playbackTimeout = 0
let loadedVideoSrc = ''
let activeStreamSrc = ''
let inEndLoop = false
let crescendoFired = false
let mounted = false
let endedHeld = false

$: activePoster = (endedHeld || inEndLoop) && endPosterSrc ? endPosterSrc : posterSrc
$: if (mounted && videoSrc !== loadedVideoSrc) {
  endedHeld = false
  inEndLoop = false
  crescendoFired = false
  dispatch('settled', { settled: false })
  loadedVideoSrc = videoSrc
  activeStreamSrc = videoSrc
  if (!videoSrc) {
    clearPlaybackTimeout()
    video?.pause()
    showVideo = false
    mediaState = 'poster'
  } else if (mediaPolicy !== 'reduced-motion' && !pauseVideo) {
    if (!showVideo) {
      void startVideo()
    } else if (video) {
      void reloadVideoForEra()
    }
  }
}

$: if (mounted && video) {
  if (pauseVideo && mediaState === 'playing') {
    video.pause()
    mediaState = 'paused'
  } else if (!pauseVideo && mediaState === 'paused' && mediaPolicy !== 'reduced-motion') {
    void video.play().then(markPlaying).catch(() => {})
  } else if (!pauseVideo && !showVideo && videoSrc && mediaPolicy === 'automatic') {
    void startVideo()
  }
}

$: if (video && mediaState === 'playing') {
  syncPlaybackRate()
}

function clearPlaybackTimeout() {
  if (!playbackTimeout) return
  window.clearTimeout(playbackTimeout)
  playbackTimeout = 0
}

function syncPlaybackRate() {
  if (!video) return
  video.defaultPlaybackRate = playbackRate
  video.playbackRate = playbackRate
}

function markPlaying() {
  clearPlaybackTimeout()
  failureMessage = ''
  mediaState = 'playing'
  syncPlaybackRate()
}

function markUnavailable() {
  clearPlaybackTimeout()
  video?.pause()
  mediaState = 'unavailable'
  failureMessage =
    'Timeline background motion could not start. The still background remains available.'
}

async function reloadVideoForEra() {
  if (!video || mediaPolicy === 'reduced-motion') return
  mediaState = 'loading'
  video.pause()
  await tick()
  if (!video) return
  video.load()
  syncPlaybackRate()
  clearPlaybackTimeout()
  playbackTimeout = window.setTimeout(markUnavailable, 15_000)
  try {
    await video.play()
    markPlaying()
  } catch {
    // Still poster stays visible gracefully if autoplay or swap is interrupted
    mediaState = 'poster'
  }
}

async function startVideo(ignorePause = false) {
  if (
    !videoSrc ||
    (pauseVideo && !ignorePause) ||
    mediaPolicy === 'reduced-motion' ||
    mediaState === 'loading' ||
    mediaState === 'playing'
  ) {
    return
  }

  failureMessage = ''
  mediaState = 'loading'
  showVideo = true
  loadedVideoSrc = videoSrc
  activeStreamSrc = inEndLoop && endLoopVideoSrc ? endLoopVideoSrc : videoSrc
  await tick()

  if (!video) {
    markUnavailable()
    return
  }

  video.defaultMuted = true
  video.muted = true
  video.playsInline = true
  syncPlaybackRate()
  if (video.readyState === HTMLMediaElement.HAVE_NOTHING) video.load()
  clearPlaybackTimeout()
  playbackTimeout = window.setTimeout(markUnavailable, 20_000)

  try {
    await video.play()
    markPlaying()
  } catch {
    markUnavailable()
  }
}

export function start() {
  if (mediaPolicy === 'manual') void startVideo()
}

export function replayFromStart() {
  if (mediaPolicy === 'reduced-motion') return
  const wasInEndLoop = inEndLoop
  endedHeld = false
  inEndLoop = false
  crescendoFired = false
  activeStreamSrc = videoSrc
  dispatch('settled', { settled: false })
  if (video && (mediaState === 'playing' || mediaState === 'paused' || showVideo)) {
    if (wasInEndLoop) {
      void reloadVideoForEra()
    } else {
      video.currentTime = 0
      void video.play().then(markPlaying).catch(() => {})
    }
  } else {
    void startVideo(true)
  }
}

export function switchToEndLoopNow() {
  if (mediaPolicy === 'reduced-motion' || !endLoopVideoSrc || inEndLoop) return
  clearPlaybackTimeout()
  inEndLoop = true
  crescendoFired = true
  activeStreamSrc = endLoopVideoSrc
  dispatch('settled', { settled: true })
  if (video && showVideo) {
    void reloadVideoForEra()
  } else {
    void startVideo()
  }
}

function handleTimeUpdate() {
  if (!video || inEndLoop || !playOnceHoldEnd || crescendoFired) return
  // Big Bang reaches maximum explosive crescendo right at ~4.75s
  if (video.currentTime >= 4.75) {
    crescendoFired = true
    dispatch('crescendo', { currentTime: video.currentTime })
  }
}

function handleVideoEnded() {
  if (!video) return
  if (playOnceHoldEnd) {
    clearPlaybackTimeout()
    dispatch('settled', { settled: true })
    if (endLoopVideoSrc && !inEndLoop) {
      inEndLoop = true
      activeStreamSrc = endLoopVideoSrc
      void reloadVideoForEra()
      return
    }
    if (inEndLoop) {
      video.currentTime = 0
      void video.play().then(markPlaying).catch(() => {})
      return
    }
    endedHeld = true
    return
  }
  video.currentTime = loopStartSeconds > 0 ? loopStartSeconds : 0
  void video.play().catch(() => {})
}

onMount(() => {
  mounted = true
  loadedVideoSrc = videoSrc
  activeStreamSrc = videoSrc
  const reducedMotionQuery = window.matchMedia(
    '(prefers-reduced-motion: reduce)',
  )
  let cancelAutomaticStart = () => {}
  let inView = true
  let resumeWhenActive = false

  function isActive() {
    return document.visibilityState === 'visible' && inView
  }

  function scheduleAutomaticStart() {
    cancelAutomaticStart()
    cancelAutomaticStart = scheduleRichMediaActivation(() => {
      if (isActive()) void startVideo()
    })
  }

  function applyPolicy() {
    cancelAutomaticStart()
    cancelAutomaticStart = () => {}

    if (reducedMotionQuery.matches) {
      mediaPolicy = 'reduced-motion'
      video?.pause()
      showVideo = false
      mediaState = 'poster'
      failureMessage = ''
    } else if (getRichMediaCapabilities().shouldAutoload) {
      mediaPolicy = 'automatic'
      if (mediaState === 'poster') scheduleAutomaticStart()
    } else {
      mediaPolicy = 'manual'
    }
  }

  function syncActivity() {
    if (!isActive()) {
      resumeWhenActive = mediaState === 'playing'
      video?.pause()
      return
    }

    if (resumeWhenActive && video) {
      resumeWhenActive = false
      video.play().then(markPlaying).catch(markUnavailable)
    } else if (mediaPolicy === 'automatic' && mediaState === 'poster') {
      scheduleAutomaticStart()
    }
  }

  const observer = new IntersectionObserver(entries => {
    inView = entries.some(entry => entry.isIntersecting)
    syncActivity()
  })
  if (container) observer.observe(container)
  reducedMotionQuery.addEventListener('change', applyPolicy)
  document.addEventListener('visibilitychange', syncActivity)
  applyPolicy()

  return () => {
    mounted = false
    cancelAutomaticStart()
    observer.disconnect()
    reducedMotionQuery.removeEventListener('change', applyPolicy)
    document.removeEventListener('visibilitychange', syncActivity)
    clearPlaybackTimeout()
    video?.pause()
  }
})
</script>

<div
  bind:this={container}
  class="pointer-events-none absolute inset-0 z-0 overflow-hidden"
  data-timeline-background-video={eraKey}
  data-timeline-background-media-state={mediaState}
  data-timeline-background-media-policy={mediaPolicy}
  aria-hidden="true"
>
  {#key activePoster}
    <img
      class="h-full w-full object-cover [image-rendering:pixelated] transition-opacity duration-500"
      src={activePoster}
      alt=""
      loading="eager"
      fetchpriority="high"
      decoding="async"
    />
  {/key}
  {#if showVideo}
    <video
      bind:this={video}
      class={`absolute inset-0 h-full w-full object-cover [image-rendering:pixelated] transition-opacity duration-500 ${mediaState === 'playing' || endedHeld || inEndLoop ? 'opacity-100' : 'opacity-0'}`}
      muted
      loop={inEndLoop || (!playOnceHoldEnd && loopStartSeconds <= 0)}
      playsinline
      preload="auto"
      on:play={syncPlaybackRate}
      on:playing={markPlaying}
      on:timeupdate={handleTimeUpdate}
      on:ended={handleVideoEnded}
      on:error={markUnavailable}
    >
      <source src={activeStreamSrc || videoSrc} type="video/webm" on:error={markUnavailable} />
    </video>
    {#if endLoopVideoSrc && !inEndLoop}
      <video class="hidden" muted preload="auto" src={endLoopVideoSrc} aria-hidden="true"></video>
    {/if}
  {/if}
  <div
    class="absolute inset-0 transition-colors duration-700"
    style={`background-color: ${tintColor}`}
  ></div>
</div>

{#if mediaState === 'unavailable'}
  <div
    class="pointer-events-auto absolute right-3 top-3 z-20 max-w-xs rounded-lg border border-amber-200/35 bg-slate-950/92 p-3 font-mono text-xs text-slate-100 shadow-xl backdrop-blur"
    role="status"
    data-timeline-background-media-failure
  >
    <p>{failureMessage}</p>
    <button
      type="button"
      class="mt-2 rounded border border-cyan-100/30 px-3 py-1.5 font-bold text-cyan-50 transition hover:border-cyan-100/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200"
      on:click={startVideo}
      data-timeline-interactive
    >
      Retry background motion
    </button>
  </div>
{/if}
