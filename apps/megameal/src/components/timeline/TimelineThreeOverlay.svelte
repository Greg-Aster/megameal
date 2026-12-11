<script lang="ts">
import { onDestroy, onMount } from 'svelte'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import type {
  PlanetDescentMission,
  TimelineGameplayPerspective,
} from './timelineMultiverseModes'

export let perspective: TimelineGameplayPerspective = 'space-corridor'
export let mission: PlanetDescentMission | null = null
export let active = false
export let reducedMotion = false

let canvas: HTMLCanvasElement | null = null
let renderer: THREE.WebGLRenderer | null = null
let scene: THREE.Scene | null = null
let camera: THREE.PerspectiveCamera | null = null
let resizeObserver: ResizeObserver | null = null
let frameId = 0

let planetGroup: THREE.Group | null = null
let planetMesh: THREE.Mesh | null = null
let atmosphereMesh: THREE.Mesh | null = null
let ringMesh: THREE.Mesh | null = null
let horrorModel: THREE.Object3D | null = null
let fieldRocks: THREE.Mesh[] = []
let loadedNodeKey = ''

const gltfLoader = new GLTFLoader()

function buildProceduralPlanetTexture(
  horizonHex: string,
  groundHex: string,
  accentHex: string,
): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 128
  const ctx = c.getContext('2d')
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 128)
    grad.addColorStop(0, groundHex)
    grad.addColorStop(0.5, horizonHex)
    grad.addColorStop(1, groundHex)
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 256, 128)

    // 16-bit style swirling fast-food gas-giant & magma storm bands
    for (let y = 0; y < 128; y += 6) {
      ctx.fillStyle = y % 12 === 0 ? accentHex : horizonHex
      ctx.globalAlpha = 0.26 + ((y * 7) % 10) * 0.03
      for (let x = 0; x < 256; x += 8) {
        const dy = Math.round(Math.sin(x * 0.08 + y * 0.15) * 4)
        ctx.fillRect(x, y + dy, 8, 3)
      }
    }
  }
  const tex = new THREE.CanvasTexture(c)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.ClampToEdgeWrapping
  tex.magFilter = THREE.NearestFilter
  tex.minFilter = THREE.NearestFilter
  return tex
}

function clearMissionMeshes() {
  if (!scene) return
  if (planetGroup) {
    planetGroup.traverse(obj => {
      const m = obj as THREE.Mesh
      m.geometry?.dispose?.()
      const mats = Array.isArray(m.material) ? m.material : [m.material]
      for (const mat of mats) {
        if (mat && 'map' in mat && (mat as THREE.MeshStandardMaterial).map) {
          ;(mat as THREE.MeshStandardMaterial).map?.dispose()
        }
        mat?.dispose?.()
      }
    })
    scene.remove(planetGroup)
    planetGroup = null
  }
  planetMesh = null
  atmosphereMesh = null
  ringMesh = null
  horrorModel = null
  fieldRocks = []
}

function rebuildForMission(m: PlanetDescentMission) {
  if (!scene) return
  clearMissionMeshes()
  planetGroup = new THREE.Group()
  scene.add(planetGroup)

  const tex = buildProceduralPlanetTexture(
    m.skyHorizonColor,
    m.groundColor,
    m.accentColor,
  )
  const sphereGeo = new THREE.SphereGeometry(14, 28, 20)
  const sphereMat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.72,
    metalness: 0.14,
    emissive: new THREE.Color(m.skyHorizonColor),
    emissiveIntensity: 0.28,
  })
  planetMesh = new THREE.Mesh(sphereGeo, sphereMat)
  planetGroup.add(planetMesh)

  const atmoGeo = new THREE.SphereGeometry(14.7, 24, 16)
  const atmoMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(m.accentColor),
    wireframe: true,
    transparent: true,
    opacity: 0.16,
  })
  atmosphereMesh = new THREE.Mesh(atmoGeo, atmoMat)
  planetGroup.add(atmosphereMesh)

  const ringGeo = new THREE.RingGeometry(17.2, 24.5, 40)
  const ringMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(m.accentColor),
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.28,
  })
  ringMesh = new THREE.Mesh(ringGeo, ringMat)
  ringMesh.rotation.x = Math.PI * 0.42
  ringMesh.rotation.y = 0.24
  planetGroup.add(ringMesh)

  // Low-poly 3D tumbling planetoids / boulders in true 3D depth!
  const rockGeo = new THREE.DodecahedronGeometry(1.35, 0)
  const rockMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(m.skyHorizonColor),
    emissive: new THREE.Color(m.groundColor),
    roughness: 0.85,
    flatShading: true,
  })
  for (let i = 0; i < 14; i++) {
    const rock = new THREE.Mesh(rockGeo, rockMat)
    const s = i % 4 === 0 ? 2.8 : 0.7 + (i % 3) * 0.55
    rock.scale.setScalar(s)
    rock.position.set(
      Math.sin(i * 2.1) * 18,
      Math.cos(i * 1.7) * 9,
      -12 - i * 4.5,
    )
    planetGroup.add(rock)
    fieldRocks.push(rock)
  }

  // Load real 3D GLB cosmic artifact / mascot horror from the repo's 3D asset library!
  const glbUrl =
    m.nodeId.includes('sad-snax') || m.mode === 'metroid-shaft'
      ? '/store/sad-snax/sad-snax-packet.glb'
      : m.nodeId.includes('snugg')
        ? '/store/snuggaloids/chirp.glb'
        : '/assets/3D/Hy3D_textured_00005_optimized.glb'

  const expectedKey = `${m.nodeId}:${m.mode}`
  gltfLoader.load(
    glbUrl,
    gltf => {
      if (!planetGroup || loadedNodeKey !== expectedKey) return
      const obj = gltf.scene
      const box = new THREE.Box3().setFromObject(obj)
      const size = box.getSize(new THREE.Vector3())
      const maxDim = Math.max(size.x, size.y, size.z, 0.001)
      obj.scale.setScalar(5.5 / maxDim)
      obj.position.set(8.5, 3.2, -16)
      planetGroup.add(obj)
      horrorModel = obj
    },
    undefined,
    () => {
      // Procedural 3D sphere + planetoids remain active even if optional GLB is skipped
    },
  )
}

function renderTick(now: number) {
  frameId = 0
  if (!renderer || !scene || !camera || !active || !mission) return

  const key = `${mission.nodeId}:${mission.mode}`
  if (key !== loadedNodeKey) {
    loadedNodeKey = key
    rebuildForMission(mission)
  }

  const t = now * 0.001
  if (planetMesh && planetGroup) {
    if (mission.mode === 'planet-horizon') {
      // Giant curved 3D globe rolling directly beneath the atmospheric horizon!
      planetGroup.position.set(0, -16.2 - mission.py * 0.008, -19)
      planetMesh.rotation.y = t * 0.12 + mission.px * 0.0009
      planetMesh.rotation.z = 0.08
    } else if (mission.mode === 'metroid-shaft') {
      // Rotating subterranean planetary core glowing far below in the cavern abyss!
      planetGroup.position.set(
        -mission.px * 0.008,
        -11 + mission.progress * 9,
        -26,
      )
      planetMesh.rotation.x = t * 0.22
      planetMesh.rotation.y = t * 0.16
    } else if (mission.mode === 'unsquadron-sky') {
      // Distant 3D moon / ringed gas giant sinking gently beneath the stratosphere climb!
      const camY = mission.camY ?? 0
      planetGroup.position.set(11, 5 - camY * 0.004, -32)
      planetMesh.rotation.y = t * 0.14
      if (ringMesh) ringMesh.rotation.z = t * 0.2
    } else {
      // 1st-Person Cockpit Racer: 3D planet/singularity swelling dead-ahead as you close in!
      const zDist = -38 + mission.progress * 22
      planetGroup.position.set(
        -mission.px * 0.018,
        -mission.py * 0.018,
        zDist,
      )
      planetMesh.rotation.y = t * 0.35
      if (ringMesh) ringMesh.rotation.z = t * 0.45
    }
    if (atmosphereMesh) atmosphereMesh.rotation.y = -t * 0.09
  }

  for (let i = 0; i < fieldRocks.length; i++) {
    const r = fieldRocks[i]
    if (!reducedMotion) {
      r.rotation.x = t * (0.3 + (i % 3) * 0.15)
      r.rotation.y = t * (0.25 + (i % 4) * 0.12)
    }
    if (mission.mode === 'cockpit-racer') {
      const zCycle = ((((i * 5.2 + t * 14) % 56) + 56) % 56) - 52
      r.position.z = zCycle
    }
  }

  if (horrorModel) {
    horrorModel.rotation.y = t * 0.45
    horrorModel.rotation.z = Math.sin(t * 0.9) * 0.15
    horrorModel.position.y = 2.8 + Math.sin(t * 1.1) * 1.2
  }

  renderer.render(scene, camera)
  if (active && !reducedMotion) {
    frameId = window.requestAnimationFrame(renderTick)
  }
}

$: if (active && mission && perspective !== 'space-corridor' && renderer && !frameId) {
  frameId = window.requestAnimationFrame(renderTick)
}

onMount(() => {
  if (!canvas) return
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: false,
      powerPreference: 'low-power',
    })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
    scene = new THREE.Scene()
    camera = new THREE.PerspectiveCamera(52, 16 / 9, 0.5, 180)
    camera.position.set(0, 0, 8)

    const keyLight = new THREE.DirectionalLight(0xfef08a, 1.9)
    keyLight.position.set(14, 18, 16)
    scene.add(keyLight)

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.25)
    rimLight.position.set(-16, -10, 8)
    scene.add(rimLight)

    scene.add(new THREE.AmbientLight(0x1e293b, 1.1))

    const syncSize = () => {
      if (!canvas || !renderer || !camera) return
      const rect = canvas.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return
      // Authentic crisp low-fi 32-bit era internal 3D buffer (fast & cohesive with pixel art!)
      const w = Math.max(1, Math.round(Math.min(640, rect.width * 0.55)))
      const h = Math.max(1, Math.round((w * rect.height) / rect.width))
      renderer.setSize(w, h, false)
      camera.aspect = rect.width / rect.height
      camera.updateProjectionMatrix()
      if (active && mission && !frameId) {
        frameId = window.requestAnimationFrame(renderTick)
      }
    }

    syncSize()
    resizeObserver = new ResizeObserver(syncSize)
    resizeObserver.observe(canvas)
  } catch {
    renderer = null
  }
})

onDestroy(() => {
  if (frameId && typeof window !== 'undefined') window.cancelAnimationFrame(frameId)
  frameId = 0
  resizeObserver?.disconnect()
  clearMissionMeshes()
  renderer?.dispose()
  renderer = null
})
</script>

<canvas
  bind:this={canvas}
  class="timeline-three-planet-layer"
  class:is-visible={active && perspective !== 'space-corridor'}
  data-timeline-three-layer={perspective}
  aria-hidden="true"
></canvas>

<style>
  .timeline-three-planet-layer {
    position: absolute;
    inset: 0;
    z-index: 2;
    width: 100%;
    height: 100%;
    pointer-events: none;
    opacity: 0;
    mix-blend-mode: screen;
    image-rendering: pixelated;
    transition: opacity 320ms ease;
  }

  .timeline-three-planet-layer.is-visible {
    opacity: 0.72;
  }
</style>
