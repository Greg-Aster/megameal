<script lang="ts">
import {
  type PortalAdvanceDetail,
  type PortalIntroReadyDetail,
  homePortalEvents,
} from '@/contracts/homePortal'
import { navigateWithMegamealTransition } from '@/utils/megamealRouteTransitions'
import { type SiteSfxId, siteSfxManager } from '@/utils/site-sfx'
import { onMount } from 'svelte'
import HomeIntroSprites from './HomeIntroSprites.svelte'
import {
  type PortalView,
  clampValue,
  getPortalScreenTransitionRect,
  isElementInViewport,
  isPointInsideElement,
  isPortalInteractiveTarget,
} from './homeIntroEnvironmentHelpers'
import {
  clampHomeIntroScreenIndex,
  getHomeIntroBannerSyncEvent,
  getHomeIntroRestedScreenIndex,
  homeIntroFinalScreenGraceScreens,
  homeIntroIntroOffsetScreens,
  homeIntroMaxWheelForOffset,
  homeIntroMobileIntroOffsetScreens,
  homeIntroScreens,
  homeIntroStandardBannerPhaseScreens,
  homeIntroWheelToScreenRatio,
} from './homeIntroScreens'

let shell: HTMLDivElement | null = null
let lastPointerX = 0
let lastPointerY = 0
let portalView: PortalView = { x: 0, y: 0, yaw: 0 }
let compactViewport = false
let motionPreference: MediaQueryList
let pointerDownClientX = 0
let pointerDownClientY = 0
let pointerDownStartedOnScreen = false
let pointerDragDistance = 0
let activePointerId: number | null = null
let activeTouchId: number | null = null
let activeTouchListenersBound = false
let virtualWheel = 0
let wheelVelocity = 0
let scrollFrame = 0
let lastScrollFrameAt = 0
let activeScreenIndex = 0
let visualSelectedIndex = -homeIntroIntroOffsetScreens
let activeBannerSyncKey = ''
let revealProgress = 0
let portraitMobile = false
let artworkSettled = false
let portalHoverActive = false
let portalEffectsVisible = true
let lastScreenSfxIndex = activeScreenIndex
let lastPortalDragSfxAt = -Infinity
const portalDemoActiveClass = 'megameal-portal-demo-active'
const standardBannerPhaseClass = 'megameal-home-standard-banner-phase'
const wheelMomentumDecay = 2.4
const wheelMomentumMaxVelocity = 4.8
const mouseWheelSensitivity = 1.15
const mouseWheelMomentumImpulse = 3.6
const mouseWheelMomentumMaxVelocity = 2.8
const mobileTouchDragSensitivity = 0.36
const keyboardWheelStep = 0.82
const pageWheelStep = 1.64
let inputActive = false
$: introOffsetScreens = portraitMobile
  ? homeIntroMobileIntroOffsetScreens
  : homeIntroIntroOffsetScreens
$: carouselRevealWheelSpan = introOffsetScreens / homeIntroWheelToScreenRatio
$: maxWheel =
  homeIntroMaxWheelForOffset(introOffsetScreens) +
  homeIntroStandardBannerPhaseScreens / homeIntroWheelToScreenRatio
$: activeScreen = homeIntroScreens[activeScreenIndex] ?? homeIntroScreens[0]
const clamp = clampValue
const isInteractiveTarget = isPortalInteractiveTarget

const isInsideShell = (clientX: number, clientY: number) =>
  isPointInsideElement(shell, clientX, clientY)

const isPortalDemoActive = () =>
  typeof document !== 'undefined' &&
  document.documentElement.classList.contains(portalDemoActiveClass)

const isStandardBannerPhaseActive = () =>
  typeof document !== 'undefined' &&
  document.documentElement.classList.contains(standardBannerPhaseClass)

const canControlPortal = () =>
  isShellVisible() || isPortalDemoActive() || isStandardBannerPhaseActive()

function isPointerOverActiveScreen(clientX: number, clientY: number) {
  if (revealProgress <= 0.08) return false
  const rect = getPortalScreenTransitionRect(
    shell,
    activeScreenIndex - visualSelectedIndex,
    portalView,
  )
  return (
    !!rect &&
    clientX >= rect.left &&
    clientX <= rect.right &&
    clientY >= rect.top &&
    clientY <= rect.bottom
  )
}

const isShellInViewport = () => isElementInViewport(shell)

function isShellVisible() {
  if (!shell || !isShellInViewport()) return false
  if (document.documentElement.classList.contains(standardBannerPhaseClass)) {
    return false
  }

  const style = window.getComputedStyle(shell)
  return style.display !== 'none' && style.visibility !== 'hidden'
}

function syncPortalVisibility() {
  const nextInViewport = isShellInViewport()
  const nextEffectsVisible = isShellVisible()
  if (portalEffectsVisible !== nextEffectsVisible)
    portalEffectsVisible = nextEffectsVisible

  if (!nextEffectsVisible) {
    inputActive = false
    activePointerId = null
    activeTouchId = null
    pointerDownStartedOnScreen = false
    syncPortalHoverActive(false)
  }
  if (!nextInViewport) {
    wheelVelocity = 0
    if (scrollFrame) {
      window.cancelAnimationFrame(scrollFrame)
      scrollFrame = 0
      lastScrollFrameAt = 0
    }
  }
}

function syncViewportMode() {
  if (typeof window === 'undefined') return
  compactViewport = window.innerWidth <= 760 || window.innerHeight <= 640
  portraitMobile =
    window.innerWidth <= 760 && window.innerHeight > window.innerWidth
}

function playPortalSfx(
  id: SiteSfxId,
  options: { unlockFromGesture?: boolean } = {},
) {
  if (typeof window === 'undefined') return

  if (options.unlockFromGesture) {
    void siteSfxManager.unlockFromGesture().then(unlocked => {
      if (unlocked) siteSfxManager.play(id)
    })
    return
  }

  siteSfxManager.playIfUnlocked(id)
}

function playPortalDragSfx(options: { unlockFromGesture?: boolean } = {}) {
  if (typeof window === 'undefined') return

  const now = window.performance.now()
  if (now - lastPortalDragSfxAt < 420) return

  lastPortalDragSfxAt = now
  playPortalSfx('portal-drag', options)
}

function syncPortalHoverActive(nextActive: boolean) {
  if (portalHoverActive === nextActive) return

  portalHoverActive = nextActive
  if (nextActive) {
    playPortalSfx('portal-hover')
  }
}

function updateScrollDrivenWheel() {
  const wheel = clamp(virtualWheel, 0, maxWheel)
  const selectedIndex = wheel * homeIntroWheelToScreenRatio - introOffsetScreens
  visualSelectedIndex = getHomeIntroRestedScreenIndex(selectedIndex)
  revealProgress = clamp(wheel / carouselRevealWheelSpan, 0, 1)
  activeScreenIndex = clampHomeIntroScreenIndex(Math.round(selectedIndex))
  if (activeScreenIndex !== lastScreenSfxIndex && revealProgress > 0.08) {
    lastScreenSfxIndex = activeScreenIndex
    playPortalSfx('portal-cycle')
  }

  const phaseProgress =
    (selectedIndex -
      (homeIntroScreens.length - 1 + homeIntroFinalScreenGraceScreens)) /
    homeIntroStandardBannerPhaseScreens
  document.documentElement.classList.toggle(
    standardBannerPhaseClass,
    phaseProgress > 0.18,
  )
  syncPortalVisibility()

  // During the intro, advance the background transition alongside the logo reveal.
  const bannerIndex =
    selectedIndex < 1 ? Math.max(selectedIndex, revealProgress) : selectedIndex
  const banner = getHomeIntroBannerSyncEvent(bannerIndex)
  if (banner && banner.syncKey !== activeBannerSyncKey) {
    activeBannerSyncKey = banner.syncKey
    window.dispatchEvent(
      new CustomEvent(homePortalEvents.bannerSelectScene, {
        detail: banner.detail,
      }),
    )
  }
}

function runScrollDrivenWheelFrame(timestamp: number) {
  const delta = lastScrollFrameAt
    ? Math.min(0.05, (timestamp - lastScrollFrameAt) / 1000)
    : 1 / 60
  lastScrollFrameAt = timestamp

  if (Math.abs(wheelVelocity) > 0.001) {
    const nextWheel = clamp(virtualWheel + wheelVelocity * delta, 0, maxWheel)
    const hitScrollLimit =
      nextWheel === virtualWheel &&
      ((nextWheel <= 0 && wheelVelocity < 0) ||
        (nextWheel >= maxWheel && wheelVelocity > 0))

    virtualWheel = nextWheel
    wheelVelocity = hitScrollLimit
      ? 0
      : wheelVelocity * Math.exp(-wheelMomentumDecay * delta)
  }

  updateScrollDrivenWheel()

  if (Math.abs(wheelVelocity) > 0.001) {
    scrollFrame = window.requestAnimationFrame(runScrollDrivenWheelFrame)
  } else {
    scrollFrame = 0
    lastScrollFrameAt = 0
  }
}

function scheduleScrollDrivenWheel() {
  if (scrollFrame) return

  scrollFrame = window.requestAnimationFrame(runScrollDrivenWheelFrame)
}

function smoothWheelStep(
  delta: number,
  options: { unlockFromGesture?: boolean } = {},
) {
  const direction = Math.sign(delta)
  if (
    direction === 0 ||
    (direction > 0 && virtualWheel >= maxWheel) ||
    (direction < 0 && virtualWheel <= 0)
  ) {
    return false
  }

  wheelVelocity = clamp(
    wheelVelocity + delta * wheelMomentumDecay,
    -wheelMomentumMaxVelocity,
    wheelMomentumMaxVelocity,
  )
  playPortalDragSfx(options)
  scheduleScrollDrivenWheel()
  return true
}

function syncPointer(clientX: number, clientY: number) {
  const bounds = shell?.getBoundingClientRect()
  if (bounds?.width && bounds.height && !motionPreference.matches) {
    portalView = {
      x: clamp(((clientX - bounds.left) / bounds.width - 0.5) * 2, -1, 1),
      y: clamp(((clientY - bounds.top) / bounds.height - 0.5) * 2, -1, 1),
      yaw: inputActive
        ? clamp(
            portalView.yaw - (clientX - lastPointerX) / bounds.width,
            -0.2,
            0.2,
          )
        : portalView.yaw,
    }
  }
  lastPointerX = clientX
  syncPortalHoverActive(isPointerOverActiveScreen(clientX, clientY))
}

function applyDragDelta(
  clientX: number,
  clientY: number,
  inputMultiplier: number,
  wheelDistance: number,
) {
  syncPointer(clientX, clientY)

  if (!inputActive) return

  const deltaY = (clientY - lastPointerY) * inputMultiplier

  wheelVelocity = 0
  virtualWheel = clamp(
    virtualWheel - (deltaY / Math.max(wheelDistance, 1)) * 4.2,
    0,
    maxWheel,
  )
  scheduleScrollDrivenWheel()
  lastPointerY = clientY
}

function handlePointerDown(event: PointerEvent) {
  if (isPortalDemoActive()) return
  if (event.pointerType === 'touch' || isInteractiveTarget(event.target)) return
  if (!isShellVisible()) return
  if (!isInsideShell(event.clientX, event.clientY)) return

  inputActive = true
  wheelVelocity = 0
  activePointerId = event.pointerId
  lastPointerX = event.clientX
  lastPointerY = event.clientY
  pointerDownClientX = event.clientX
  pointerDownClientY = event.clientY
  pointerDragDistance = 0
  pointerDownStartedOnScreen = isPointerOverActiveScreen(
    event.clientX,
    event.clientY,
  )
  syncPortalHoverActive(pointerDownStartedOnScreen)
  playPortalDragSfx({ unlockFromGesture: true })

  try {
    shell?.setPointerCapture(event.pointerId)
  } catch {
    // Window-level listeners still keep drag input alive if capture is not available.
  }
}

function handlePointerMove(event: PointerEvent) {
  if (event.pointerType === 'touch') return
  if (
    inputActive &&
    activePointerId !== null &&
    event.pointerId !== activePointerId
  ) {
    return
  }

  const height = Math.max(shell?.clientHeight ?? window.innerHeight, 1)
  if (inputActive) {
    pointerDragDistance = Math.max(
      pointerDragDistance,
      Math.hypot(
        event.clientX - pointerDownClientX,
        event.clientY - pointerDownClientY,
      ),
    )
  }
  applyDragDelta(event.clientX, event.clientY, 1, height)
}

function navigateActiveScreen() {
  if (isPortalDemoActive()) return
  if (typeof window === 'undefined' || !activeScreen.href) return

  playPortalSfx('portal-activate')
  navigateWithMegamealTransition({
    href: activeScreen.href,
    type: 'portal-zoom',
    sourceRect: getPortalScreenTransitionRect(
      shell,
      activeScreenIndex - visualSelectedIndex,
      portalView,
    ),
    previewSrc: activeScreen.previewStillSrc ?? activeScreen.stillSrc,
  })
}

function handlePointerUp(event?: PointerEvent) {
  if (
    event &&
    activePointerId !== null &&
    event.pointerId !== activePointerId
  ) {
    return
  }

  if (activePointerId !== null) {
    try {
      shell?.releasePointerCapture(activePointerId)
    } catch {
      // Capture may already be released after browser-driven pointer cancellation.
    }
  }

  const shouldNavigate =
    !isPortalDemoActive() &&
    !!event &&
    pointerDownStartedOnScreen &&
    pointerDragDistance <= 8 &&
    isPointerOverActiveScreen(event.clientX, event.clientY)

  inputActive = false
  activePointerId = null
  pointerDownStartedOnScreen = false
  pointerDragDistance = 0

  if (shouldNavigate) {
    navigateActiveScreen()
  }
}

function getChangedTouch(event: TouchEvent) {
  return activeTouchId === null
    ? event.changedTouches[0]
    : Array.from(event.changedTouches).find(
        ({ identifier }) => identifier === activeTouchId,
      )
}

function bindActiveTouchListeners() {
  if (activeTouchListenersBound) return

  activeTouchListenersBound = true
  window.addEventListener('touchmove', handleTouchMove, { passive: false })
  window.addEventListener('touchend', handleTouchEnd, { passive: false })
  window.addEventListener('touchcancel', handleTouchEnd)
}

function unbindActiveTouchListeners() {
  if (!activeTouchListenersBound) return

  activeTouchListenersBound = false
  window.removeEventListener('touchmove', handleTouchMove)
  window.removeEventListener('touchend', handleTouchEnd)
  window.removeEventListener('touchcancel', handleTouchEnd)
}

function handleTouchStart(event: TouchEvent) {
  const isDemoOrStandardPhase =
    isPortalDemoActive() || isStandardBannerPhaseActive()
  if (!isDemoOrStandardPhase && isInteractiveTarget(event.target)) return
  if (!canControlPortal()) return

  const touch = event.changedTouches[0]
  if (!touch || !isInsideShell(touch.clientX, touch.clientY)) return

  activeTouchId = touch.identifier
  activePointerId = null
  inputActive = true
  wheelVelocity = 0
  lastPointerX = touch.clientX
  lastPointerY = touch.clientY
  pointerDownClientX = touch.clientX
  pointerDownClientY = touch.clientY
  pointerDragDistance = 0
  pointerDownStartedOnScreen = isPointerOverActiveScreen(
    touch.clientX,
    touch.clientY,
  )
  syncPortalHoverActive(pointerDownStartedOnScreen)
  playPortalDragSfx({ unlockFromGesture: true })
  bindActiveTouchListeners()
}

function handleTouchMove(event: TouchEvent) {
  const touch = getChangedTouch(event)
  if (!touch || activeTouchId === null) return

  event.preventDefault()
  pointerDragDistance = Math.max(
    pointerDragDistance,
    Math.hypot(
      touch.clientX - pointerDownClientX,
      touch.clientY - pointerDownClientY,
    ),
  )
  applyDragDelta(
    touch.clientX,
    touch.clientY,
    mobileTouchDragSensitivity,
    Math.max(220, Math.min(window.innerHeight * 0.46, 360)),
  )
}

function handleTouchEnd(event: TouchEvent) {
  const touch = getChangedTouch(event)
  if (!touch) return

  const shouldNavigate =
    !isPortalDemoActive() &&
    event.type === 'touchend' &&
    activeTouchId !== null &&
    pointerDownStartedOnScreen &&
    pointerDragDistance <= 8 &&
    isPointerOverActiveScreen(touch.clientX, touch.clientY)

  inputActive = false
  activeTouchId = null
  pointerDownStartedOnScreen = false
  pointerDragDistance = 0
  unbindActiveTouchListeners()

  if (shouldNavigate) {
    event.preventDefault()
    navigateActiveScreen()
  }
}

function handleWheel(event: WheelEvent) {
  const effectsVisible = isShellVisible()
  if (
    !shell ||
    !isShellInViewport() ||
    !isInsideShell(event.clientX, event.clientY)
  ) {
    return
  }
  event.preventDefault()
  const viewportHeight = Math.max(window.innerHeight, 1)
  const wheelDelta = (event.deltaY / viewportHeight) * mouseWheelSensitivity
  wheelVelocity = clamp(
    wheelVelocity + wheelDelta * mouseWheelMomentumImpulse,
    -mouseWheelMomentumMaxVelocity,
    mouseWheelMomentumMaxVelocity,
  )
  if (effectsVisible) {
    playPortalDragSfx()
  }
  scheduleScrollDrivenWheel()
}

function handleKeyboardScroll(event: KeyboardEvent) {
  if (
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    isInteractiveTarget(event.target) ||
    !canControlPortal()
  ) {
    return
  }

  const stepByKey: Record<string, number | undefined> = {
    ArrowDown: keyboardWheelStep,
    ArrowRight: keyboardWheelStep,
    PageDown: pageWheelStep,
    ' ': keyboardWheelStep,
    Spacebar: keyboardWheelStep,
    ArrowUp: -keyboardWheelStep,
    ArrowLeft: -keyboardWheelStep,
    PageUp: -pageWheelStep,
  }
  const step = stepByKey[event.key]
  if (step === undefined) return

  if (smoothWheelStep(step, { unlockFromGesture: true })) {
    event.preventDefault()
  }
}

function handlePortalAdvance(event: Event) {
  if (!canControlPortal()) return

  const detail =
    event instanceof CustomEvent
      ? (event.detail as PortalAdvanceDetail | null)
      : null
  const direction =
    detail?.direction && Number.isFinite(detail.direction)
      ? Math.sign(detail.direction)
      : 1
  const step =
    detail?.step && Number.isFinite(detail.step)
      ? Math.abs(detail.step)
      : keyboardWheelStep

  if (smoothWheelStep(step * direction)) {
    event.preventDefault()
  }
}

function handleResize() {
  syncViewportMode()
  syncPortalVisibility()
  syncPortalHoverActive(false)
  scheduleScrollDrivenWheel()
}

function handleArtworkSettled() {
  if (artworkSettled) return

  artworkSettled = true
  playPortalSfx('portal-reveal')
  document.documentElement.dataset.megamealPortalIntroReady = 'true'
  window.dispatchEvent(
    new CustomEvent<PortalIntroReadyDetail>(homePortalEvents.portalIntroReady, {
      detail: { phase: 'logo-settled' },
    }),
  )
}

onMount(() => {
  motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)')
  const resetPortalView = () => {
    if (motionPreference.matches) portalView = { x: 0, y: 0, yaw: 0 }
  }
  motionPreference.addEventListener('change', resetPortalView)
  syncViewportMode()
  updateScrollDrivenWheel()
  syncPortalVisibility()
  const portalVisibilityObserver =
    'IntersectionObserver' in window && shell
      ? new IntersectionObserver(syncPortalVisibility)
      : null
  portalVisibilityObserver?.observe(shell)

  window.addEventListener('pointerdown', handlePointerDown)
  window.addEventListener('pointermove', handlePointerMove)
  window.addEventListener('pointerup', handlePointerUp)
  window.addEventListener('pointercancel', handlePointerUp)
  window.addEventListener('touchstart', handleTouchStart, { passive: true })
  window.addEventListener('wheel', handleWheel, { passive: false })
  window.addEventListener('keydown', handleKeyboardScroll)
  window.addEventListener(homePortalEvents.portalAdvance, handlePortalAdvance)
  window.addEventListener('resize', handleResize)
  window.addEventListener('scroll', syncPortalVisibility, { passive: true })

  return () => {
    motionPreference.removeEventListener('change', resetPortalView)
    portalVisibilityObserver?.disconnect()
    window.removeEventListener('pointerdown', handlePointerDown)
    window.removeEventListener('pointermove', handlePointerMove)
    window.removeEventListener('pointerup', handlePointerUp)
    window.removeEventListener('pointercancel', handlePointerUp)
    window.removeEventListener('touchstart', handleTouchStart)
    unbindActiveTouchListeners()
    window.removeEventListener('wheel', handleWheel)
    window.removeEventListener('keydown', handleKeyboardScroll)
    window.removeEventListener(
      homePortalEvents.portalAdvance,
      handlePortalAdvance,
    )
    window.removeEventListener('resize', handleResize)
    window.removeEventListener('scroll', syncPortalVisibility)
    if (scrollFrame) {
      window.cancelAnimationFrame(scrollFrame)
      scrollFrame = 0
      lastScrollFrameAt = 0
    }
    document.documentElement.classList.remove(standardBannerPhaseClass)
    delete document.documentElement.dataset.megamealPortalIntroReady
  }
})
</script>

<div
  bind:this={shell}
  class="home-intro-environment"
  class:home-intro-environment--screen-hover={portalHoverActive}
  style={`--portal-reveal-progress: ${revealProgress}`}
>
	<HomeIntroSprites
    reveal={revealProgress}
    visible={portalEffectsVisible}
    selectedIndex={visualSelectedIndex}
    {activeScreenIndex}
    view={portalView}
    playPreview={portalHoverActive && !compactViewport}
    onSettled={handleArtworkSettled}
  />

	<div class="home-intro-copy home-intro-copy--status" aria-live="polite">
		<div class="home-intro-copy__label">{activeScreen.kicker}</div>
		<div class="home-intro-copy__stat">{activeScreen.stat}</div>
	</div>

	<aside class="home-intro-copy home-intro-copy--feature" aria-label={`Portal destination: ${activeScreen.title}`}>
		<div class="home-intro-copy__label">{activeScreen.kicker}</div>
		<h2>{activeScreen.title}</h2>
		<p>{activeScreen.description}</p>
		{#if activeScreen.href && activeScreen.ctaLabel}
			<a
				href={activeScreen.href}
				class="home-intro-copy__button"
				data-sfx-hover="portal-hover"
				data-sfx-click="portal-activate"
			>
				{activeScreen.ctaLabel}
			</a>
		{/if}
	</aside>
</div>
