import { homeIntroScreens } from './homeIntroScreens'

export const HOME_INTRO_SCREEN_ORBIT_RADIUS_X = 5.25
export const HOME_INTRO_SCREEN_ORBIT_RADIUS_Z = 3.75
export const HOME_INTRO_SCREEN_ORBIT_CENTER_Z = -0.72
export const HOME_INTRO_SCREEN_STEP_Y = 2.24
export const HOME_INTRO_SCREEN_ANGLE_STEP = 0.9

export function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value))
}

type HomeIntroScreenEntry = (typeof homeIntroScreens)[number] & {
  stillSrc?: string
  webglStillSrc?: string
  ktx2StillSrc?: string
}

export function buildHomeIntroScreenDescriptors(primaryScreenIndex = 0) {
  return (homeIntroScreens as readonly HomeIntroScreenEntry[]).map(
    (screen, index) => ({
      position: [0, 0, 0] as [number, number, number],
      rotation: [0, 0, 0] as [number, number, number],
      scale: [1, 1, 1] as [number, number, number],
      sceneId: screen.sceneId,
      kicker: screen.kicker,
      title: screen.title,
      description: screen.description,
      stat: screen.stat,
      ctaLabel: screen.ctaLabel,
      stillSrc: screen.webglStillSrc ?? screen.stillSrc ?? '',
      ktx2Src: screen.ktx2StillSrc ?? '',
      videoSrc: screen.videoSrc,
      primary: index === primaryScreenIndex,
    }),
  )
}

export function getHomeIntroScreenOrbitTarget(
  index: number,
  visualSelectedIndex: number,
  portraitMobile: boolean,
) {
  const offset = index - visualSelectedIndex
  const depth = Math.abs(offset)
  const spiral = offset * HOME_INTRO_SCREEN_ANGLE_STEP
  const orbitRadiusX =
    HOME_INTRO_SCREEN_ORBIT_RADIUS_X * (portraitMobile ? 0.68 : 1)
  const orbitRadiusZ =
    HOME_INTRO_SCREEN_ORBIT_RADIUS_Z * (portraitMobile ? 0.72 : 1)
  const stepY = HOME_INTRO_SCREEN_STEP_Y * (portraitMobile ? 0.88 : 1)
  const x = Math.sin(spiral) * orbitRadiusX
  const y = -offset * stepY
  const z =
    HOME_INTRO_SCREEN_ORBIT_CENTER_Z +
    Math.cos(spiral) * orbitRadiusZ -
    depth * 0.08
  const outwardYaw = Math.atan2(
    x / orbitRadiusX,
    (z - HOME_INTRO_SCREEN_ORBIT_CENTER_Z) / orbitRadiusZ,
  )
  const pitch = Math.sin(spiral) * -0.025
  const roll = Math.sin(spiral) * 0.018
  const scale = (portraitMobile ? [1.18, 1.18, 1.18] : [1.12, 1.12, 1.12]) as [
    number,
    number,
    number,
  ]

  return { x, y, z, pitch, yaw: outwardYaw, roll, scale }
}

export function getHomeIntroBannerSelectedIndex(
  selectedIndex: number,
  revealValue: number,
): number {
  const reveal = clamp01(Number.isFinite(revealValue) ? revealValue : 0)
  if (selectedIndex < 1) {
    return Math.max(0, Math.min(1, Math.max(selectedIndex, reveal)))
  }
  return selectedIndex
}
