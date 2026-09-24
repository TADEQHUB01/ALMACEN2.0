import { useEffect, useState } from 'react'
import Login from './Login.jsx'
import Main1 from './main1.jsx'
import Main2 from './main2.jsx'
import Main3 from './main3.jsx'
import Stock from './stock.jsx'
import Ordenes from './ordenes.jsx'
import Entradas from './entradas.jsx'
import Consumibles from './consumibles.jsx'
import Aeronaves from './Aeronaves.jsx'
import Empleados from './empleados.jsx'
import Meds from './meds.jsx'
import {
  canAccessEntradas,
  canAccessPerfil,
  getPerfilMenuLabel,
  loadSession,
  saveSession,
  touchLogin,
  touchLogout,
} from './perfilStorage.js'
import { checkLicenseNow, LICENSE } from './licencia.js'
import { checkInternetTimeLock } from './internetTime.js'
import { ENABLE_EMS } from './appConfig.js'
import './licencia.css'

const ENTRADAS_BACK_LABELS = {
  main3: 'Compras',
  stock: 'Stock',
  ordenes: 'Órdenes',
  empleados: 'Perfil',
}

function LicenseExpiredScreen() {
  return (
    <div className="license-expired-page">
      <div className="license-expired-card">
        <h1>Licencia demo vencida</h1>
        <p>AviaMint dejó de funcionar el {LICENSE.label}.</p>
      </div>
    </div>
  )
}

function TimeSyncLockedScreen() {
  return (
    <div className="license-expired-page">
      <div className="license-expired-card">
        <h1>Hora no validada</h1>
        <p>
          AviaMint se bloqueó porque pasaron más de 8 horas sin comprobar la hora
          local con internet. Conéctate a internet y vuelve a abrir la aplicación.
        </p>
      </div>
    </div>
  )
}

function App() {
  const [licenseStatus, setLicenseStatus] = useState('checking')
  const [timeLocked, setTimeLocked] = useState(false)
  const [page, setPage] = useState(null)
  const [demoNoticeOpen, setDemoNoticeOpen] = useState(true)
  const [session, setSession] = useState(() => loadSession())
  const perfilAllowed = canAccessPerfil(session.username)
  const entradasAllowed = canAccessEntradas(session.username)
  const perfilMenuLabel = getPerfilMenuLabel(session.username)

  useEffect(() => {
    let cancelled = false
    const verify = async () => {
      const locked = await checkInternetTimeLock()
      const result = await checkLicenseNow()
      if (cancelled) return
      setTimeLocked(locked)
      setLicenseStatus(result.expired ? 'expired' : 'ok')
    }
    void verify()
    const timer = window.setInterval(() => {
      void verify()
    }, 30_000)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [])

  const handleLogin = ({ page: nextPage, username }) => {
    if (licenseStatus === 'expired' || timeLocked) return
    if (!ENABLE_EMS && (username === 'user3' || nextPage === 'meds')) return
    touchLogin(username)
    const nextSession = { username, returnPage: nextPage }
    saveSession(nextSession)
    setSession(nextSession)
    setPage(nextPage)
    setDemoNoticeOpen(true)
  }

  const handleLogout = () => {
    if (session.username) touchLogout(session.username)
    setPage(null)
    setDemoNoticeOpen(true)
  }

  const openPerfil = () => {
    if (!perfilAllowed) return
    if (page && page !== 'empleados') {
      const nextSession = { ...session, returnPage: page }
      saveSession(nextSession)
      setSession(nextSession)
    }
    setPage('empleados')
  }

  const openEntradas = () => {
    if (!entradasAllowed) return
    if (page && page !== 'entradas') {
      const nextSession = { ...session, returnPage: page }
      saveSession(nextSession)
      setSession(nextSession)
    }
    setPage('entradas')
  }

  const withDemoBanner = (node) => (
    <>
      {demoNoticeOpen ? <DemoNotice onClose={() => setDemoNoticeOpen(false)} /> : null}
      {node}
    </>
  )

  if (licenseStatus === 'checking') {
    return null
  }

  if (licenseStatus === 'expired') {
    return <LicenseExpiredScreen />
  }

  if (timeLocked) {
    return <TimeSyncLockedScreen />
  }

  if (!page || (!ENABLE_EMS && (page === 'meds' || session.username === 'user3'))) {
    return <Login onLogin={handleLogin} />
  }

  if (page === 'empleados' && !perfilAllowed) {
    return <Login onLogin={handleLogin} />
  }

  if (page === 'empleados') {
    return withDemoBanner(
      <Empleados
        username={session.username}
        onLogout={handleLogout}
        onBack={() => setPage(session.returnPage || 'main1')}
        onOpenEntradas={entradasAllowed ? openEntradas : undefined}
      />
    )
  }

  if (page === 'main1') {
    return withDemoBanner(
      <Main1
        username={session.username}
        onLogout={handleLogout}
        onOpenEntradas={entradasAllowed ? openEntradas : undefined}
        onOpenConsumibles={() => setPage('consumibles')}
        onOpenAeronaves={() => setPage('aeronaves')}
        onOpenPerfil={openPerfil}
        perfilMenuLabel={perfilMenuLabel}
      />
    )
  }

  if (page === 'consumibles') {
    return withDemoBanner(
      <Consumibles
        username={session.username}
        onLogout={handleLogout}
        onBack={() => setPage('main1')}
        onOpenAeronaves={() => setPage('aeronaves')}
        onOpenPerfil={openPerfil}
        perfilMenuLabel={perfilMenuLabel}
      />
    )
  }

  if (page === 'aeronaves') {
    return withDemoBanner(
      <Aeronaves
        username={session.username}
        onLogout={handleLogout}
        onBack={() => setPage('main1')}
        onOpenPerfil={openPerfil}
        perfilMenuLabel={perfilMenuLabel}
        onOpenEntradas={entradasAllowed ? openEntradas : undefined}
      />
    )
  }

  if (page === 'meds' && ENABLE_EMS) {
    return withDemoBanner(
      <Meds
        username={session.username}
        onLogout={handleLogout}
        onOpenPerfil={openPerfil}
        perfilMenuLabel={perfilMenuLabel}
      />
    )
  }

  if (page === 'main2') {
    return withDemoBanner(
      <Main2
        username={session.username}
        onLogout={handleLogout}
        onOpenEntradas={entradasAllowed ? openEntradas : undefined}
        onOpenPerfil={openPerfil}
        perfilMenuLabel={perfilMenuLabel}
      />
    )
  }

  if (page === 'main3') {
    return withDemoBanner(
      <Main3
        username={session.username}
        onLogout={handleLogout}
        onOpenStock={() => setPage('stock')}
        onOpenOrdenes={() => setPage('ordenes')}
        onOpenEntradas={entradasAllowed ? openEntradas : undefined}
        onOpenPerfil={openPerfil}
        perfilMenuLabel={perfilMenuLabel}
      />
    )
  }

  if (page === 'stock') {
    return withDemoBanner(
      <Stock
        username={session.username}
        onLogout={handleLogout}
        onBack={() => setPage('main3')}
        onOpenOrdenes={() => setPage('ordenes')}
        onOpenEntradas={entradasAllowed ? openEntradas : undefined}
        onOpenPerfil={openPerfil}
        perfilMenuLabel={perfilMenuLabel}
      />
    )
  }

  if (page === 'ordenes') {
    return withDemoBanner(
      <Ordenes
        username={session.username}
        onLogout={handleLogout}
        onBack={() => setPage('main3')}
        onOpenStock={() => setPage('stock')}
        onOpenEntradas={entradasAllowed ? openEntradas : undefined}
        onOpenPerfil={openPerfil}
        perfilMenuLabel={perfilMenuLabel}
      />
    )
  }

  if (page === 'entradas' && !entradasAllowed) {
    return <Login onLogin={handleLogin} />
  }

  if (page === 'entradas') {
    const returnPage = session.returnPage || 'main3'
    return withDemoBanner(
      <Entradas
        username={session.username}
        onLogout={handleLogout}
        onBack={() => setPage(returnPage)}
        backLabel={ENTRADAS_BACK_LABELS[returnPage] || 'Compras'}
        onOpenPerfil={openPerfil}
        perfilMenuLabel={perfilMenuLabel}
      />
    )
  }

  return <Login onLogin={handleLogin} />
}

function DemoNotice({ onClose }) {
  return (
    <div className="demo-notice-overlay">
      <div className="demo-notice-card" role="dialog" aria-labelledby="demo-notice-title" aria-modal="true">
        <h2 id="demo-notice-title">Versión demo</h2>
        <p>Esta es una versión de demostración. Se vence el 01/10/2026.</p>
        <button type="button" onClick={onClose}>
          Entendido
        </button>
      </div>
    </div>
  )
}

export default App
