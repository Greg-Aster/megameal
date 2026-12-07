import { siteConfig } from '@/config/config.ts'
import { AUTO_MODE, DARK_MODE, LIGHT_MODE } from '@/constants/constants'
import type { LIGHT_DARK_MODE } from '@/types/config'

export function getDefaultHue(fallback = 250): number {
  if (typeof document === 'undefined') return fallback
  const configCarrier = document.getElementById('config-carrier')
  return Number.parseInt(configCarrier?.dataset.hue || String(fallback), 10)
}

export function getHue(): number {
  if (typeof localStorage === 'undefined') return getDefaultHue()
  const stored = localStorage.getItem('hue')
  return stored ? Number.parseInt(stored, 10) : getDefaultHue()
}

export function setHue(hue: number): void {
  if (typeof localStorage === 'undefined') return
  localStorage.setItem('hue', String(hue))
  const r = document.querySelector(':root') as HTMLElement | null
  if (!r) return
  r.style.setProperty('--hue', String(hue))
}

export function applyThemeToDocument(theme: LIGHT_DARK_MODE) {
  if (typeof document === 'undefined') return

  switch (theme) {
    case LIGHT_MODE:
      document.documentElement.classList.remove('dark')
      break
    case DARK_MODE:
      document.documentElement.classList.add('dark')
      break
    case AUTO_MODE:
      if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
        document.documentElement.classList.add('dark')
      } else {
        document.documentElement.classList.remove('dark')
      }
      break
  }
}

export function setTheme(theme: LIGHT_DARK_MODE): void {
  if (typeof localStorage === 'undefined') return
  localStorage.setItem('theme', theme)
  applyThemeToDocument(theme)
}

export function getStoredTheme(): LIGHT_DARK_MODE {
  if (typeof localStorage === 'undefined') return siteConfig.defaultTheme
  const stored = localStorage.getItem('theme') as LIGHT_DARK_MODE | null
  return stored || siteConfig.defaultTheme
}
