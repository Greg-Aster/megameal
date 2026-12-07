import {
  TIMELINE_BRANCH_COLORS,
  type TimelineBranchId,
  type TimelineSpacetimeGraph,
} from './timelineSpacetimeGraph'
import type { ColorRgb, TunnelCrossSection } from './timelineSuperFx3d'
import { hexToRgb } from './timelineSuperFx3d'
import type { Vec3 } from './timelineTemporalEffects'

export type CourseObjectKind =
  | 'asteroid'
  | 'boost-ring'
  | 'shard'
  | 'hazard-drone'

export type TimelineCourseObject = {
  id: string
  kind: CourseObjectKind
  branchId: TimelineBranchId
  basePos: Vec3
  pos: Vec3
  /** Corridor orientation vectors for 3D rings/gates */
  right: Vec3
  up: Vec3
  fwd: Vec3
  radius: number
  innerRadius: number
  spinSpeed: number
  phase: number
  orbitRadius: number
  seed: number
  colorRgb: ColorRgb
  edgeStroke: string
  triggeredAt: number
  collected: boolean
}

export type TimelineTunnelCourse = {
  id: string
  branchId: TimelineBranchId
  sections: TunnelCrossSection[]
  boundingCenter: Vec3
  boundingRadius: number
  wallRgbA: ColorRgb
  wallRgbB: ColorRgb
  ribStroke: string
  lastHitAt: number
}

export type TimelineCourseLayout = {
  objects: TimelineCourseObject[]
  tunnels: TimelineTunnelCourse[]
}

function hashSeed(seed: number): number {
  let x = (seed ^ 0x9e3779b9) >>> 0
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296
}

function getBranchPalette(branchId: TimelineBranchId): {
  rockRgb: ColorRgb
  rockEdge: string
  wallA: ColorRgb
  wallB: ColorRgb
  ribStroke: string
} {
  if (branchId === 'quarnivor') {
    return {
      rockRgb: [94, 118, 72],
      rockEdge: '#a3e635',
      wallA: [26, 22, 42],
      wallB: [42, 24, 52],
      ribStroke: '#f472b6',
    }
  }
  if (branchId === 'corporate') {
    return {
      rockRgb: [120, 96, 68],
      rockEdge: '#facc15',
      wallA: [20, 26, 48],
      wallB: [34, 38, 62],
      ribStroke: '#facc15',
    }
  }
  if (branchId === 'singularity') {
    return {
      rockRgb: [108, 68, 128],
      rockEdge: '#e879f9',
      wallA: [28, 16, 46],
      wallB: [46, 20, 64],
      ribStroke: '#c084fc',
    }
  }
  if (branchId === 'pruned') {
    return {
      rockRgb: [132, 52, 74],
      rockEdge: '#fb7185',
      wallA: [40, 14, 28],
      wallB: [58, 18, 36],
      ribStroke: '#fb7185',
    }
  }
  return {
    rockRgb: [88, 108, 138],
    rockEdge: '#67e8f9',
    wallA: [16, 26, 48],
    wallB: [26, 40, 68],
    ribStroke: '#38bdf8',
  }
}

/**
 * Kishotenketsu 4-Act Level Construction per spacetime corridor:
 * - Act I  (Ki,    0.10–0.28): Clean sightline lead-in with oriented 3D Boost Rings.
 * - Act II (Sho,   0.28–0.54): Structured 3D asteroid slalom + guaranteed clear lane + side shards.
 * - Act III (Ten,  0.54–0.80): Real connected 3D octagonal curving tunnel (or orbital gate canyon) + patrol.
 * - Act IV (Ketsu, 0.80–1.00): Clean unobstructed approach framing the destination landmark.
 */
export function buildTimelineCourseLayout(
  graph: TimelineSpacetimeGraph,
): TimelineCourseLayout {
  const objects: TimelineCourseObject[] = []
  const tunnels: TimelineTunnelCourse[] = []
  let seed = 4201

  for (let edgeIdx = 0; edgeIdx < graph.edges.length; edgeIdx++) {
    const edge = graph.edges[edgeIdx]
    if (edge.kind === 'retrocausal' || edge.kind === 'loop') continue

    const a = graph.nodes[edge.fromIndex]
    const b = graph.nodes[edge.toIndex]
    if (!a || !b) continue

    const dx = b.worldPos[0] - a.worldPos[0]
    const dy = b.worldPos[1] - a.worldPos[1]
    const dz = b.worldPos[2] - a.worldPos[2]
    const length = Math.hypot(dx, dy, dz)
    if (length < 60) continue

    // Orthonormal corridor basis
    const fwd: Vec3 = [dx / length, dy / length, dz / length]
    let rx = -fwd[2]
    let rz = fwd[0]
    const rLen = Math.hypot(rx, rz)
    if (rLen < 0.001) {
      rx = 1
      rz = 0
    } else {
      rx /= rLen
      rz /= rLen
    }
    const right: Vec3 = [rx, 0, rz]
    const up: Vec3 = [-fwd[1] * rz, fwd[0] * rz - fwd[2] * rx, fwd[1] * rx]

    const palette = getBranchPalette(edge.branchId)
    const ringRgb = hexToRgb('#facc15')
    const shardRgb = hexToRgb('#2dd4bf')
    const droneRgb = hexToRgb('#fb7185')
    const branchColor = TIMELINE_BRANCH_COLORS[edge.branchId]

    // Smooth corridor S-curve centerline so flying feels dynamic and never flat-linear
    const swayDir = edgeIdx % 2 === 0 ? 1 : -1
    const swayAmpR = 11 * swayDir
    const swayAmpU = 6 * (edgeIdx % 3 === 0 ? 1 : -1)

    const pointAlong = (t: number, offRight: number, offUp: number): Vec3 => {
      const curveR =
        Math.sin(t * Math.PI * 2) * swayAmpR * Math.sin(t * Math.PI)
      const curveU = Math.sin(t * Math.PI) * swayAmpU
      const totalR = curveR + offRight
      const totalU = curveU + offUp
      return [
        a.worldPos[0] + dx * t + right[0] * totalR + up[0] * totalU,
        a.worldPos[1] + dy * t + right[1] * totalR + up[1] * totalU,
        a.worldPos[2] + dz * t + right[2] * totalR + up[2] * totalU,
      ]
    }

    // --- ACT I (Ki): Guiding 3D Boost Rings (well separated, clean sightline) ---
    const leadRings = [0.16, 0.34]
    for (let i = 0; i < leadRings.length; i++) {
      const pos = pointAlong(leadRings[i], (i === 0 ? -1 : 1) * 3.5, 0)
      objects.push({
        id: `ring-ki-${edgeIdx}-${i}`,
        kind: 'boost-ring',
        branchId: edge.branchId,
        basePos: [...pos],
        pos,
        right,
        up,
        fwd,
        radius: 9.8,
        innerRadius: 7.4,
        spinSpeed: 0.45,
        phase: i * 0.7,
        orbitRadius: 0,
        seed: seed++,
        colorRgb: ringRgb,
        edgeStroke: '#fef08a',
        triggeredAt: -10,
        collected: false,
      })
    }

    // --- ACT II (Sho): Structured 3D Asteroid Slalom + Risk/Reward Shards ---
    // Place 8 well-spaced 3D polyhedral boulders strictly outside the navigable 13-unit safe channel
    const asteroidCount = 8
    for (let i = 0; i < asteroidCount; i++) {
      const t = 0.24 + (i / (asteroidCount - 1)) * 0.3
      const angle = i * 2.39996 + hashSeed(seed++) * 0.45
      const clearance = 14 + hashSeed(seed++) * 18
      const pos = pointAlong(
        t,
        Math.cos(angle) * clearance,
        Math.sin(angle) * clearance * 0.72,
      )
      const radius = 3.8 + hashSeed(seed++) * 4.2
      objects.push({
        id: `rock-sho-${edgeIdx}-${i}`,
        kind: 'asteroid',
        branchId: edge.branchId,
        basePos: [...pos],
        pos,
        right,
        up,
        fwd,
        radius,
        innerRadius: 0,
        spinSpeed: (hashSeed(seed++) - 0.5) * 0.75,
        phase: hashSeed(seed++) * Math.PI * 2,
        orbitRadius: 0,
        seed: seed++,
        colorRgb: palette.rockRgb,
        edgeStroke: palette.rockEdge,
        triggeredAt: -10,
        collected: false,
      })
    }

    // 2 gleaming 3D octahedral Chrono-Shards tucked on alternating sides of the slalom
    for (let i = 0; i < 2; i++) {
      const t = i === 0 ? 0.38 : 0.5
      const side = i === 0 ? 1 : -1
      const pos = pointAlong(t, side * 11.5, i === 0 ? 4.5 : -4.5)
      objects.push({
        id: `shard-${edgeIdx}-${i}`,
        kind: 'shard',
        branchId: edge.branchId,
        basePos: [...pos],
        pos,
        right,
        up,
        fwd,
        radius: 3.4,
        innerRadius: 0,
        spinSpeed: 1.4,
        phase: hashSeed(seed++) * Math.PI * 2,
        orbitRadius: 0,
        seed: seed++,
        colorRgb: shardRgb,
        edgeStroke: '#fef08a',
        triggeredAt: -10,
        collected: false,
      })
    }

    // --- ACT III (Ten): True Connected 3D Curving Octagonal Tunnel Set-Piece ---
    const hasTunnel =
      edge.kind === 'branch' || edge.kind === 'pruned' || edgeIdx % 2 === 0
    if (hasTunnel) {
      const segCount = 9
      const tStart = 0.55
      const tEnd = 0.79
      const sections: TunnelCrossSection[] = []
      let cx = 0
      let cy = 0
      let cz = 0
      for (let s = 0; s < segCount; s++) {
        const frac = s / (segCount - 1)
        const t = tStart + frac * (tEnd - tStart)
        const center = pointAlong(t, 0, 0)
        cx += center[0]
        cy += center[1]
        cz += center[2]
        sections.push({
          center,
          right,
          up,
          radius: 15.5,
        })
      }
      const boundingCenter: Vec3 = [cx / segCount, cy / segCount, cz / segCount]
      const tunnelHalfLen = (tEnd - tStart) * length * 0.55 + 22
      tunnels.push({
        id: `tunnel-${edgeIdx}`,
        branchId: edge.branchId,
        sections,
        boundingCenter,
        boundingRadius: tunnelHalfLen,
        wallRgbA: palette.wallA,
        wallRgbB: palette.wallB,
        ribStroke: palette.ribStroke,
        lastHitAt: -10,
      })

      // Place one crisp Golden Boost Ring dead-center inside the tunnel midpoint
      const midPos = pointAlong((tStart + tEnd) * 0.5, 0, 0)
      objects.push({
        id: `ring-ten-${edgeIdx}`,
        kind: 'boost-ring',
        branchId: edge.branchId,
        basePos: [...midPos],
        pos: midPos,
        right,
        up,
        fwd,
        radius: 9.2,
        innerRadius: 7.2,
        spinSpeed: 0.65,
        phase: 0,
        orbitRadius: 0,
        seed: seed++,
        colorRgb: hexToRgb(branchColor),
        edgeStroke: '#fef08a',
        triggeredAt: -10,
        collected: false,
      })
    } else {
      // Open-space rhythm leg: twin high-speed Boost Ring gates
      const gatePos = pointAlong(0.66, 0, 2)
      objects.push({
        id: `ring-open-${edgeIdx}`,
        kind: 'boost-ring',
        branchId: edge.branchId,
        basePos: [...gatePos],
        pos: gatePos,
        right,
        up,
        fwd,
        radius: 10.2,
        innerRadius: 7.8,
        spinSpeed: 0.5,
        phase: 0.4,
        orbitRadius: 0,
        seed: seed++,
        colorRgb: ringRgb,
        edgeStroke: '#67e8f9',
        triggeredAt: -10,
        collected: false,
      })
    }

    // Patrolling 3D Spork-Drone at Act III exit in dangerous branches
    if (
      edge.branchId === 'quarnivor' ||
      edge.branchId === 'singularity' ||
      edge.branchId === 'pruned'
    ) {
      const patrolPos = pointAlong(0.81, 0, 2)
      objects.push({
        id: `drone-${edgeIdx}`,
        kind: 'hazard-drone',
        branchId: edge.branchId,
        basePos: [...patrolPos],
        pos: [...patrolPos],
        right,
        up,
        fwd,
        radius: 4.2,
        innerRadius: 0,
        spinSpeed: 1.5,
        phase: hashSeed(seed++) * Math.PI * 2,
        orbitRadius: 9.5,
        seed: seed++,
        colorRgb: droneRgb,
        edgeStroke: '#fef08a',
        triggeredAt: -10,
        collected: false,
      })
    }
    // --- ACT IV (Ketsu, 0.82–1.00): Intentionally clean space framing destination landmark ---
  }

  return { objects, tunnels }
}
