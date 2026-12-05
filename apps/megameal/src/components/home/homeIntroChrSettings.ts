import { writable } from 'svelte/store'
import layout from './homeIntroSpriteLayout.json'

export const portalChrTileRows = layout.logoHeight / layout.particleSize

export type PortalChrFaultSettings = Readonly<{
  addressRows: number
  bitplaneRows: number
}>

export const defaultPortalChrFaultSettings: PortalChrFaultSettings = {
  addressRows: 3,
  bitplaneRows: 3,
}

export const portalChrFaultSettings = writable(defaultPortalChrFaultSettings)
