export const APP_THEME = import.meta.env.VITE_APP_THEME === 'azul' ? 'azul' : 'vino'

const previewAzul =
  typeof window !== 'undefined' &&
  Boolean(import.meta.env.DEV) &&
  new URLSearchParams(window.location.search).get('theme') === 'azul'

export const ENABLE_EMS =
  import.meta.env.VITE_ENABLE_EMS !== '0' && APP_THEME !== 'azul' && !previewAzul

export const APP_VERSION = String(import.meta.env.VITE_APP_VERSION || '1.1.2')

export const BRAND_HEX = APP_THEME === 'azul' ? '164A86' : '671223'

export const TRIM_HEX = APP_THEME === 'azul' ? '3D7EB5' : 'C0B07D'
