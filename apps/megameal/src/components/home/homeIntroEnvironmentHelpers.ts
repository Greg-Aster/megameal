import layout from './homeIntroSpriteLayout.json'

// Keep the carousel pitch from the original portal orbit, in radians per screen.
export const portalOrbitStep = 0.9
export type PortalView = { x: number; y: number; yaw: number }

export function clampValue(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function isPointInsideElement(
  element: HTMLElement | null,
  clientX: number,
  clientY: number,
): boolean {
  if (!element) return false
  const bounds = element.getBoundingClientRect()
  return (
    clientX >= bounds.left &&
    clientX <= bounds.right &&
    clientY >= bounds.top &&
    clientY <= bounds.bottom
  )
}

// The canvas and pointer hit testing use the same screen projection.
export function getPortalScreenRect(
  width: number,
  height: number,
  offset: number,
  view: PortalView,
) {
  if (Math.abs(offset) > 2.8) return null
  const portrait = width < height
  const angle = offset * portalOrbitStep + view.yaw
  const side = Math.sin(angle)
  const depth = Math.cos(angle)
  const perspective = 0.72 + (depth + 1) * 0.14
  const baseWidth =
    Math.min(width * (portrait ? 0.64 : 0.56), height * 0.87) * perspective
  const screenWidth = baseWidth * (0.27 + 0.73 * Math.abs(depth))
  const screenHeight =
    baseWidth *
    (portrait
      ? layout.screen.width / layout.screen.height
      : layout.screen.height / layout.screen.width)
  return {
    x:
      width * (0.5 + side * (portrait ? 0.28 : 0.32) + view.x * 0.025) -
      screenWidth / 2,
    y:
      height * (0.48 + offset * 0.28 * perspective - view.y * 0.025) -
      screenHeight / 2,
    width: screenWidth,
    height: screenHeight,
    depth,
    skew: side * 0.14,
    portrait,
  }
}

export function getPortalScreenTransitionRect(
  shell: HTMLElement | null,
  offset: number,
  view: PortalView,
): DOMRect | null {
  if (!shell) return null
  const bounds = shell.getBoundingClientRect()
  const rect = getPortalScreenRect(bounds.width, bounds.height, offset, view)
  if (!rect || rect.depth <= 0) return null
  const skewExtent = Math.abs(rect.skew) * rect.width
  return new DOMRect(
    bounds.left + rect.x,
    bounds.top + rect.y - skewExtent / 2,
    rect.width,
    rect.height + skewExtent,
  )
}

export function isElementInViewport(element: HTMLElement | null): boolean {
  if (!element) return false
  const bounds = element.getBoundingClientRect()
  return (
    bounds.bottom > 0 &&
    bounds.top < window.innerHeight &&
    bounds.right > 0 &&
    bounds.left < window.innerWidth
  )
}

export function isPortalInteractiveTarget(
  eventTarget: EventTarget | null,
): boolean {
  return (
    eventTarget instanceof Element &&
    !!eventTarget.closest(
      'a, button, input, textarea, select, [role="button"], [data-portal-demo-player]',
    )
  )
}
