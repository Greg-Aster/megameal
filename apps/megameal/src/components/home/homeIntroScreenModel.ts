import {
  Box3,
  CubeTexture,
  DataTexture,
  DoubleSide,
  FrontSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  NormalBlending,
  RGBAFormat,
  ShaderMaterial,
  Shape,
  ShapeGeometry,
  UnsignedByteType,
  Vector3,
} from 'three'
import type * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { url } from '../../utils/url-utils'

const screenModelSrc = url('/assets/3D/screen.glb')
const screenDepthSurfaceOffsetZ = -0.04
const screenDepthCornerRadius = 0.35
const screenDepthRenderOrder = 7
const screenGlassRenderOrder = 85
const screenGltfLoader = new GLTFLoader()
const screenDepthGeometryCache = new Map<string, ShapeGeometry>()
const screenDepthMaterial = new MeshBasicMaterial({
  colorWrite: false,
  depthTest: true,
  depthWrite: true,
  side: DoubleSide,
})

function createFallbackEnvCubeTexture() {
  const pixel = new Uint8Array([2, 4, 6, 255])
  const face = new DataTexture(pixel, 1, 1, RGBAFormat, UnsignedByteType)
  face.needsUpdate = true
  // Pass DataTexture instances (not raw .image) so Three.js uploadCubeTexture
  // detects isDataTexture and uses the typed-array texSubImage2D overload.
  const cube = new CubeTexture([face, face, face, face, face, face])
  cube.needsUpdate = true
  return cube
}

const fallbackEnvCubeTexture = createFallbackEnvCubeTexture()

const screenGlassVertexShader = `
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vLocalNormal;

  void main() {
    vLocalNormal = normalize(normal);
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`

const screenGlassFragmentShader = `
  uniform samplerCube uEnvMap;
  uniform float uHasEnvMap;

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vLocalNormal;

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    if (!gl_FrontFacing) N = -N;

    float ndotv = clamp(dot(N, V), 0.0, 1.0);
    // Physical dielectric glass Schlick Fresnel (IOR ~1.52 -> F0 = 0.04)
    float fresnel = 0.04 + 0.96 * pow(1.0 - ndotv, 4.2);

    // 0 on flat front glass face, 1 across the 3D curved beveled perimeter
    float bevelMask = smoothstep(0.08, 0.88, 1.0 - abs(vLocalNormal.z));
    float bevelEdge = bevelMask * bevelMask;

    // World-space reflection + wavelength-dispersed Snell refraction from scene env only
    vec3 R = reflect(-V, N);
    vec3 refrR = refract(-V, N, 1.0 / 1.44);
    vec3 refrG = refract(-V, N, 1.0 / 1.52);
    vec3 refrB = refract(-V, N, 1.0 / 1.62);

    vec3 envReflect = vec3(0.008, 0.012, 0.018);
    vec3 envRefract = vec3(0.005, 0.009, 0.014);
    if (uHasEnvMap > 0.5) {
      envReflect = textureCube(uEnvMap, R).rgb;
      envRefract = vec3(
        textureCube(uEnvMap, length(refrR) > 0.001 ? refrR : R).r,
        textureCube(uEnvMap, length(refrG) > 0.001 ? refrG : R).g,
        textureCube(uEnvMap, length(refrB) > 0.001 ? refrB : R).b
      );
    }

    // Only real light present in the dark environment drives reflections & diffraction
    float reflectLum = dot(envReflect, vec3(0.299, 0.587, 0.114));
    float refractLum = dot(envRefract, vec3(0.299, 0.587, 0.114));
    float envLum = max(reflectLum, refractLum);
    float envGlint = smoothstep(0.22, 0.85, envLum);

    // Thin-film spectral diffraction strictly modulated by sampled scene light
    float filmPhase = (1.0 - ndotv) * 7.8 + dot(vLocalNormal.xy, vec2(2.0, 1.3)) * 2.4;
    vec3 diffraction = 0.5 + 0.5 * cos(filmPhase + vec3(0.0, 2.094, 4.188));

    // Thick dark smoked optical glass body along the beveled perimeter (Beer-Lambert)
    vec3 darkGlassBody = vec3(0.006, 0.012, 0.016);
    vec3 envCombined = mix(envRefract * 0.72, envReflect, 0.35 + 0.65 * fresnel);
    vec3 diffractedLight = envCombined * mix(vec3(1.0), diffraction * 1.45, bevelEdge * 0.65 + fresnel * 0.25);

    // Dark where the scene is dark; catches localized color/glint only from real env light
    vec3 color = mix(darkGlassBody, diffractedLight, clamp(fresnel * 1.15 + envGlint * 0.85, 0.0, 1.0));
    color += envReflect * envGlint * (bevelEdge * 0.45 + fresnel * 0.35);

    float alpha = clamp(
      0.02 + bevelEdge * 0.42 + fresnel * 0.32 + envGlint * (0.28 * bevelMask + 0.18 * fresnel),
      0.0,
      0.84
    );

    gl_FragColor = vec4(color, alpha);
  }
`

// Replaces screen.glb's KHR_materials_transmission PBR material with a
// single-pass optical glass shell (Fresnel + cubemap refraction + chromatic
// bevel diffraction) that renders in front of screen media with zero extra FBOs.
const screenGlassMaterial = new ShaderMaterial({
  uniforms: {
    uEnvMap: { value: fallbackEnvCubeTexture },
    uHasEnvMap: { value: 0 },
  },
  vertexShader: screenGlassVertexShader,
  fragmentShader: screenGlassFragmentShader,
  side: FrontSide,
  blending: NormalBlending,
  transparent: true,
  depthTest: true,
  depthWrite: false,
  toneMapped: false,
})
let sharedScreenModelPromise: Promise<THREE.Object3D | null> | null = null

function replaceTransmissiveMaterials(source: THREE.Object3D) {
  const disposed = new Set<THREE.Material>()
  source.traverse(item => {
    const mesh = item as THREE.Mesh
    if (!mesh.isMesh) return

    const existing = Array.isArray(mesh.material)
      ? mesh.material
      : [mesh.material]
    for (const mat of existing) {
      if (mat && mat !== screenGlassMaterial && !disposed.has(mat)) {
        disposed.add(mat)
        mat.dispose()
      }
    }
    mesh.material = screenGlassMaterial
  })
}

function loadSharedScreenModel() {
  sharedScreenModelPromise ??= screenGltfLoader
    .loadAsync(screenModelSrc)
    .then(gltf => {
      const scene = gltf.scene ?? gltf.scenes?.[0] ?? null
      if (scene) replaceTransmissiveMaterials(scene)
      return scene
    })
    .catch(error => {
      console.warn('Failed to load home intro screen model:', error)
      return null
    })

  return sharedScreenModelPromise
}

function cloneScreenModel(source: THREE.Object3D) {
  return source.clone(true)
}

function createRoundedRectangleShape(
  width: number,
  height: number,
  radius: number,
) {
  const shape = new Shape()
  const left = -width / 2
  const right = width / 2
  const bottom = -height / 2
  const top = height / 2
  const cornerRadius = Math.min(radius, width / 2, height / 2)

  shape.moveTo(left + cornerRadius, bottom)
  shape.lineTo(right - cornerRadius, bottom)
  shape.quadraticCurveTo(right, bottom, right, bottom + cornerRadius)
  shape.lineTo(right, top - cornerRadius)
  shape.quadraticCurveTo(right, top, right - cornerRadius, top)
  shape.lineTo(left + cornerRadius, top)
  shape.quadraticCurveTo(left, top, left, top - cornerRadius)
  shape.lineTo(left, bottom + cornerRadius)
  shape.quadraticCurveTo(left, bottom, left + cornerRadius, bottom)

  return shape
}

function getScreenDepthGeometry(width: number, height: number) {
  const key = `${width}:${height}`
  const cached = screenDepthGeometryCache.get(key)
  if (cached) return cached

  const geometry = new ShapeGeometry(
    createRoundedRectangleShape(width, height, screenDepthCornerRadius),
  )
  screenDepthGeometryCache.set(key, geometry)
  return geometry
}

function wrapScreenModelWithDepthSurface(
  model: THREE.Object3D,
  frameWidth: number,
  frameHeight: number,
) {
  const depthSurface = new Mesh(
    getScreenDepthGeometry(frameWidth, frameHeight),
    screenDepthMaterial,
  )
  depthSurface.position.z = screenDepthSurfaceOffsetZ
  depthSurface.renderOrder = screenDepthRenderOrder

  const instance = new Group()
  instance.add(model)
  instance.add(depthSurface)
  return instance
}

function fitScreenModel(
  model: THREE.Object3D,
  frameWidth: number,
  frameHeight: number,
) {
  const screenBounds = new Box3()
  const screenCenter = new Vector3()
  const screenSize = new Vector3()

  model.updateMatrixWorld(true)
  screenBounds.setFromObject(model)
  if (screenBounds.isEmpty()) return

  screenBounds.getCenter(screenCenter)
  screenBounds.getSize(screenSize)

  const scale = Math.min(
    frameWidth / Math.max(screenSize.x, 0.001),
    frameHeight / Math.max(screenSize.y, 0.001),
  )

  model.scale.setScalar(scale)
  model.position.set(
    -screenCenter.x * scale,
    -screenCenter.y * scale,
    -screenCenter.z * scale,
  )
}

function tuneScreenModel(model: THREE.Object3D) {
  model.traverse(item => {
    const mesh = item as THREE.Mesh
    if (!mesh.isMesh) return

    mesh.castShadow = false
    mesh.receiveShadow = false
    mesh.renderOrder = screenGlassRenderOrder
    mesh.onBeforeRender = (_renderer, scene) => {
      const env = scene.environment
      const isCubeEnv = Boolean(env && (env as THREE.CubeTexture).isCubeTexture)
      screenGlassMaterial.uniforms.uEnvMap.value = isCubeEnv
        ? env
        : fallbackEnvCubeTexture
      screenGlassMaterial.uniforms.uHasEnvMap.value = isCubeEnv ? 1 : 0
    }
  })
}

export async function loadHomeIntroScreenModelInstance(
  frameWidth: number,
  frameHeight: number,
) {
  const source = await loadSharedScreenModel()
  if (!source) return null

  const model = cloneScreenModel(source)
  fitScreenModel(model, frameWidth, frameHeight)
  tuneScreenModel(model)

  const fittedBounds = new Box3().setFromObject(model)
  const fittedSize = new Vector3()
  fittedBounds.getSize(fittedSize)
  const depthWidth = fittedSize.x > 0.001 ? fittedSize.x : frameWidth
  const depthHeight = fittedSize.y > 0.001 ? fittedSize.y : frameHeight

  return wrapScreenModelWithDepthSurface(model, depthWidth, depthHeight)
}
