import type { Vec3 } from './timelineTemporalEffects'

export type ColorRgb = [number, number, number]

export type RenderFace3D = {
  verts: Vec3[]
  color: ColorRgb
  strokeColor?: string
  alpha?: number
  doubleSided?: boolean
  unlit?: boolean
  depthBias?: number
}

export type CameraBasis6DOF = {
  pos: Vec3
  right: Vec3
  up: Vec3
  fwd: Vec3
  focal: number
  halfW: number
  halfH: number
  shakeX: number
  shakeY: number
  farClip: number
}

type CamSpaceVert = [number, number, number] // [x, y, depthForward]

const NEAR_Z = 1.4
const LIGHT_DIR: Vec3 = [0.48, 0.72, 0.5]
const FOG_RGB: ColorRgb = [6, 10, 22]

function clamp01(v: number) {
  return v < 0 ? 0 : v > 1 ? 1 : v
}

export function hexToRgb(hex: string): ColorRgb {
  const clean = hex.replace('#', '')
  if (clean.length === 3) {
    return [
      Number.parseInt(clean[0] + clean[0], 16),
      Number.parseInt(clean[1] + clean[1], 16),
      Number.parseInt(clean[2] + clean[2], 16),
    ]
  }
  const n = Number.parseInt(clean.slice(0, 6), 16)
  return [(n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff]
}

export function buildCameraBasis6DOF(options: {
  pos: Vec3
  yaw: number
  pitch: number
  roll: number
  fovDeg: number
  stageWidth: number
  stageHeight: number
  cameraShake: number
  farClip?: number
}): CameraBasis6DOF {
  const cy = Math.cos(options.yaw)
  const sy = Math.sin(options.yaw)
  const cp = Math.cos(options.pitch)
  const sp = Math.sin(options.pitch)
  const cr = Math.cos(options.roll)
  const sr = Math.sin(options.roll)

  // Forward along (yaw, pitch) where yaw=0 faces -Z
  const fwd: Vec3 = [sy * cp, sp, -cy * cp]
  // Unrolled right & up
  const r0: Vec3 = [cy, 0, sy]
  const u0: Vec3 = [-sy * sp, cp, cy * sp]

  // Apply ship banking roll around forward axis
  const right: Vec3 = [
    r0[0] * cr + u0[0] * sr,
    r0[1] * cr + u0[1] * sr,
    r0[2] * cr + u0[2] * sr,
  ]
  const up: Vec3 = [
    u0[0] * cr - r0[0] * sr,
    u0[1] * cr - r0[1] * sr,
    u0[2] * cr - r0[2] * sr,
  ]

  const halfW = options.stageWidth * 0.5
  const halfH = options.stageHeight * 0.5
  const focal = halfH / Math.tan((options.fovDeg * Math.PI) / 360)
  const now = typeof performance !== 'undefined' ? performance.now() : 0
  const shakeX =
    options.cameraShake > 0.02
      ? Math.sin(now * 0.09) * options.cameraShake * 7
      : 0
  const shakeY =
    options.cameraShake > 0.02
      ? Math.cos(now * 0.11) * options.cameraShake * 7
      : 0

  return {
    pos: options.pos,
    right,
    up,
    fwd,
    focal,
    halfW,
    halfH,
    shakeX,
    shakeY,
    farClip: options.farClip ?? 640,
  }
}

export function worldToCamSpace(p: Vec3, cam: CameraBasis6DOF): CamSpaceVert {
  const dx = p[0] - cam.pos[0]
  const dy = p[1] - cam.pos[1]
  const dz = p[2] - cam.pos[2]
  return [
    dx * cam.right[0] + dy * cam.right[1] + dz * cam.right[2],
    dx * cam.up[0] + dy * cam.up[1] + dz * cam.up[2],
    dx * cam.fwd[0] + dy * cam.fwd[1] + dz * cam.fwd[2],
  ]
}

// Sutherland-Hodgman polygon clipping against z = NEAR_Z so tunnels never invert behind camera
function clipPolygonNearPlane(verts: CamSpaceVert[]): CamSpaceVert[] {
  if (verts.length < 3) return []
  const out: CamSpaceVert[] = []
  let prev = verts[verts.length - 1]
  let prevInside = prev[2] >= NEAR_Z

  for (let i = 0; i < verts.length; i++) {
    const curr = verts[i]
    const currInside = curr[2] >= NEAR_Z
    if (currInside !== prevInside) {
      const denom = curr[2] - prev[2]
      const t = Math.abs(denom) > 1e-6 ? (NEAR_Z - prev[2]) / denom : 0
      out.push([
        prev[0] + (curr[0] - prev[0]) * t,
        prev[1] + (curr[1] - prev[1]) * t,
        NEAR_Z,
      ])
    }
    if (currInside) out.push(curr)
    prev = curr
    prevInside = currInside
  }
  return out
}

export type PreparedDrawFace = {
  depth: number
  screenPts: Array<[number, number]>
  fillStyle: string
  strokeStyle: string | null
  alpha: number
}

export function prepareFace3D(
  face: RenderFace3D,
  cam: CameraBasis6DOF,
  corruptionIntensity: number,
  faultTick: number | null,
  faceIndex: number,
): PreparedDrawFace | null {
  const v = face.verts
  if (v.length < 3) return null

  // Compute world normal for flat Lambert shading & back-face culling
  const e1x = v[1][0] - v[0][0]
  const e1y = v[1][1] - v[0][1]
  const e1z = v[1][2] - v[0][2]
  const e2x = v[2][0] - v[0][0]
  const e2y = v[2][1] - v[0][1]
  const e2z = v[2][2] - v[0][2]
  let nx = e1y * e2z - e1z * e2y
  let ny = e1z * e2x - e1x * e2z
  let nz = e1x * e2y - e1y * e2x
  const nLen = Math.hypot(nx, ny, nz)
  if (nLen < 1e-5) return null
  nx /= nLen
  ny /= nLen
  nz /= nLen

  if (!face.doubleSided) {
    const viewX = cam.pos[0] - v[0][0]
    const viewY = cam.pos[1] - v[0][1]
    const viewZ = cam.pos[2] - v[0][2]
    if (nx * viewX + ny * viewY + nz * viewZ <= 0) return null
  }

  const camVerts: CamSpaceVert[] = new Array(v.length)
  let anyInFront = false
  let minZ = Number.POSITIVE_INFINITY
  for (let i = 0; i < v.length; i++) {
    const cv = worldToCamSpace(v[i], cam)
    camVerts[i] = cv
    if (cv[2] >= NEAR_Z) anyInFront = true
    if (cv[2] < minZ) minZ = cv[2]
  }
  if (!anyInFront || minZ > cam.farClip) return null

  const clipped = clipPolygonNearPlane(camVerts)
  if (clipped.length < 3) return null

  let avgDepth = 0
  let minSx = Number.POSITIVE_INFINITY
  let maxSx = Number.NEGATIVE_INFINITY
  let minSy = Number.POSITIVE_INFINITY
  let maxSy = Number.NEGATIVE_INFINITY

  const screenPts: Array<[number, number]> = new Array(clipped.length)
  // Authentic SNES CHR bit-glitch offset on occasional polygon strips under high corruption
  const glitchFace =
    faultTick !== null &&
    corruptionIntensity > 0.55 &&
    ((faceIndex + faultTick * 7) & 31) === 0
  const glitchShiftX = glitchFace ? (faultTick & 1 ? 1 : -1) * 8 : 0

  for (let i = 0; i < clipped.length; i++) {
    const [cx, cy, cz] = clipped[i]
    avgDepth += cz
    const invZ = cam.focal / cz
    const sx = cam.halfW + cx * invZ + cam.shakeX + glitchShiftX
    const sy = cam.halfH - cy * invZ + cam.shakeY
    screenPts[i] = [sx, sy]
    if (sx < minSx) minSx = sx
    if (sx > maxSx) maxSx = sx
    if (sy < minSy) minSy = sy
    if (sy > maxSy) maxSy = sy
  }
  avgDepth /= clipped.length
  if (avgDepth > cam.farClip) return null

  // Frustum cull completely off-screen faces
  if (
    maxSx < -40 ||
    minSx > cam.halfW * 2 + 40 ||
    maxSy < -40 ||
    minSy > cam.halfH * 2 + 40
  ) {
    return null
  }

  // Flat Lambert shading quantized to SNES 16-bit palette steps + distance fog
  const rawDot = nx * LIGHT_DIR[0] + ny * LIGHT_DIR[1] + nz * LIGHT_DIR[2]
  const shade = face.unlit
    ? 1
    : 0.34 + Math.round(clamp01(Math.abs(rawDot)) * 4) * 0.165
  const fog = clamp01((avgDepth - 110) / (cam.farClip - 110))
  const [br, bg, bb] = face.color
  let r = Math.round(br * shade * (1 - fog) + FOG_RGB[0] * fog)
  let g = Math.round(bg * shade * (1 - fog) + FOG_RGB[1] * fog)
  let b = Math.round(bb * shade * (1 - fog) + FOG_RGB[2] * fog)

  if (glitchFace) {
    r = (r ^ 0x44) & 0xff
    g = (g ^ 0x22) & 0xff
    b = (b ^ 0x88) & 0xff
  }

  return {
    depth: avgDepth + (face.depthBias ?? 0),
    screenPts,
    fillStyle: `rgb(${r},${g},${b})`,
    strokeStyle: face.strokeColor ?? null,
    alpha: (face.alpha ?? 1) * (1 - fog * 0.68),
  }
}

export function drawPreparedFace3D(
  ctx: CanvasRenderingContext2D,
  face: PreparedDrawFace,
) {
  const pts = face.screenPts
  ctx.globalAlpha = face.alpha
  ctx.fillStyle = face.fillStyle
  ctx.beginPath()
  ctx.moveTo(Math.round(pts[0][0]), Math.round(pts[0][1]))
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(Math.round(pts[i][0]), Math.round(pts[i][1]))
  }
  ctx.closePath()
  ctx.fill()
  if (face.strokeStyle) {
    ctx.strokeStyle = face.strokeStyle
    ctx.lineWidth = 1
    ctx.stroke()
  }
}

// --- Super FX 3D Procedural Low-Poly Mesh Builders ---

const PHI = (1 + Math.sqrt(5)) / 2
const ICO_BASE_VERTS: Vec3[] = [
  [-1, PHI, 0],
  [1, PHI, 0],
  [-1, -PHI, 0],
  [1, -PHI, 0],
  [0, -1, PHI],
  [0, 1, PHI],
  [0, -1, -PHI],
  [0, 1, -PHI],
  [PHI, 0, -1],
  [PHI, 0, 1],
  [-PHI, 0, -1],
  [-PHI, 0, 1],
].map(([x, y, z]) => {
  const len = Math.hypot(x, y, z)
  return [x / len, y / len, z / len] as Vec3
})

const ICO_FACES: readonly [number, number, number][] = [
  [0, 11, 5],
  [0, 5, 1],
  [0, 1, 7],
  [0, 7, 10],
  [0, 10, 11],
  [1, 5, 9],
  [5, 11, 4],
  [11, 10, 2],
  [10, 7, 6],
  [7, 1, 8],
  [3, 9, 4],
  [3, 4, 2],
  [3, 2, 6],
  [3, 6, 8],
  [3, 8, 9],
  [4, 9, 5],
  [2, 4, 11],
  [6, 2, 10],
  [8, 6, 7],
  [9, 8, 1],
]

function rotatePointXYZ(p: Vec3, rx: number, ry: number): Vec3 {
  const cx = Math.cos(rx)
  const sx = Math.sin(rx)
  const cy = Math.cos(ry)
  const sy = Math.sin(ry)
  const y1 = p[1] * cx - p[2] * sx
  const z1 = p[1] * sx + p[2] * cx
  return [p[0] * cy + z1 * sy, y1, -p[0] * sy + z1 * cy]
}

export function emitAsteroidMesh(
  out: RenderFace3D[],
  center: Vec3,
  radius: number,
  rotX: number,
  rotY: number,
  seed: number,
  baseRgb: ColorRgb,
  edgeStroke: string,
) {
  const transformed: Vec3[] = new Array(ICO_BASE_VERTS.length)
  for (let i = 0; i < ICO_BASE_VERTS.length; i++) {
    const crag = 0.78 + (Math.sin(seed * 17.3 + i * 3.7) + 1) * 0.5 * 0.44
    const r = radius * crag
    const v = rotatePointXYZ(
      [
        ICO_BASE_VERTS[i][0] * r,
        ICO_BASE_VERTS[i][1] * r,
        ICO_BASE_VERTS[i][2] * r,
      ],
      rotX,
      rotY,
    )
    transformed[i] = [center[0] + v[0], center[1] + v[1], center[2] + v[2]]
  }
  for (let i = 0; i < ICO_FACES.length; i++) {
    const [a, b, c] = ICO_FACES[i]
    out.push({
      verts: [transformed[a], transformed[b], transformed[c]],
      color: baseRgb,
      strokeColor: edgeStroke,
    })
  }
}

export function emitShardCrystalMesh(
  out: RenderFace3D[],
  center: Vec3,
  radius: number,
  rotY: number,
  baseRgb: ColorRgb,
  edgeStroke: string,
) {
  const h = radius * 1.45
  const w = radius * 0.72
  const raw: Vec3[] = [
    [0, h, 0],
    [0, -h, 0],
    [w, 0, 0],
    [0, 0, w],
    [-w, 0, 0],
    [0, 0, -w],
  ]
  const pts = raw.map(p => {
    const r = rotatePointXYZ(p, 0.28, rotY)
    return [center[0] + r[0], center[1] + r[1], center[2] + r[2]] as Vec3
  })
  const tris: readonly [number, number, number][] = [
    [0, 2, 3],
    [0, 3, 4],
    [0, 4, 5],
    [0, 5, 2],
    [1, 3, 2],
    [1, 4, 3],
    [1, 5, 4],
    [1, 2, 5],
  ]
  for (const [a, b, c] of tris) {
    out.push({
      verts: [pts[a], pts[b], pts[c]],
      color: baseRgb,
      strokeColor: edgeStroke,
    })
  }
}

export function emitBoostRingMesh(
  out: RenderFace3D[],
  center: Vec3,
  right: Vec3,
  up: Vec3,
  fwd: Vec3,
  innerRadius: number,
  outerRadius: number,
  thickness: number,
  spinAngle: number,
  baseRgb: ColorRgb,
  edgeStroke: string,
) {
  const sides = 8
  const frontInner: Vec3[] = []
  const frontOuter: Vec3[] = []
  const backOuter: Vec3[] = []

  for (let i = 0; i < sides; i++) {
    const a = spinAngle + (i / sides) * Math.PI * 2
    const ca = Math.cos(a)
    const sa = Math.sin(a)
    const dx = right[0] * ca + up[0] * sa
    const dy = right[1] * ca + up[1] * sa
    const dz = right[2] * ca + up[2] * sa
    frontInner.push([
      center[0] + dx * innerRadius - fwd[0] * thickness,
      center[1] + dy * innerRadius - fwd[1] * thickness,
      center[2] + dz * innerRadius - fwd[2] * thickness,
    ])
    frontOuter.push([
      center[0] + dx * outerRadius - fwd[0] * thickness,
      center[1] + dy * outerRadius - fwd[1] * thickness,
      center[2] + dz * outerRadius - fwd[2] * thickness,
    ])
    backOuter.push([
      center[0] + dx * outerRadius + fwd[0] * thickness,
      center[1] + dy * outerRadius + fwd[1] * thickness,
      center[2] + dz * outerRadius + fwd[2] * thickness,
    ])
  }

  for (let i = 0; i < sides; i++) {
    const next = (i + 1) % sides
    // Front chamfered ring face (leaves center completely open!)
    out.push({
      verts: [frontInner[i], frontOuter[i], frontOuter[next], frontInner[next]],
      color: i % 2 === 0 ? baseRgb : [255, 252, 220],
      strokeColor: edgeStroke,
      doubleSided: true,
      unlit: true,
    })
    // Outer band thickness
    out.push({
      verts: [frontOuter[i], backOuter[i], backOuter[next], frontOuter[next]],
      color: baseRgb,
      strokeColor: edgeStroke,
      doubleSided: true,
    })
  }
}

export function emitSporkDroneMesh(
  out: RenderFace3D[],
  center: Vec3,
  radius: number,
  rotY: number,
  coreRgb: ColorRgb,
  wingRgb: ColorRgb,
) {
  const s = radius
  const raw: Vec3[] = [
    [0, 0, -s * 1.4], // nose
    [0, s * 0.45, s * 0.5], // dorsal spine
    [0, -s * 0.35, s * 0.5], // ventral keel
    [-s * 1.45, -s * 0.1, s * 0.7], // left wingtip
    [s * 1.45, -s * 0.1, s * 0.7], // right wingtip
  ]
  const pts = raw.map(p => {
    const r = rotatePointXYZ(p, 0.12, rotY)
    return [center[0] + r[0], center[1] + r[1], center[2] + r[2]] as Vec3
  })
  out.push(
    {
      verts: [pts[0], pts[1], pts[3]],
      color: wingRgb,
      strokeColor: '#fef08a',
      doubleSided: true,
    },
    {
      verts: [pts[0], pts[4], pts[1]],
      color: wingRgb,
      strokeColor: '#fef08a',
      doubleSided: true,
    },
    {
      verts: [pts[0], pts[3], pts[2]],
      color: coreRgb,
      strokeColor: '#fb7185',
      doubleSided: true,
    },
    {
      verts: [pts[0], pts[2], pts[4]],
      color: coreRgb,
      strokeColor: '#fb7185',
      doubleSided: true,
    },
    {
      verts: [pts[1], pts[4], pts[2]],
      color: coreRgb,
      strokeColor: '#fef08a',
      doubleSided: true,
    },
    {
      verts: [pts[1], pts[2], pts[3]],
      color: coreRgb,
      strokeColor: '#fef08a',
      doubleSided: true,
    },
  )
}

export type TunnelCrossSection = {
  center: Vec3
  right: Vec3
  up: Vec3
  radius: number
}

// Real connected 3D polygonal tunnel tube (inspired by Star Fox & MIT javascript-racer segments)
export function emitTunnelTubeMesh(
  out: RenderFace3D[],
  sections: TunnelCrossSection[],
  wallRgbA: ColorRgb,
  wallRgbB: ColorRgb,
  ribStroke: string,
) {
  const sides = 8
  const rings: Vec3[][] = sections.map(sec => {
    const ring: Vec3[] = []
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2 + Math.PI / sides
      const ca = Math.cos(a)
      const sa = Math.sin(a)
      ring.push([
        sec.center[0] + (sec.right[0] * ca + sec.up[0] * sa) * sec.radius,
        sec.center[1] + (sec.right[1] * ca + sec.up[1] * sa) * sec.radius,
        sec.center[2] + (sec.right[2] * ca + sec.up[2] * sa) * sec.radius,
      ])
    }
    return ring
  })

  for (let s = 0; s < rings.length - 1; s++) {
    const r0 = rings[s]
    const r1 = rings[s + 1]
    const bandColor = s % 2 === 0 ? wallRgbA : wallRgbB
    for (let i = 0; i < sides; i++) {
      // Leave top 2 skylight slits slightly darker/open feel every other band for depth cues
      const next = (i + 1) % sides
      const isFloorOrCeiling = i === 1 || i === 5
      out.push({
        verts: [r0[i], r0[next], r1[next], r1[i]],
        color: isFloorOrCeiling ? wallRgbB : bandColor,
        strokeColor: ribStroke,
        alpha: 0.92,
        doubleSided: true,
      })
    }
  }
}
