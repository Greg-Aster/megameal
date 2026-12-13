import { type TimelinePortalEvent, getTimelineRecordHref } from './timelinePortalCarouselModel'

export type TimelineDecodedStory = {
  slug: string
  title: string
  year: number
  era: string
  standaloneHref: string
  html: string
  videoEmbedSrc: string | null
  nativeVideoSrc: string | null
  fromFallback: boolean
}

const storyPacketCache = new Map<string, TimelineDecodedStory>()

const ALLOWED_TAGS = new Set([
  'P',
  'H2',
  'H3',
  'H4',
  'UL',
  'OL',
  'LI',
  'BLOCKQUOTE',
  'STRONG',
  'EM',
  'B',
  'I',
  'CODE',
  'PRE',
  'HR',
  'BR',
  'IMG',
  'FIGURE',
  'FIGCAPTION',
  'TABLE',
  'THEAD',
  'TBODY',
  'TR',
  'TH',
  'TD',
  'A',
  'DIV',
  'SPAN',
  'SECTION',
  'DL',
  'DT',
  'DD',
])

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function cleanExtractedContainer(root: Element, baseUrl: string): string {
  const clone = root.cloneNode(true) as Element

  for (const junk of clone.querySelectorAll(
    'script, style, nav, footer, button, form, input, svg, noscript, iframe, video, [data-no-story-reader], .merkin-share-actions, a.btn-card, .post-navigation, #toc',
  )) {
    junk.remove()
  }

  const walker = clone.ownerDocument.createTreeWalker(clone, NodeFilter.SHOW_ELEMENT)
  const toUnwrap: Element[] = []

  let current = walker.nextNode() as Element | null
  while (current) {
    if (!ALLOWED_TAGS.has(current.tagName)) {
      toUnwrap.push(current)
    } else {
      // Strip animation/layout classes (like .onload-animation opacity:0) so content renders cleanly inside the CHR terminal
      const attrs = [...current.attributes]
      for (const attr of attrs) {
        const name = attr.name.toLowerCase()
        if (name === 'src' && current.tagName === 'IMG') {
          try {
            const image = new URL(attr.value, baseUrl)
            if (image.protocol === 'https:' || image.origin === window.location.origin) {
              current.setAttribute('src', image.href)
            } else current.removeAttribute('src')
          } catch {
            current.removeAttribute('src')
          }
          current.setAttribute('loading', 'lazy')
          current.setAttribute('decoding', 'async')
        } else if (name === 'alt' && current.tagName === 'IMG') {
          // keep alt
        } else if (name === 'href' && current.tagName === 'A') {
          try {
            const link = new URL(attr.value, baseUrl)
            if (['https:', 'http:', 'mailto:'].includes(link.protocol)) {
              current.setAttribute('href', link.href)
              current.setAttribute('target', '_blank')
              current.setAttribute('rel', 'noopener noreferrer')
            } else current.removeAttribute('href')
          } catch {
            current.removeAttribute('href')
          }
        } else {
          current.removeAttribute(attr.name)
        }
      }
    }
    current = walker.nextNode() as Element | null
  }

  for (const el of toUnwrap) {
    el.replaceWith(...el.childNodes)
  }

  return clone.innerHTML.trim()
}

function extractMediaFromDoc(
  doc: Document,
  baseUrl: string,
): { videoEmbedSrc: string | null; nativeVideoSrc: string | null } {
  const iframe = doc.querySelector<HTMLIFrameElement>(
    'iframe[src*="youtube.com"], iframe[src*="youtube-nocookie.com"], iframe[src*="vimeo.com"]',
  )
  if (iframe?.getAttribute('src')) {
    return { videoEmbedSrc: iframe.getAttribute('src'), nativeVideoSrc: null }
  }

  const videoSource =
    doc.querySelector<HTMLVideoElement>('#post-container video[src], main video[src]') ||
    doc.querySelector<HTMLSourceElement>(
      '#post-container video source[src], main video source[src]',
    )
  const rawSrc = videoSource?.getAttribute('src')
  if (rawSrc) {
    try {
      return {
        videoEmbedSrc: null,
        nativeVideoSrc: new URL(rawSrc, baseUrl).href,
      }
    } catch {
      return { videoEmbedSrc: null, nativeVideoSrc: rawSrc }
    }
  }
  return { videoEmbedSrc: null, nativeVideoSrc: null }
}

export async function loadTimelineStoryPacket(
  event: TimelinePortalEvent,
  onProgress?: (fraction: number, statusLine: string) => void,
): Promise<TimelineDecodedStory> {
  const standaloneHref = getTimelineRecordHref(event.url)
  const fetchPath = (event.url || '').split('#', 1)[0]

  const cached = storyPacketCache.get(event.slug)
  if (cached) {
    onProgress?.(1, 'CACHE VERIFIED // CHRONO-PACKET READY')
    return cached
  }

  const fallbackHtml = `<p>${escapeHtml(
    event.description || 'Archival transmission logged in the MEGAMEAL chronology.',
  )}</p>`

  if (!fetchPath || typeof window === 'undefined') {
    return {
      slug: event.slug,
      title: event.title,
      year: event.year,
      era: event.era || 'unknown',
      standaloneHref,
      html: fallbackHtml,
      videoEmbedSrc: null,
      nativeVideoSrc: null,
      fromFallback: true,
    }
  }

  try {
    onProgress?.(0.18, 'LOCKING SUBSPACE CARRIER...')
    const resolvedUrl = new URL(fetchPath, window.location.origin).toString()
    const response = await fetch(resolvedUrl, {
      headers: { Accept: 'text/html' },
    })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)

    onProgress?.(0.54, 'DEMODULATING 4-BITPLANE TELEMETRY...')
    const rawHtml = await response.text()

    onProgress?.(0.82, 'RECONSTRUCTING ARCHIVAL RECORD...')
    const doc = new DOMParser().parseFromString(rawHtml, 'text/html')
    const { videoEmbedSrc, nativeVideoSrc } = extractMediaFromDoc(doc, resolvedUrl)

    const candidates = [
      ...doc.querySelectorAll('[data-pagefind-body]'),
      ...doc.querySelectorAll('#cookbook-reader .custom-md, #cookbook-reader'),
      ...doc.querySelectorAll('#post-container .custom-md'),
      ...doc.querySelectorAll('#panel-specs'),
      ...doc.querySelectorAll('main article'),
    ]

    let extracted = ''
    for (const candidate of candidates) {
      const cleaned = cleanExtractedContainer(candidate, resolvedUrl)
      if (cleaned.replace(/<[^>]+>/g, '').trim().length > 40) {
        extracted = cleaned
        break
      }
    }

    const packet: TimelineDecodedStory = {
      slug: event.slug,
      title: event.title,
      year: event.year,
      era: event.era || 'unknown',
      standaloneHref,
      html: extracted || fallbackHtml,
      videoEmbedSrc,
      nativeVideoSrc,
      fromFallback: !extracted,
    }
    storyPacketCache.set(event.slug, packet)
    onProgress?.(1, 'TRANSMISSION DECODED')
    return packet
  } catch {
    onProgress?.(1, 'CARRIER INTERRUPTED // SHOWING BEACON SUMMARY')
    return {
      slug: event.slug,
      title: event.title,
      year: event.year,
      era: event.era || 'unknown',
      standaloneHref,
      html: fallbackHtml,
      videoEmbedSrc: null,
      nativeVideoSrc: null,
      fromFallback: true,
    }
  }
}
