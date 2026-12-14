import {
  type EraConfig,
  type EraConfigMap,
  type TimelineEvent,
  type TimelineViewConfig,
  defaultTimelineViewConfig,
} from '@/services/TimelineConfig'

export { defaultTimelineViewConfig }
export type { EraConfig, EraConfigMap, TimelineEvent, TimelineViewConfig }

// Define era display names with ability to customize
export const defaultEraDisplayNames: { [key: string]: string } = {
  'ancient-epoch': 'The Ancient Epoch',
  'awakening-era': 'The Awakening Era',
  'conflict-epoch': 'The Conflict Epoch',
  'golden-age': 'The Corporate Golden Age',
  'preservation-era': 'The Preservation Era',
  'singularity-conflict': 'Transtemporal Singularity Conflict',
  'transcendent-age': 'The Transcendent Age',
  'final-epoch': 'The Final Epoch',
  unknown: 'Unknown Era',
}

// Default era configuration with numeric years - CENTRALIZED DEFINITION.
// Use finite numbers so sorting, filtering, and slider math stay simple; large
// endpoints can be written as scientific notation in config and frontmatter.
export const defaultEraConfig: EraConfigMap = {
  'all-time': {
    displayName: 'All-Time',
    startYear: 1,
    endYear: 1e100,
    zoomLevel: 1,
    panToYear: 2.5e4,
    backgroundImage: '/assets/banner/posters/universe-poster.webp',
    backgroundVideo: '/assets/banner/universbg0001-0121.webm',
    backgroundVideoPlaybackRate: 0.25,
  },
  'all-eras': {
    displayName: 'All-Eras',
    startYear: 1,
    endYear: 1e100,
    zoomLevel: 1.3,
    panToYear: 2.5e4,
    backgroundImage: '/assets/banner/posters/universe-poster.webp',
    backgroundVideo: '/assets/banner/universbg0001-0121.webm',
    backgroundVideoPlaybackRate: 0.25,
  },
  'ancient-epoch': {
    displayName: 'The Ancient Epoch',
    startYear: 1,
    endYear: 5e3,
    zoomLevel: 3,
    panToYear: 1,
    backgroundImage: '/posts/timeline/singularity-conflict.png',
  },
  'awakening-era': {
    displayName: 'The Awakening Era',
    startYear: 5.001e3,
    endYear: 2.5e4,
    zoomLevel: 2.75,
    panToYear: 1e4,
    backgroundImage: '/posts/timeline/awakening-era.png',
  },
  'conflict-epoch': {
    displayName: 'The Conflict Epoch',
    startYear: 2.5001e4,
    endYear: 3.05e4,
    zoomLevel: 2.75,
    panToYear: 2.8e4,
    backgroundImage: '/posts/timeline/conflict-era.png',
  },
  'golden-age': {
    displayName: 'The Corporate Golden Age',
    startYear: 3.0501e4,
    endYear: 3.45e4,
    zoomLevel: 2.75,
    panToYear: 3.3e4,
    backgroundImage: '/assets/banner/posters/golden-era-poster.webp',
  },
  'preservation-era': {
    displayName: 'The Preservation Era',
    startYear: 3.4501e4,
    endYear: 3.55e4,
    zoomLevel: 2.75,
    panToYear: 3.5e4,
    backgroundImage: '/assets/banner/posters/golden-era-poster.webp',
  },
  'transcendent-age': {
    displayName: 'The Transcendent Age',
    startYear: 3.5501e4,
    endYear: 4.5e4,
    zoomLevel: 2.75,
    panToYear: 3.7e4,
    backgroundImage: '/posts/timeline/singularity-conflict.png',
  },
  // Overlapping era - spans multiple epochs
  'singularity-conflict': {
    displayName: 'Transtemporal Singularity Conflict',
    startYear: 1.5e4,
    endYear: 4.8e4,
    zoomLevel: 2,
    panToYear: 3e4,
    backgroundImage: '/posts/timeline/singularity-conflict.png',
  },
  'final-epoch': {
    displayName: 'The Final Epoch',
    startYear: 4.5001e4,
    endYear: 1e100,
    zoomLevel: 2.5,
    panToYear: 5e4,
    backgroundImage: '/posts/timeline/singularity-conflict.png',
  },
  unknown: {
    displayName: 'Unknown Era',
    startYear: Number.NEGATIVE_INFINITY,
    endYear: Number.POSITIVE_INFINITY,
    zoomLevel: 1,
    backgroundImage: '/posts/timeline/singularity-conflict.png',
  },
}

// Helper function to get era ranges in the format expected by getEraFromYear
export function getDefaultEraRanges(): { [key: string]: [number, number] } {
  const ranges: { [key: string]: [number, number] } = {}

  Object.entries(defaultEraConfig).forEach(([era, config]) => {
    ranges[era] = [config.startYear, config.endYear]
  })

  return ranges
}

// Function to determine era based on year - with dynamic configuration
export function getEraFromYear(
  year: number,
  eraConfig?: { [key: string]: [number, number] },
): string {
  // Use default ranges from centralized config
  const defaultRanges = getDefaultEraRanges()

  // Use provided config or default
  const config = eraConfig || defaultRanges

  const mainEpochs = [
    'ancient-epoch',
    'awakening-era',
    'conflict-epoch',
    'golden-age',
    'preservation-era',
    'transcendent-age',
    'final-epoch',
  ]

  for (const era of mainEpochs) {
    const range = config[era]
    if (range && year >= range[0] && year <= range[1]) {
      return era
    }
  }

  // Find which overlapping or custom era contains this year
  for (const [era, [startYear, endYear]] of Object.entries(config)) {
    if (
      era === 'all-time' ||
      era === 'all-eras' ||
      era === 'unknown' ||
      mainEpochs.includes(era)
    ) {
      continue
    }
    if (year >= startYear && year <= endYear) {
      return era
    }
  }

  return 'unknown'
}

/**
 * Find the era configuration for a specific year
 *
 * @param year The year to find config for
 * @param eraConfigs The era configurations to search
 * @returns The era configuration object and key, or null if not found
 */
export function getEraConfigForYear(
  year: number,
  eraConfigs: EraConfigMap,
): { key: string; config: EraConfig } | null {
  // First check main epochs
  const mainEpochs = [
    'ancient-epoch',
    'awakening-era',
    'conflict-epoch',
    'golden-age',
    'preservation-era',
    'transcendent-age',
    'final-epoch',
  ]

  for (const eraKey of mainEpochs) {
    const config = eraConfigs[eraKey]
    if (config && year >= config.startYear && year <= config.endYear) {
      return {
        key: eraKey,
        config: config,
      }
    }
  }

  // Then check overlapping eras
  for (const [eraKey, config] of Object.entries(eraConfigs)) {
    if (
      !mainEpochs.includes(eraKey) &&
      eraKey !== 'all-time' &&
      eraKey !== 'unknown' &&
      year >= config.startYear &&
      year <= config.endYear
    ) {
      return {
        key: eraKey,
        config: config,
      }
    }
  }

  // Fall back to unknown or all-time
  if (
    eraConfigs['all-time'] &&
    year >= eraConfigs['all-time'].startYear &&
    year <= eraConfigs['all-time'].endYear
  ) {
    return {
      key: 'all-time',
      config: eraConfigs['all-time'],
    }
  }

  return null
}

// Function to get display name for era
export function getEraDisplayName(
  era: string,
  customDisplayNames?: { [key: string]: string },
): string {
  // Check custom display names first
  if (customDisplayNames && customDisplayNames[era]) {
    return customDisplayNames[era]
  }

  // Fall back to default display names
  return defaultEraDisplayNames[era] || defaultEraDisplayNames['unknown']
}

// Function to get CSS classes for era
export function getEraClasses(
  era: string,
  customConfig?: EraConfigMap,
): string {
  // Check for custom era class in provided config
  if (customConfig && customConfig[era] && customConfig[era].badgeClass) {
    return customConfig[era].badgeClass
  }

  // Default styling based on era
  switch (era) {
    case 'ancient-epoch':
      return 'bg-[oklch(0.8_0.1_var(--hue))/0.1] dark:bg-[oklch(0.8_0.1_var(--hue))/0.2] text-[oklch(0.3_0.1_var(--hue))] dark:text-[oklch(0.8_0.1_var(--hue))]'
    case 'awakening-era':
      return 'bg-[oklch(0.7_0.2_var(--hue))/0.1] dark:bg-[oklch(0.7_0.2_var(--hue))/0.2] text-[oklch(0.3_0.2_var(--hue))] dark:text-[oklch(0.7_0.2_var(--hue))]'
    case 'golden-age':
      return 'bg-[oklch(0.6_0.3_var(--hue))/0.1] dark:bg-[oklch(0.6_0.3_var(--hue))/0.2] text-[oklch(0.3_0.3_var(--hue))] dark:text-[oklch(0.6_0.3_var(--hue))]'
    case 'preservation-era':
      return 'bg-[oklch(0.65_0.2_var(--hue))/0.1] dark:bg-[oklch(0.65_0.2_var(--hue))/0.2] text-[oklch(0.35_0.2_var(--hue))] dark:text-[oklch(0.75_0.2_var(--hue))]'
    case 'conflict-epoch':
      return 'bg-[oklch(0.5_0.1_var(--hue))/0.1] dark:bg-[oklch(0.5_0.1_var(--hue))/0.2] text-[oklch(0.2_0.1_var(--hue))] dark:text-[oklch(0.5_0.1_var(--hue))]'
    case 'singularity-conflict':
      return 'bg-[oklch(0.4_0.3_var(--hue))/0.1] dark:bg-[oklch(0.4_0.3_var(--hue))/0.2] text-[oklch(0.2_0.3_var(--hue))] dark:text-[oklch(0.4_0.3_var(--hue))]'
    case 'transcendent-age':
      return 'bg-[oklch(0.4_0.2_var(--hue))/0.1] dark:bg-[oklch(0.4_0.2_var(--hue))/0.2] text-[oklch(0.2_0.2_var(--hue))] dark:text-[oklch(0.4_0.2_var(--hue))]'
    case 'final-epoch':
      return 'bg-[oklch(0.3_0.3_var(--hue))/0.1] dark:bg-[oklch(0.3_0.3_var(--hue))/0.2] text-[oklch(0.1_0.3_var(--hue))] dark:text-[oklch(0.3_0.3_var(--hue))]'
    default:
      return 'bg-[oklch(0.9_0.05_var(--hue))/0.1] dark:bg-[oklch(0.3_0.05_var(--hue))/0.2] text-[oklch(0.4_0.05_var(--hue))] dark:text-[oklch(0.9_0.05_var(--hue))]'
  }
}

// Extract era configuration from timeline events
export function extractEraConfig(events: TimelineEvent[]): EraConfigMap {
  // Start with default config
  const config = { ...defaultEraConfig }

  // Look for banner posts with era configurations
  const bannerEvents = events.filter(event => event.bannerData?.eraConfig)

  if (bannerEvents.length > 0) {
    // Use the first banner with era config
    const primaryBanner = bannerEvents[0]
    if (primaryBanner.bannerData?.eraConfig) {
      // Merge with default config, maintaining default values for missing properties
      for (const [eraKey, eraSettings] of Object.entries(
        primaryBanner.bannerData.eraConfig,
      )) {
        if (config[eraKey]) {
          // Update existing era
          config[eraKey] = {
            ...config[eraKey],
            ...eraSettings,
          }
        } else {
          // Add new era
          config[eraKey] = {
            displayName: eraSettings.displayName,
            startYear: eraSettings.startYear,
            endYear: eraSettings.endYear,
            colorClass: '',
            badgeClass: '',
          }
        }
      }
    }
  }

  return config
}

// Function to group events by era
export function groupEventsByEra(events: TimelineEvent[]): {
  [era: string]: TimelineEvent[]
} {
  const grouped: { [era: string]: TimelineEvent[] } = {}

  events.forEach(event => {
    const era = event.era || 'unknown'
    if (!grouped[era]) {
      grouped[era] = []
    }
    grouped[era].push(event)
  })

  // Sort eras based on earliest year
  const sortedGrouped: { [era: string]: TimelineEvent[] } = {}
  Object.keys(grouped)
    .sort((a, b) => {
      const aFirstYear = Math.min(...grouped[a].map(e => e.year))
      const bFirstYear = Math.min(...grouped[b].map(e => e.year))
      return aFirstYear - bFirstYear
    })
    .forEach(era => {
      sortedGrouped[era] = grouped[era]
    })

  return sortedGrouped
}

// CONSTELLATION AND STAR MAP CONFIGURATION - SINGLE SOURCE OF TRUTH
// Era-based colors for star map visualization
export const eraColorMap: Record<string, string> = {
  'ancient-epoch': '#3b82f6',
  'awakening-era': '#8b5cf6',
  'golden-age': '#6366f1',
  'preservation-era': '#f59e0b',
  'conflict-epoch': '#ec4899',
  'singularity-conflict': '#ef4444',
  'transcendent-age': '#14b8a6',
  'final-epoch': '#22c55e',
  'cosmic-origin': '#ffffff',
  unknown: '#6366f1',
}

// Color spectrum for star visualization
export const colorSpectrum: string[] = [
  '#ef4444',
  '#f43f5e',
  '#f97316',
  '#f59e0b',
  '#eab308',
  '#facc15',
  '#22c55e',
  '#10b981',
  '#14b8a6',
  '#06b6d4',
  '#0ea5e9',
  '#3b82f6',
  '#6366f1',
  '#8b5cf6',
  '#a855f7',
  '#d946ef',
  '#ec4899',
]

// Star types for visual variety
export const starTypes: string[] = [
  'point',
  'classic',
  'sparkle',
  'refraction',
  'halo',
  'subtle',
]

// Constellation configuration for star positioning
export const constellationConfig: Record<
  string,
  {
    centerAzimuth: number
    centerElevation: number
    spread: number
    pattern: string
  }
> = {
  'ancient-epoch': {
    centerAzimuth: 0,
    centerElevation: 45,
    spread: 40,
    pattern: 'ancient_wisdom',
  },
  'awakening-era': {
    centerAzimuth: 60,
    centerElevation: 50,
    spread: 35,
    pattern: 'rising_dawn',
  },
  'golden-age': {
    centerAzimuth: 120,
    centerElevation: 55,
    spread: 45,
    pattern: 'crown',
  },
  'conflict-epoch': {
    centerAzimuth: 180,
    centerElevation: 40,
    spread: 40,
    pattern: 'crossed_swords',
  },
  'singularity-conflict': {
    centerAzimuth: 240,
    centerElevation: 45,
    spread: 35,
    pattern: 'supernova',
  },
  'transcendent-age': {
    centerAzimuth: 300,
    centerElevation: 60,
    spread: 40,
    pattern: 'ascension',
  },
  'final-epoch': {
    centerAzimuth: 340,
    centerElevation: 65,
    spread: 30,
    pattern: 'omega',
  },
  'cosmic-origin': {
    centerAzimuth: 30,
    centerElevation: 70,
    spread: 25,
    pattern: 'scattered',
  },
  // New eras from content
  wip: {
    centerAzimuth: 90,
    centerElevation: 45,
    spread: 30,
    pattern: 'scattered',
  },
  'the-dark-between': {
    centerAzimuth: 210,
    centerElevation: 35,
    spread: 35,
    pattern: 'scattered',
  },
  'preservation-era': {
    centerAzimuth: 270,
    centerElevation: 50,
    spread: 40,
    pattern: 'crown',
  },
  unknown: {
    centerAzimuth: 30,
    centerElevation: 35,
    spread: 25,
    pattern: 'scattered',
  },
}

// Constellation patterns for star positioning within each era
export const constellationPatterns: Record<
  string,
  Array<{ azOffset: number; elOffset: number }>
> = {
  ancient_wisdom: [
    { azOffset: 0, elOffset: 0 },
    { azOffset: -15, elOffset: 10 },
    { azOffset: 15, elOffset: 8 },
    { azOffset: -8, elOffset: -12 },
    { azOffset: 12, elOffset: -10 },
    { azOffset: 0, elOffset: 20 },
    { azOffset: -20, elOffset: -5 },
    { azOffset: 25, elOffset: -8 },
  ],
  rising_dawn: [
    { azOffset: -10, elOffset: -15 },
    { azOffset: 0, elOffset: 0 },
    { azOffset: 10, elOffset: 15 },
    { azOffset: -5, elOffset: 8 },
    { azOffset: 5, elOffset: 8 },
    { azOffset: 15, elOffset: 25 },
    { azOffset: -15, elOffset: 20 },
  ],
  crown: [
    { azOffset: 0, elOffset: 15 },
    { azOffset: -12, elOffset: 8 },
    { azOffset: 12, elOffset: 8 },
    { azOffset: -6, elOffset: 0 },
    { azOffset: 6, elOffset: 0 },
    { azOffset: -20, elOffset: -5 },
    { azOffset: 20, elOffset: -5 },
    { azOffset: 0, elOffset: -10 },
  ],
  crossed_swords: [
    { azOffset: -15, elOffset: 15 },
    { azOffset: 15, elOffset: -15 },
    { azOffset: 15, elOffset: 15 },
    { azOffset: -15, elOffset: -15 },
    { azOffset: 0, elOffset: 0 },
    { azOffset: -25, elOffset: 10 },
    { azOffset: 25, elOffset: -10 },
  ],
  supernova: [
    { azOffset: 0, elOffset: 0 },
    { azOffset: 0, elOffset: 20 },
    { azOffset: 17, elOffset: 10 },
    { azOffset: 20, elOffset: 0 },
    { azOffset: 17, elOffset: -10 },
    { azOffset: 0, elOffset: -20 },
    { azOffset: -17, elOffset: -10 },
    { azOffset: -20, elOffset: 0 },
    { azOffset: -17, elOffset: 10 },
  ],
  ascension: [
    { azOffset: 0, elOffset: 25 },
    { azOffset: -8, elOffset: 15 },
    { azOffset: 8, elOffset: 15 },
    { azOffset: -15, elOffset: 5 },
    { azOffset: 15, elOffset: 5 },
    { azOffset: -20, elOffset: -10 },
    { azOffset: 20, elOffset: -10 },
    { azOffset: 0, elOffset: -5 },
  ],
  omega: [
    { azOffset: -10, elOffset: 10 },
    { azOffset: 10, elOffset: 10 },
    { azOffset: -15, elOffset: 0 },
    { azOffset: 15, elOffset: 0 },
    { azOffset: -8, elOffset: -10 },
    { azOffset: 8, elOffset: -10 },
    { azOffset: 0, elOffset: 5 },
  ],
  scattered: [
    { azOffset: 5, elOffset: 8 },
    { azOffset: -12, elOffset: -5 },
    { azOffset: 18, elOffset: 12 },
    { azOffset: -8, elOffset: 15 },
    { azOffset: 10, elOffset: -10 },
    { azOffset: -15, elOffset: 3 },
  ],
}

// Connection patterns for constellation lines
export const connectionPatterns: Record<string, Array<[number, number]>> = {
  ancient_wisdom: [
    [0, 1],
    [0, 2],
    [1, 5],
    [2, 5],
    [0, 3],
    [0, 4],
  ],
  rising_dawn: [
    [0, 1],
    [1, 2],
    [1, 3],
    [1, 4],
    [2, 5],
    [2, 6],
  ],
  crown: [
    [0, 1],
    [0, 2],
    [1, 3],
    [2, 4],
    [3, 7],
    [4, 7],
    [5, 6],
  ],
  crossed_swords: [
    [0, 1],
    [2, 3],
    [0, 4],
    [1, 4],
    [2, 4],
    [3, 4],
  ],
  supernova: [
    [0, 1],
    [0, 2],
    [0, 3],
    [0, 4],
    [0, 5],
    [0, 6],
    [0, 7],
    [0, 8],
  ],
  ascension: [
    [0, 1],
    [0, 2],
    [1, 3],
    [2, 4],
    [3, 5],
    [4, 6],
    [7, 1],
    [7, 2],
  ],
  omega: [
    [0, 1],
    [2, 3],
    [4, 5],
    [0, 6],
    [1, 6],
    [2, 4],
    [3, 5],
  ],
  scattered: [
    [0, 1],
    [1, 2],
    [2, 3],
  ],
}

// Function to get timeline statistics
export function getTimelineStatistics(events: TimelineEvent[]): {
  totalEvents: number
  keyEvents: number
  yearSpan: number
  minYear: number
  maxYear: number
  categories: string[]
  eras: string[]
} {
  if (events.length === 0) {
    return {
      totalEvents: 0,
      keyEvents: 0,
      yearSpan: 0,
      minYear: 0,
      maxYear: 0,
      categories: [],
      eras: [],
    }
  }

  const years = events.map(event => event.year)
  const minYear = Math.min(...years)
  const maxYear = Math.max(...years)

  const uniqueCategories = [
    ...new Set(events.map(event => event.category).filter(Boolean)),
  ]
  const uniqueEras = [
    ...new Set(events.map(event => event.era).filter(Boolean)),
  ]

  return {
    totalEvents: events.length,
    keyEvents: events.filter(event => event.isKeyEvent).length,
    yearSpan: maxYear - minYear,
    minYear,
    maxYear,
    categories: uniqueCategories as string[],
    eras: uniqueEras as string[],
  }
}
