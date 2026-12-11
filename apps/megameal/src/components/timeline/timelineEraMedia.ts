export type TimelineEraMedia = {
  eraKey: string
  videoSrc: string
  posterSrc: string
  endPosterSrc?: string
  endLoopVideoSrc?: string
  playbackRate: number
  tintColor: string
  loopStartSeconds?: number
  playOnceHoldEnd?: boolean
}

const DEFAULT_ERA_MEDIA: TimelineEraMedia = {
  eraKey: 'ancient-epoch',
  videoSrc: '/videos/big-bang-lofi.webm',
  posterSrc: '/assets/banner/posters/big-bang-start-poster.webp',
  endPosterSrc: '/assets/banner/posters/big-bang-lofi-poster.webp',
  endLoopVideoSrc: '/videos/big-bang-loop-lofi.webm',
  playbackRate: 1,
  tintColor: 'rgba(0, 0, 0, 0)',
  playOnceHoldEnd: true,
}

// Verified word-free space & era backdrops only (zero title cards or text banners).
const ERA_MEDIA_BY_KEY: Record<string, TimelineEraMedia> = {
  'cosmic-origin': DEFAULT_ERA_MEDIA,
  'ancient-epoch': DEFAULT_ERA_MEDIA,
  'awakening-era': {
    eraKey: 'awakening-era',
    videoSrc: '/videos/deep-time2.webm',
    posterSrc: '/posts/timeline/awakening-era.png',
    playbackRate: 0.3,
    tintColor: 'rgba(8, 12, 28, 0.38)',
  },
  'conflict-epoch': {
    eraKey: 'conflict-epoch',
    videoSrc: '/videos/deep-time3.webm',
    posterSrc: '/posts/timeline/conflict-era.png',
    playbackRate: 0.32,
    tintColor: 'rgba(18, 8, 32, 0.4)',
  },
  'singularity-conflict': {
    eraKey: 'singularity-conflict',
    videoSrc: '/videos/deep-time3.webm',
    posterSrc: '/posts/timeline/singularity-conflict.png',
    playbackRate: 0.35,
    tintColor: 'rgba(20, 6, 18, 0.42)',
  },
  'golden-age': {
    eraKey: 'golden-age',
    videoSrc: '/assets/banner/golden-era12fps.webm',
    posterSrc: '/assets/banner/posters/golden-era-poster.webp',
    playbackRate: 0.4,
    tintColor: 'rgba(8, 10, 24, 0.42)',
  },
  'preservation-era': {
    eraKey: 'preservation-era',
    videoSrc: '/assets/banner/universbg0001-0121.webm',
    posterSrc: '/assets/banner/posters/universe-poster.webp',
    playbackRate: 0.25,
    tintColor: 'rgba(6, 12, 26, 0.38)',
  },
  'transcendent-age': {
    eraKey: 'transcendent-age',
    videoSrc: '/videos/deep-time4.webm',
    posterSrc: '/posts/timeline/end-of-time.png',
    playbackRate: 0.28,
    tintColor: 'rgba(6, 18, 28, 0.42)',
  },
  'final-epoch': {
    eraKey: 'final-epoch',
    videoSrc: '/videos/deep-time4.webm',
    posterSrc: '/posts/timeline/end-of-time.png',
    playbackRate: 0.25,
    tintColor: 'rgba(2, 6, 18, 0.46)',
  },
}

export function getTimelineEraMedia(eraKey?: string | null): TimelineEraMedia {
  if (!eraKey) return DEFAULT_ERA_MEDIA
  return ERA_MEDIA_BY_KEY[eraKey] ?? DEFAULT_ERA_MEDIA
}
