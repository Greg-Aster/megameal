<script lang="ts">
import { T, useStage, useTask, useThrelte } from '@threlte/core'
import { onMount } from 'svelte'
import { Euler, Quaternion, Vector3 } from 'three'
import type * as THREE from 'three'
import HomeIntroSceneBackdrop from './HomeIntroSceneBackdrop.svelte'
import HomeIntroTentacleSprite from './HomeIntroTentacleSprite.svelte'
import {
  createHomeIntroMotionStageOptions,
  homeIntroMotionStageKey,
} from './homeIntroMotionCadence'
import {
  HOME_INTRO_SCREEN_ANGLE_STEP,
  HOME_INTRO_SCREEN_ORBIT_CENTER_Z,
  HOME_INTRO_SCREEN_STEP_Y,
  buildHomeIntroScreenDescriptors,
  clamp01,
  getHomeIntroBannerSelectedIndex,
  getHomeIntroScreenOrbitTarget,
} from './homeIntroSceneHelpers'
import {
  getHomeIntroBannerSyncEvent,
  getHomeIntroRestedScreenIndex,
  homeIntroIntroOffsetScreens,
  homeIntroMobileIntroOffsetScreens,
  homeIntroScreens,
  homeIntroWheelToScreenRatio,
} from './homeIntroScreens'

type IntroInputState = {
  x: number
  y: number
  dragX: number
  dragY: number
  wheel: number
  reveal: number
  introOffsetScreens: number
  active: boolean
}

type SceneQuality = 'high' | 'balanced' | 'lean'
type ScreenPanelComponent =
  typeof import('./HomeIntroScreenPanel.svelte').default

export let input: IntroInputState
export let titleImageSrc = ''
export let sceneQuality: SceneQuality = 'high'
export let hoveredScreenIndex = -1
export let portalVisible = true
export let motionEnabled = true

const { renderStage } = useThrelte()
const motionStage = useStage(
  homeIntroMotionStageKey,
  createHomeIntroMotionStageOptions(renderStage),
)

let world: THREE.Group | null = null
let tentacleRoot: THREE.Group | null = null
let screenRail: THREE.Group | null = null
const screenNodes: THREE.Group[] = []
let portraitMobile = false
let compactViewport = false
let carouselMounted = false
let carouselComponentReady = false
let ScreenPanel: ScreenPanelComponent | null = null
let carouselComponentPromise: Promise<void> | null = null
let screenOrbitInitialized = false
let tentacleMounted = false
let tentacleOrbitPhase = 0

const primaryScreenIndex = 0
const screenOrbitCenterZ = HOME_INTRO_SCREEN_ORBIT_CENTER_Z
const screenStepY = HOME_INTRO_SCREEN_STEP_Y
const screenAngleStep = HOME_INTRO_SCREEN_ANGLE_STEP
const screenPanelMountOverscan = 2.25
const targetScreenEuler = new Euler(0, 0, 0, 'YXZ')
const targetScreenQuaternion = new Quaternion()
const targetScreenScale = new Vector3()
let activeBannerSyncKey = ''
let effectWheel = 0
let activeScreenIndex = primaryScreenIndex
const portalScreens = homeIntroScreens
const screenCount = portalScreens.length
const tentacleArtworkScreenSpan = screenCount + 2.2
const tentacleContinuationScreens = 1.25
const tentacleDesktopTravelStartScreens = 0.15
const tentacleMobileTravelStartScreens = 0.25
const tentacleMobileContinuationOffsetScreens =
  homeIntroMobileIntroOffsetScreens -
  homeIntroIntroOffsetScreens +
  tentacleMobileTravelStartScreens -
  tentacleDesktopTravelStartScreens
let screenMediaLoadStates = Array.from(
  { length: screenCount },
  (_, index) => index === primaryScreenIndex,
)
let screenPanelMountStates = Array.from(
  { length: screenCount },
  (_, index) => index === primaryScreenIndex,
)

$: sceneScale = portraitMobile ? 0.92 : 1
$: cameraPosition = portraitMobile
  ? ([0, 0.12, 7.35] as [number, number, number])
  : ([0, 0.08, 6.8] as [number, number, number])
$: cameraFov = portraitMobile ? 44 : 44
$: railPosition = portraitMobile
  ? ([-0.36, 0.24, -0.46] as [number, number, number])
  : ([0, 0, -0.34] as [number, number, number])
$: tentacleScreenSpan =
  tentacleArtworkScreenSpan +
  tentacleContinuationScreens +
  (portraitMobile ? tentacleMobileContinuationOffsetScreens : 0)
$: tentacleTargetHeight = screenStepY * tentacleScreenSpan
$: tentacleWidthCompensation = tentacleArtworkScreenSpan / tentacleScreenSpan
$: tentacleRootScale = portraitMobile
  ? ([0.46 * tentacleWidthCompensation, 0.9, 0.46] as [number, number, number])
  : ([0.72 * tentacleWidthCompensation, 1, 0.72] as [number, number, number])
$: tentacleInitialTipY = portraitMobile ? -3.25 : -3.15
$: tentacleInitialPosition = [
  0,
  tentacleInitialTipY - (tentacleTargetHeight * tentacleRootScale[1]) / 2,
  screenOrbitCenterZ + railPosition[2],
] as [number, number, number]
$: sceneBackdropSrc =
  portalScreens[activeScreenIndex]?.webglStillSrc ??
  portalScreens[activeScreenIndex]?.stillSrc ??
  ''
$: sceneBackdropPosition = portraitMobile
  ? ([0, 0.08, -4.4] as [number, number, number])
  : ([0, 0, -4.2] as [number, number, number])
$: sceneBackdropSize = portraitMobile
  ? ([8.2, 12.4] as [number, number])
  : ([16, 9] as [number, number])
function syncViewportMode() {
  if (typeof window === 'undefined') return
  compactViewport = window.innerWidth <= 760 || window.innerHeight <= 640
  portraitMobile =
    window.innerWidth <= 760 && window.innerHeight > window.innerWidth
}

function shouldMountCarousel() {
  const wheel = Number.isFinite(input.wheel) ? input.wheel : 0
  const reveal = Number.isFinite(input.reveal) ? input.reveal : 0

  return input.active || reveal > 0.01 || Math.abs(wheel) > 0.02
}

function mountCarousel() {
  if (carouselMounted) return

  carouselMounted = true
  screenOrbitInitialized = false
  void loadCarouselComponent()
}

function loadCarouselComponent() {
  carouselComponentPromise ??= import('./HomeIntroScreenPanel.svelte')
    .then(screenPanelModule => {
      primeScreenLayoutForCurrentWheel()
      ScreenPanel = screenPanelModule.default
      carouselComponentReady = true
    })
    .catch(error => {
      carouselMounted = false
      carouselComponentReady = false
      console.error('Failed to load portal carousel:', error)
    })

  return carouselComponentPromise
}

onMount(() => {
  syncViewportMode()
  window.addEventListener('resize', syncViewportMode)

  return () => {
    window.removeEventListener('resize', syncViewportMode)
  }
})

const screens = buildHomeIntroScreenDescriptors(primaryScreenIndex)

const clampScreenIndex = (value: number) =>
  Math.min(screenCount - 1, Math.max(0, value))

const getIntroOffsetScreens = () =>
  Number.isFinite(input.introOffsetScreens)
    ? input.introOffsetScreens
    : homeIntroIntroOffsetScreens

const getSelectedScreenIndex = (wheel: number) =>
  primaryScreenIndex +
  wheel * homeIntroWheelToScreenRatio -
  getIntroOffsetScreens()

const getBannerSelectedScreenIndex = (selectedIndex: number) =>
  getHomeIntroBannerSelectedIndex(selectedIndex, input.reveal)

function syncBannerToFrontScreen(selectedIndex: number) {
  if (typeof window === 'undefined') return

  const syncEvent = getHomeIntroBannerSyncEvent(selectedIndex)
  if (!syncEvent || syncEvent.syncKey === activeBannerSyncKey) return

  activeBannerSyncKey = syncEvent.syncKey
  window.dispatchEvent(
    new CustomEvent('merkin:banner-select-scene', {
      detail: syncEvent.detail,
    }),
  )
}

function syncScreenMediaLoadStates(selectedIndex: number) {
  let changed = false
  const activeIndex = clampScreenIndex(Math.round(selectedIndex))
  const next = screenMediaLoadStates.map((loaded, index) => {
    const shouldLoad =
      loaded ||
      index === primaryScreenIndex ||
      index === activeIndex ||
      Math.abs(index - selectedIndex) <= 1.15

    if (shouldLoad !== loaded) changed = true
    return shouldLoad
  })

  if (changed) {
    screenMediaLoadStates = next
  }
}

function syncScreenPanelMountStates(selectedIndex: number) {
  let changed = false
  const activeIndex = clampScreenIndex(Math.round(selectedIndex))
  const next = screenPanelMountStates.map((mounted, index) => {
    const shouldMount =
      index === primaryScreenIndex ||
      index === activeIndex ||
      Math.abs(index - selectedIndex) <= screenPanelMountOverscan

    if (shouldMount !== mounted) changed = true
    return shouldMount
  })

  if (changed) {
    screenPanelMountStates = next
  }
}

const getScreenOrbitTarget = (index: number, visualSelectedIndex: number) =>
  getHomeIntroScreenOrbitTarget(index, visualSelectedIndex, portraitMobile)

function primeScreenLayoutForCurrentWheel() {
  const wheel = Number.isFinite(input.wheel) ? input.wheel : effectWheel
  const selectedIndex = getSelectedScreenIndex(wheel)
  const visualSelectedIndex = getHomeIntroRestedScreenIndex(selectedIndex)
  activeScreenIndex = clampScreenIndex(Math.round(selectedIndex))
  syncScreenMediaLoadStates(selectedIndex)
  syncScreenPanelMountStates(selectedIndex)

  screens.forEach((screen, index) => {
    const target = getScreenOrbitTarget(index, visualSelectedIndex)
    screen.position = [target.x, target.y, target.z]
    screen.rotation = [target.pitch, target.yaw, target.roll]
    screen.scale = target.scale
  })
}

function updateScreenOrbit(wheel: number, ease: number) {
  const selectedIndex = getSelectedScreenIndex(wheel)
  const visualSelectedIndex = getHomeIntroRestedScreenIndex(selectedIndex)
  const snapToTarget = !screenOrbitInitialized
  let positionedAnyScreen = false

  for (let index = 0; index < screenCount; index += 1) {
    const screen = screenNodes[index]
    if (!screen) continue

    const target = getScreenOrbitTarget(index, visualSelectedIndex)
    targetScreenEuler.set(target.pitch, target.yaw, target.roll)
    targetScreenQuaternion.setFromEuler(targetScreenEuler)
    positionedAnyScreen = true

    if (snapToTarget) {
      screen.position.set(target.x, target.y, target.z)
      screen.quaternion.copy(targetScreenQuaternion)
      screen.scale.fromArray(target.scale)
    } else {
      screen.position.x += (target.x - screen.position.x) * ease
      screen.position.y += (target.y - screen.position.y) * ease
      screen.position.z += (target.z - screen.position.z) * ease
      screen.quaternion.slerp(targetScreenQuaternion, ease)

      screen.scale.lerp(targetScreenScale.fromArray(target.scale), ease)
    }
  }

  if (snapToTarget && positionedAnyScreen) {
    screenOrbitInitialized = true
  }
}

function updateSceneMotion(delta: number) {
  if (!portalVisible) return

  const wheel = Number.isFinite(input.wheel) ? input.wheel : 0
  effectWheel = wheel
  const introOffsetScreens = getIntroOffsetScreens()
  const selectedIndex = getSelectedScreenIndex(effectWheel)
  const revealProgress = clamp01(
    Number.isFinite(input.reveal) ? input.reveal : 0,
  )
  if (!tentacleMounted && revealProgress > 0.02) {
    tentacleMounted = true
  }
  syncBannerToFrontScreen(getBannerSelectedScreenIndex(selectedIndex))
  syncScreenMediaLoadStates(selectedIndex)
  syncScreenPanelMountStates(selectedIndex)
  if (!motionEnabled) return

  const time = performance.now() * 0.001
  const ease = 1 - Math.exp(-delta * 4.8)
  const pointerX = Number.isFinite(input.x) ? input.x : 0
  const pointerY = Number.isFinite(input.y) ? input.y : 0
  const visualSelectedIndex = getHomeIntroRestedScreenIndex(selectedIndex)
  const screenVerticalStep = screenStepY * (portraitMobile ? 0.9 : 1)
  tentacleOrbitPhase = visualSelectedIndex * screenAngleStep
  const visualScrollScreens =
    visualSelectedIndex - primaryScreenIndex + introOffsetScreens
  activeScreenIndex = clampScreenIndex(Math.round(selectedIndex))

  if (!carouselMounted && shouldMountCarousel()) {
    mountCarousel()
  }

  if (world) {
    world.rotation.x += (-pointerY * 0.085 - world.rotation.x) * ease
    world.rotation.y += (pointerX * 0.12 - world.rotation.y) * ease
    world.position.x += (pointerX * 0.1 - world.position.x) * ease
    world.position.y += (-pointerY * 0.055 - world.position.y) * ease
  }

  if (tentacleRoot) {
    const tentacleTravelStartScreens = portraitMobile
      ? tentacleMobileTravelStartScreens
      : tentacleDesktopTravelStartScreens
    const tentacleTravelScreens = Math.max(
      0,
      visualScrollScreens + tentacleTravelStartScreens,
    )
    const tentacleTargetY =
      tentacleInitialPosition[1] + tentacleTravelScreens * screenVerticalStep

    tentacleRoot.visible = true
    tentacleRoot.scale.fromArray(tentacleRootScale)
    tentacleRoot.position.x += (0 - tentacleRoot.position.x) * ease
    tentacleRoot.position.y +=
      (tentacleTargetY - tentacleRoot.position.y) * ease
    tentacleRoot.position.z = tentacleInitialPosition[2]
    tentacleRoot.rotation.set(0, 0, 0)
  }

  if (screenRail) {
    screenRail.rotation.y +=
      (revealProgress * -input.dragX * 0.24 - screenRail.rotation.y) * ease
    screenRail.position.x = railPosition[0]
    screenRail.position.y =
      railPosition[1] +
      Math.sin(time * 0.45) * 0.055 * revealProgress +
      effectWheel * 0.025 * revealProgress
    screenRail.position.z = railPosition[2]
    screenRail.scale.setScalar(1)
  }

  if (carouselComponentReady) {
    updateScreenOrbit(effectWheel, ease)
  }
}

useTask(updateSceneMotion, { stage: motionStage, autoInvalidate: false })
</script>

<T.PerspectiveCamera makeDefault position={cameraPosition} fov={cameraFov} />

<T.Group bind:ref={world} position={[0, 0, 0]} scale={[sceneScale, sceneScale, sceneScale]}>
	<HomeIntroSceneBackdrop
		src={sceneBackdropSrc}
		position={sceneBackdropPosition}
		size={sceneBackdropSize}
		{portalVisible}
		{motionEnabled}
		{motionStage}
	/>

	{#if tentacleMounted}
		<T.Group bind:ref={tentacleRoot} position={tentacleInitialPosition} scale={tentacleRootScale}>
			<HomeIntroTentacleSprite
				targetHeight={tentacleTargetHeight}
				orbitPhase={tentacleOrbitPhase}
				{motionStage}
			/>
		</T.Group>
	{/if}

	{#if carouselComponentReady && ScreenPanel}
		<T.Group bind:ref={screenRail} position={railPosition} visible={screenOrbitInitialized}>
			{#each screens as screen, index}
				<T.Group
					bind:ref={screenNodes[index]}
					position={screen.position}
					rotation={screen.rotation}
					scale={screen.scale}
				>
					{#if screenPanelMountStates[index]}
						<svelte:component
							this={ScreenPanel}
							{index}
							imageSrc={screen.primary ? titleImageSrc : ""}
							stillSrc={screen.stillSrc}
							ktx2Src={screen.ktx2Src}
							videoSrc={screen.videoSrc}
							kicker={screen.kicker}
							title={screen.title}
							description={screen.description}
							stat={screen.stat}
							ctaLabel={screen.ctaLabel}
							hovered={index === hoveredScreenIndex}
							primary={screen.primary}
							portraitLayout={portraitMobile}
							active={index === activeScreenIndex}
							shouldLoadMedia={screenMediaLoadStates[index]}
							videoPlaybackEnabled={!compactViewport}
							{motionEnabled}
							{motionStage}
							{sceneQuality}
						/>
					{/if}
				</T.Group>
			{/each}
		</T.Group>
	{/if}
</T.Group>
