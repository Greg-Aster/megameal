import {
  TIMELINE_REALM_ORDER,
  type TimelineRealmId,
} from './timelineSpacetimeGraph'

export const timelineVisitedRecordsStorageKey =
  'megameal:timeline:visited-records:v1'
export const timelineUnlockedActsStorageKey =
  'megameal:timeline:unlocked-acts:v1'

export type TimelineChrFaultPreset = 'clean' | 'standard' | 'corrupted'

export type TimelineSaveSnapshot = {
  currentRealmId: TimelineRealmId
  unlockedRealms: TimelineRealmId[]
  visitedSlugs: string[]
  chrFaultPreset: TimelineChrFaultPreset
  audioEnabled: boolean
}

const CROCKFORD32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
const PASSCODE_VERSION = 1
const PASSCODE_XOR_MASK = [
  0x5a, 0xa3, 0x69, 0xc6, 0x3c, 0x96, 0x55, 0xaa, 0x71,
] as const

function normalizeVisitedSlugs(value: unknown) {
  if (!Array.isArray(value)) return []

  return [
    ...new Set(
      value.filter(
        (slug): slug is string =>
          typeof slug === 'string' && slug.trim().length > 0,
      ),
    ),
  ]
}

export function loadTimelineVisitedSlugs() {
  if (typeof window === 'undefined') return []

  try {
    const stored = window.localStorage.getItem(timelineVisitedRecordsStorageKey)
    return stored ? normalizeVisitedSlugs(JSON.parse(stored)) : []
  } catch (error) {
    console.warn('[timeline] Could not read visited-record progress.', error)
    return []
  }
}

export function persistTimelineVisitedSlugs(slugs: string[]) {
  if (typeof window === 'undefined') return false

  try {
    window.localStorage.setItem(
      timelineVisitedRecordsStorageKey,
      JSON.stringify(normalizeVisitedSlugs(slugs)),
    )
    return true
  } catch (error) {
    console.warn('[timeline] Could not save visited-record progress.', error)
    return false
  }
}

export function addTimelineVisitedSlug(slugs: string[], slug: string) {
  return normalizeVisitedSlugs([...slugs, slug])
}

export function loadTimelineUnlockedRealms(): TimelineRealmId[] {
  if (typeof window === 'undefined') return ['primordial-seam']
  try {
    const stored = window.localStorage.getItem(timelineUnlockedActsStorageKey)
    if (!stored) return ['primordial-seam']
    const parsed = JSON.parse(stored)
    if (!Array.isArray(parsed)) return ['primordial-seam']
    const valid = parsed.filter((id): id is TimelineRealmId =>
      (TIMELINE_REALM_ORDER as readonly string[]).includes(id),
    )
    return valid.includes('primordial-seam')
      ? [...new Set(valid)]
      : ['primordial-seam', ...new Set(valid)]
  } catch {
    return ['primordial-seam']
  }
}

export function persistTimelineUnlockedRealms(
  realms: Iterable<TimelineRealmId>,
) {
  if (typeof window === 'undefined') return false
  try {
    const list = [...new Set(['primordial-seam' as TimelineRealmId, ...realms])]
    window.localStorage.setItem(
      timelineUnlockedActsStorageKey,
      JSON.stringify(list),
    )
    return true
  } catch {
    return false
  }
}

function computeCrc8(bytes: Uint8Array, length: number): number {
  let crc = 0x5a
  for (let i = 0; i < length; i++) {
    crc ^= bytes[i]
    for (let bit = 0; bit < 8; bit++) {
      crc = crc & 0x80 ? ((crc << 1) ^ 0x07) & 0xff : (crc << 1) & 0xff
    }
  }
  return crc
}

function setBit(buf: Uint8Array, bitIndex: number, on: boolean) {
  if (!on) return
  buf[bitIndex >> 3] |= 1 << (bitIndex & 7)
}

function getBit(buf: Uint8Array, bitIndex: number): boolean {
  return ((buf[bitIndex >> 3] >> (bitIndex & 7)) & 1) === 1
}

/**
 * Encodes game state & settings into a deterministic 16-char Crockford Base32 retro passcode:
 * `CHR-XXXX-XXXX-XXXX-XXXX` (80 bits = 9 payload bytes + 1 CRC-8 checksum byte).
 */
export function encodeTimelinePasscode(
  snapshot: TimelineSaveSnapshot,
  orderedSlugs: readonly string[],
): string {
  const bytes = new Uint8Array(10)

  // Bits 0..2: version (1)
  const ver = PASSCODE_VERSION & 0x07
  for (let b = 0; b < 3; b++) setBit(bytes, b, Boolean((ver >> b) & 1))

  // Bits 3..5: currentRealmId index (0..4)
  const realmIdx = Math.max(
    0,
    TIMELINE_REALM_ORDER.indexOf(snapshot.currentRealmId),
  )
  for (let b = 0; b < 3; b++) setBit(bytes, 3 + b, Boolean((realmIdx >> b) & 1))

  // Bits 6..10: unlockedRealms 5-bit mask
  const unlockedSet = new Set<TimelineRealmId>([
    'primordial-seam',
    ...snapshot.unlockedRealms,
  ])
  for (let r = 0; r < TIMELINE_REALM_ORDER.length; r++) {
    setBit(bytes, 6 + r, unlockedSet.has(TIMELINE_REALM_ORDER[r]))
  }

  // Bits 11..66: up to 56 visited/decoded timeline records in chronological order
  const visitedSet = new Set(snapshot.visitedSlugs)
  const maxRecords = Math.min(56, orderedSlugs.length)
  for (let i = 0; i < maxRecords; i++) {
    setBit(bytes, 11 + i, visitedSet.has(orderedSlugs[i]))
  }

  // Bits 67..69: settings (67 = audioEnabled, 68..69 = chrFaultPreset 0/1/2)
  setBit(bytes, 67, snapshot.audioEnabled)
  const faultCode =
    snapshot.chrFaultPreset === 'clean'
      ? 0
      : snapshot.chrFaultPreset === 'corrupted'
        ? 2
        : 1
  setBit(bytes, 68, Boolean(faultCode & 1))
  setBit(bytes, 69, Boolean((faultCode >> 1) & 1))

  const crc = computeCrc8(bytes, 9)
  for (let i = 0; i < 9; i++) {
    bytes[i] ^= PASSCODE_XOR_MASK[i]
  }
  bytes[9] = crc

  // Convert 80 bits (10 bytes) -> 16 Base32 characters
  let chars = ''
  let acc = 0
  let accBits = 0
  for (let i = 0; i < 10; i++) {
    acc = (acc << 8) | bytes[i]
    accBits += 8
    while (accBits >= 5) {
      accBits -= 5
      chars += CROCKFORD32[(acc >> accBits) & 0x1f]
    }
  }

  return `CHR-${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8, 12)}-${chars.slice(12, 16)}`
}

export function decodeTimelinePasscode(
  rawInput: string,
  orderedSlugs: readonly string[],
):
  | {
      ok: true
      snapshot: TimelineSaveSnapshot
      tunedIndexes: number[]
    }
  | { ok: false; error: string } {
  const cleaned = rawInput
    .toUpperCase()
    .replace(/^CHR-?/, '')
    .replace(/[\s-]+/g, '')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1')

  if (cleaned.length !== 16) {
    return {
      ok: false,
      error: 'PASSCODE MUST CONTAIN 16 CHARACTERS (CHR-XXXX-XXXX-XXXX-XXXX).',
    }
  }

  const bytes = new Uint8Array(10)
  let acc = 0
  let accBits = 0
  let bytePos = 0
  for (let i = 0; i < 16; i++) {
    const val = CROCKFORD32.indexOf(cleaned[i])
    if (val < 0) {
      return {
        ok: false,
        error: `INVALID CHARACTER "${cleaned[i]}" IN PASSCODE.`,
      }
    }
    acc = (acc << 5) | val
    accBits += 5
    if (accBits >= 8) {
      accBits -= 8
      bytes[bytePos++] = (acc >> accBits) & 0xff
    }
  }

  const expectedCrc = bytes[9]
  for (let i = 0; i < 9; i++) {
    bytes[i] ^= PASSCODE_XOR_MASK[i]
  }
  if (computeCrc8(bytes, 9) !== expectedCrc) {
    return {
      ok: false,
      error: 'CHECKSUM FAULT — VERIFY ALL 16 PASSCODE CHARACTERS.',
    }
  }

  let ver = 0
  for (let b = 0; b < 3; b++) if (getBit(bytes, b)) ver |= 1 << b
  if (ver !== PASSCODE_VERSION) {
    return { ok: false, error: 'UNSUPPORTED PASSCODE CARTRIDGE REVISION.' }
  }

  let realmIdx = 0
  for (let b = 0; b < 3; b++) if (getBit(bytes, 3 + b)) realmIdx |= 1 << b
  const currentRealmId =
    TIMELINE_REALM_ORDER[
      Math.min(TIMELINE_REALM_ORDER.length - 1, realmIdx)
    ] ?? 'primordial-seam'

  const unlockedRealms: TimelineRealmId[] = ['primordial-seam']
  for (let r = 1; r < TIMELINE_REALM_ORDER.length; r++) {
    if (getBit(bytes, 6 + r)) unlockedRealms.push(TIMELINE_REALM_ORDER[r])
  }
  if (!unlockedRealms.includes(currentRealmId)) {
    unlockedRealms.push(currentRealmId)
  }

  const visitedSlugs: string[] = []
  const tunedIndexes: number[] = []
  const maxRecords = Math.min(56, orderedSlugs.length)
  for (let i = 0; i < maxRecords; i++) {
    if (getBit(bytes, 11 + i)) {
      visitedSlugs.push(orderedSlugs[i])
      tunedIndexes.push(i)
    }
  }

  const audioEnabled = getBit(bytes, 67)
  const faultBits = (getBit(bytes, 68) ? 1 : 0) | (getBit(bytes, 69) ? 2 : 0)
  const chrFaultPreset: TimelineChrFaultPreset =
    faultBits === 0 ? 'clean' : faultBits === 2 ? 'corrupted' : 'standard'

  return {
    ok: true,
    snapshot: {
      currentRealmId,
      unlockedRealms,
      visitedSlugs,
      chrFaultPreset,
      audioEnabled,
    },
    tunedIndexes,
  }
}
