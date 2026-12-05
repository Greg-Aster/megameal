import {
  FrontSide,
  LinearFilter,
  NormalBlending,
  SRGBColorSpace,
  ShaderMaterial,
  type Texture,
  type TextureLoader,
  Vector2,
  type WebGLRenderer,
} from 'three'
import { getHomeIntroKtx2Loader } from './homeIntroKtx2Loader'

export const SCREEN_FRAME_WIDTH = 3.18
export const SCREEN_FRAME_HEIGHT = 1.78
// Matches screen.glb's fitted outer silhouette (3.1368 x 1.78, corner radius 0.356)
// so screen media extends full edge-to-edge into the curved glass bevel.
export const SCREEN_MEDIA_WIDTH = 3.132
export const SCREEN_MEDIA_HEIGHT = 1.774
export const SCREEN_CORNER_RADIUS = 0.352
export const SCREEN_BEVEL_WIDTH = 0.24
export const SCREEN_PORTRAIT_ROTATION_Z = Math.PI / 2
export const SCREEN_MODEL_Z = -0.07
export const SCREEN_FALLBACK_WIDTH = 2.76
export const SCREEN_FALLBACK_HEIGHT = 0.44
export const SCREEN_MEDIA_SURFACE_Z = SCREEN_MODEL_Z + 0.01
export const SCREEN_TEXT_WIDTH = 2.62
export const SCREEN_TEXT_HEIGHT = 1.28
// Floats just outside screen.glb's front glass face (+0.1032) for optical parallax
export const SCREEN_TEXT_SURFACE_Z = SCREEN_MODEL_Z + 0.112
export const SCREEN_VIDEO_PLAYBACK_RATE = 0.33

const screenContentVertexShader = `
  varying vec2 vUv;
  varying vec2 vLocalPos;
  varying vec3 vLocalViewDir;

  void main() {
    vUv = uv;
    vLocalPos = position.xy;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vec3 worldViewDir = normalize(cameraPosition - worldPos.xyz);
    vec3 axisX = normalize(modelMatrix[0].xyz);
    vec3 axisY = normalize(modelMatrix[1].xyz);
    vec3 axisZ = normalize(modelMatrix[2].xyz);
    vLocalViewDir = normalize(vec3(
      dot(axisX, worldViewDir),
      dot(axisY, worldViewDir),
      dot(axisZ, worldViewDir)
    ));
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`

const screenContentFragmentShader = `
  uniform sampler2D uMap;
  uniform vec2 uPlaneSize;
  uniform float uCornerRadius;
  uniform float uBevelWidth;

  varying vec2 vUv;
  varying vec2 vLocalPos;
  varying vec3 vLocalViewDir;

  float sdRoundedBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + vec2(r);
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  vec2 sdRoundedBoxGrad(vec2 p, vec2 b, float r) {
    vec2 s = sign(p);
    vec2 q = abs(p) - b + vec2(r);
    vec2 g = q.x > 0.0 || q.y > 0.0
      ? normalize(max(q, 0.0))
      : (q.x > q.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0));
    return g * s;
  }

  void main() {
    vec2 halfSize = uPlaneSize * 0.5;
    float radius = min(uCornerRadius, min(halfSize.x, halfSize.y) - 0.002);
    float sdf = sdRoundedBox(vLocalPos, halfSize, radius);
    float aa = 0.012;
    float mask = 1.0 - smoothstep(-aa, aa, sdf);
    if (mask <= 0.001) discard;

    // Distance inward from the rounded glass rim drives curved bevel lensing
    float edgeDist = max(-sdf, 0.0);
    float bevel = 1.0 - smoothstep(0.0, uBevelWidth, edgeDist);
    float bevelCurve = bevel * bevel;
    vec2 edgeNormal = sdRoundedBoxGrad(vLocalPos, halfSize, radius);

    vec3 viewDir = normalize(vLocalViewDir);
    float ndotv = clamp(abs(viewDir.z), 0.0, 1.0);
    float fresnel = pow(1.0 - ndotv, 2.6);

    // Subtle internal glass parallax + curved-bevel refractive magnification
    vec2 aspectScale = vec2(1.0, uPlaneSize.x / max(uPlaneSize.y, 0.001));
    vec2 parallaxUv = viewDir.xy * 0.016 / aspectScale;
    vec2 lensPull = -edgeNormal * bevelCurve * 0.085 / aspectScale;
    vec2 refractedUv = vUv + parallaxUv + lensPull;

    // Chromatic dispersion (RGB refractive index split) across the curved bevel
    vec2 dispDir = (edgeNormal * (0.024 * bevelCurve) + viewDir.xy * (0.006 * fresnel)) / aspectScale;
    vec2 uvR = clamp(refractedUv + dispDir, 0.002, 0.998);
    vec2 uvG = clamp(refractedUv, 0.002, 0.998);
    vec2 uvB = clamp(refractedUv - dispDir, 0.002, 0.998);

    vec3 color = vec3(
      texture2D(uMap, uvR).r,
      texture2D(uMap, uvG).g,
      texture2D(uMap, uvB).b
    );

    // Self-lit edge diffraction powered strictly by the screen's own luminance
    float imgLum = dot(color, vec3(0.299, 0.587, 0.114));
    float brightSignal = smoothstep(0.12, 0.76, imgLum);
    float prismPhase = bevel * 5.2 + dot(edgeNormal, vec2(1.6, 1.1)) * 1.9 + (1.0 - ndotv) * 4.0;
    vec3 prism = 0.5 + 0.5 * cos(prismPhase + vec3(0.0, 2.094, 4.188));
    color += color * prism * brightSignal * bevelCurve * (0.38 + 0.32 * fresnel);

    // Beer-Lambert glass absorption darkens unlit outer bevel thickness naturally
    color *= mix(1.0, 0.56, bevelCurve * (1.0 - brightSignal * 0.55));

    // Slight floating-glass translucency toward the outer rim
    float glassAlpha = mix(0.96, 0.86, bevelCurve) * mask;
    gl_FragColor = vec4(color, glassAlpha);
  }
`

export function createScreenContentGlassMaterial(
  map: Texture | null,
  width: number,
  height: number,
): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: {
      uMap: { value: map },
      uPlaneSize: { value: new Vector2(width, height) },
      uCornerRadius: { value: SCREEN_CORNER_RADIUS },
      uBevelWidth: { value: SCREEN_BEVEL_WIDTH },
    },
    vertexShader: screenContentVertexShader,
    fragmentShader: screenContentFragmentShader,
    side: FrontSide,
    blending: NormalBlending,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    toneMapped: false,
  })
}

export function getTextureTint(opacity: number): string {
  const channel = Math.round(Math.min(1, Math.max(0, opacity)) * 255)
    .toString(16)
    .padStart(2, '0')
  return `#${channel}${channel}${channel}`
}

export function resolveThrelteRenderer(
  renderer: WebGLRenderer | { current?: WebGLRenderer } | null,
): WebGLRenderer | null {
  if (!renderer) return null
  return 'domElement' in renderer ? renderer : renderer.current ?? null
}

export function loadConfiguredTexture(
  loader: TextureLoader,
  src: string,
  isMounted: () => boolean,
  onLoaded: (texture: Texture) => void,
): Texture {
  return loader.load(src, texture => {
    if (!isMounted()) {
      texture.dispose()
      return
    }
    configureMediaTexture(texture)
    onLoaded(texture)
  })
}

export function loadConfiguredKtx2Texture(params: {
  renderer: WebGLRenderer | null
  src: string
  isMounted: () => boolean
  onLoaded: (texture: Texture) => void
  onError: () => void
}): boolean {
  const ktx2Loader = getHomeIntroKtx2Loader(params.renderer)
  if (!ktx2Loader) return false

  ktx2Loader.load(
    params.src,
    texture => {
      if (!params.isMounted()) {
        texture.dispose()
        return
      }
      configureMediaTexture(texture, true)
      params.onLoaded(texture)
    },
    undefined,
    () => {
      if (!params.isMounted()) return
      params.onError()
    },
  )
  return true
}

export function configureMediaTexture(texture: Texture, invertY = false): void {
  texture.colorSpace = SRGBColorSpace
  texture.generateMipmaps = false
  texture.minFilter = LinearFilter
  texture.magFilter = LinearFilter

  if (invertY) {
    texture.repeat.y = -1
    texture.offset.y = 1
  }

  texture.needsUpdate = true
}

export function getScreenContentTextureKey(texture: Texture | null): string {
  return texture ? `${texture.uuid}@${texture.version}` : 'none'
}

export function buildScreenContentRenderKey(state: {
  fallbackColor: string
  fallbackOpacity: number
  mediaTexture: Texture | null
  mediaTint: string
  videoMediaOpacity: number
  videoReady: boolean
  videoTexture: Texture | null
}): string {
  return [
    state.fallbackColor,
    state.fallbackOpacity.toFixed(3),
    getScreenContentTextureKey(state.mediaTexture),
    state.mediaTint,
    state.videoMediaOpacity.toFixed(3),
    state.videoReady ? 'ready' : 'pending',
    getScreenContentTextureKey(state.videoTexture),
  ].join(':')
}

export interface ScreenHoverMotionResult {
  hoverBlend: number
  videoMediaOpacity: number
  titleMediaOpacity: number
  mediaOpacity: number
  textOpacity: number
  infoTextOpacity: number
}

export function stepScreenHoverMotion(params: {
  hoverBlend: number
  hovered: boolean
  portraitLayout: boolean
  primary: boolean
  videoReady: boolean
  delta: number
  time: number
  index: number
  panelRoot: {
    position: { z: number }
    rotation: { x: number; y: number }
    scale: { set: (x: number, y: number, z: number) => void }
  } | null
}): ScreenHoverMotionResult {
  const ease = 1 - Math.exp(-params.delta * 8)
  const target = params.hovered && !params.portraitLayout ? 1 : 0
  const hoverBlend = params.hoverBlend + (target - params.hoverBlend) * ease
  const baseTitleOpacity = 0.94
  const baseMediaOpacity = params.primary ? 0.92 : 0.86
  const videoMediaOpacity = params.videoReady ? hoverBlend : 0
  const titleMediaOpacity =
    baseTitleOpacity +
    (1 - baseTitleOpacity) * hoverBlend -
    videoMediaOpacity * 0.18
  const mediaOpacity = baseMediaOpacity + (1 - baseMediaOpacity) * hoverBlend
  const baseTextOpacity = params.primary ? 0.96 : 0.88
  const textOpacity = baseTextOpacity * (1 - hoverBlend)
  const infoTextOpacity = Math.max(0, (hoverBlend - 0.34) / 0.66) * 0.92

  if (params.panelRoot) {
    params.panelRoot.position.z = hoverBlend * 0.045
    params.panelRoot.rotation.x = hoverBlend * -0.018
    params.panelRoot.rotation.y =
      Math.sin(params.time * 0.8 + params.index) * hoverBlend * 0.018
    const scale = 1 + hoverBlend * 0.028
    params.panelRoot.scale.set(scale, scale, scale)
  }

  return {
    hoverBlend,
    videoMediaOpacity,
    titleMediaOpacity,
    mediaOpacity,
    textOpacity,
    infoTextOpacity,
  }
}
