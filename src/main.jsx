import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { APP_THEME, APP_VERSION, BRAND_HEX } from './appConfig.js'
import './theme.css'
import './index.css'
import './responsive.css'
import App from './App.jsx'

const previewTheme = import.meta.env.DEV
  ? new URLSearchParams(window.location.search).get('theme')
  : null
const activeTheme = previewTheme === 'azul' || previewTheme === 'vino' ? previewTheme : APP_THEME
document.documentElement.dataset.theme = activeTheme
document.title =
  activeTheme === 'azul'
    ? `AviaMint ${APP_VERSION} Azul`
    : `AviaMint ${APP_VERSION}`
const themeMeta = document.querySelector('meta[name="theme-color"]')
if (themeMeta) {
  themeMeta.setAttribute('content', activeTheme === 'azul' ? '#164A86' : `#${BRAND_HEX}`)
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
