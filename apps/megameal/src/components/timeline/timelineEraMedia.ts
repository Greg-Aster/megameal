export type TimelineEraMedia = {
  eraKey: string
  videoSrc: string
  posterSrc: string
  playbackRate: number
  tintColor: string
}

const DEFAULT_ERA_MEDIA: TimelineEraMedia = {
  eraKey: 'ancient-epoch',
  videoSrc: '/assets/banner/universbg0001-0121.webm',
  posterSrc: '/assets/banner/posters/universe-poster.webp',
  playbackRate: 0.25,
  tintColor: 'rgba(6, 10, 22, 0.34)',
}

// Verified word-free space & era backdrops only (zero title cards or text banners).
const ERA_MEDIA_BY_KEY: Record<string, TimelineEraMedia> = {
  'ancient-epoch': DEFAULT_ERA_MEDIA,
  'awakening-era': {
    eraKey: 'awakening-era',
    videoSrc: '',
    posterSrc: '/posts/timeline/awakening-era.png',
    playbackRate: 0.25,
    tintColor: 'rgba(8, 12, 28, 0.42)',
  },
  'conflict-epoch': {
    eraKey: 'conflict-epoch',
    videoSrc: '',
    posterSrc: '/posts/timeline/conflict-era.png',
    playbackRate: 0.25,
    tintColor: 'rgba(18, 8, 32, 0.44)',
  },
  'singularity-conflict': {
    eraKey: 'singularity-conflict',
    videoSrc: '',
    posterSrc: '/posts/timeline/singularity-conflict.png',
    playbackRate: 0.25,
    tintColor: 'rgba(20, 6, 18, 0.44)',
  },
  'golden-age': {
    eraKey: 'golden-age',
    videoSrc: '/assets/banner/golden-era12fps.webm',
    posterSrc: '/assets/banner/posters/golden-era-poster.webp',
    playbackRate: 0.4,
    tintColor: 'rgba(8, 10, 24, 0.45)',
  },
  'preservation-era': {
    eraKey: 'preservation-era',
    videoSrc: '/assets/banner/universbg0001-0121.webm',
    posterSrc: '/assets/banner/posters/universe-poster.webp',
    playbackRate: 0.25,
    tintColor: 'rgba(6, 12, 26, 0.4)',
  },
  'transcendent-age': {
    eraKey: 'transcendent-age',
    videoSrc: '',
    posterSrc: '/posts/timeline/end-of-time.png',
    playbackRate: 0.25,
    tintColor: 'rgba(6, 18, 28, 0.44)',
  },
  'final-epoch': {
    eraKey: 'final-epoch',
    videoSrc: '',
    posterSrc: '/posts/timeline/end-of-time.png',
    playbackRate: 0.25,
    tintColor: 'rgba(2, 6, 18, 0.5)',
  },
}

export function getTimelineEraMedia(eraKey?: string | null): TimelineEraMedia {
  if (!eraKey) return DEFAULT_ERA_MEDIA
  return ERA_MEDIA_BY_KEY[eraKey] ?? DEFAULT_ERA_MEDIA
}
