import { useEffect, useMemo, useRef, useState } from 'react'
import gobiernoLogo from './assets/GOBIERNO.jpg'
import loginIcon from './assets/login.svg'
import { formatFechaHoy, useInternetMexicoTime } from './internetTime.js'
import {
  createNextAeronaveId,
  getActiveAeronaveEntry,
  getComponentesInstaladosPorMatricula,
  loadAeronavesCatalog,
  saveAeronavesCatalog,
  upsertActiveAeronave,
} from './aeronavesStorage.js'
import './main1.css'
import './Aeronaves.css'

const EMPTY_AERONAVE = {
  matricula: '',
  modelo: '',
  fabricante: '',
  numeroSerie: '',
  horasTotales: '',
  estado: 'Operativa',
  notas: '',
}

const ESTADOS_AERONAVE = ['Operativa', 'Mantenimiento', 'Fuera de servicio']

const getEstadoClass = (estado) => {
  if (estado === 'Cuarentena') return ' estado-cuarentena'
  if (estado === 'Inspección') return ' estado-inspeccion'
  if (estado === 'Uso') return ' estado-uso'
  if (estado === 'Crítico') return ' estado-critico'
  if (estado === 'Almacenaje') return ' estado-almacenaje'
  if (estado === 'Sospechoso de estado' || estado === 'Sospechoso') return ' estado-sospechoso'
  return ''
}

const getAeronaveEstadoClass = (estado) => {
  if (estado === 'Operativa') return ' estado-uso'
  if (estado === 'Mantenimiento') return ' estado-inspeccion'
  if (estado === 'Fuera de servicio') return ' estado-critico'
  return ''
}

const loadData = () => {
  const catalog = loadAeronavesCatalog()
  const active = getActiveAeronaveEntry(catalog, EMPTY_AERONAVE)
  return {
    activeId: active.activeId,
    aeronave: active.aeronave,
  }
}

const formatAeronaveLabel = (entry) => {
  const matricula = String(entry.aeronave?.matricula ?? '').trim()
  const modelo = String(entry.aeronave?.modelo ?? '').trim()
  if (matricula && modelo) return `${matricula} · ${modelo}`
  return matricula || `Aeronave #${entry.id}`
}

export default function Aeronaves({ onBack, onLogout }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [savedAt, setSavedAt] = useState('')
  const menuRef = useRef(null)
  const mexicoNow = useInternetMexicoTime()
  const initial = loadData()
  const [activeId, setActiveId] = useState(initial.activeId)
  const [aeronave, setAeronave] = useState(initial.aeronave)
  const [infoMinimized, setInfoMinimized] = useState(false)
  const [componentesInstalados, setComponentesInstalados] = useState(() =>
    getComponentesInstaladosPorMatricula(initial.aeronave.matricula)
  )

  const aeronavesGuardadas = useMemo(() => {
    const { aeronaves } = loadAeronavesCatalog()
    return aeronaves.filter((entry) => String(entry.aeronave?.matricula ?? '').trim())
  }, [savedAt, activeId, aeronave.matricula])

  const selectorValue = aeronavesGuardadas.some((entry) => entry.id === activeId)
    ? String(activeId)
    : ''

  const refreshComponentesInstalados = (matricula) => {
    setComponentesInstalados(getComponentesInstaladosPorMatricula(matricula))
  }

  useEffect(() => {
    refreshComponentesInstalados(aeronave.matricula)
  }, [aeronave.matricula, savedAt])

  useEffect(() => {
    const handleFocus = () => refreshComponentesInstalados(aeronave.matricula)
    window.addEventListener('focus', handleFocus)
    return () => window.removeEventListener('focus', handleFocus)
  }, [aeronave.matricula])

  useEffect(() => {
    if (!menuOpen) return undefined

    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [menuOpen])

  const updateAeronave = (field, value) => {
    setAeronave((prev) => ({ ...prev, [field]: value }))
  }

  const persistCurrentIfNeeded = (catalog) => {
    if (!String(aeronave.matricula ?? '').trim()) return catalog
    return upsertActiveAeronave(catalog, activeId, aeronave, [], EMPTY_AERONAVE)
  }

  const handleSave = () => {
    if (!String(aeronave.matricula ?? '').trim()) return

    const catalog = loadAeronavesCatalog()
    const nextCatalog = upsertActiveAeronave(
      catalog,
      activeId,
      aeronave,
      [],
      EMPTY_AERONAVE
    )
    saveAeronavesCatalog(nextCatalog)
    setActiveId(nextCatalog.activeId)
    setSavedAt(new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }))
    refreshComponentesInstalados(aeronave.matricula)
  }

  const handleAddAeronave = () => {
    const catalog = loadAeronavesCatalog()
    const savedCatalog = persistCurrentIfNeeded(catalog)
    const nextId = createNextAeronaveId(savedCatalog.aeronaves)
    const nextCatalog = { ...savedCatalog, activeId: nextId }
    saveAeronavesCatalog(nextCatalog)
    setActiveId(nextId)
    setAeronave({ ...EMPTY_AERONAVE })
    setComponentesInstalados([])
    setSavedAt('')
    setInfoMinimized(false)
  }

  const handleSelectAeronave = (value) => {
    if (value === 'new') {
      handleAddAeronave()
      return
    }

    const nextId = Number(value)
    if (!nextId) return

    const catalog = loadAeronavesCatalog()
    const savedCatalog = persistCurrentIfNeeded(catalog)
    const entry = savedCatalog.aeronaves.find((item) => item.id === nextId)
    if (!entry) return

    const nextCatalog = { ...savedCatalog, activeId: entry.id }
    saveAeronavesCatalog(nextCatalog)
    setActiveId(entry.id)
    setAeronave({ ...EMPTY_AERONAVE, ...entry.aeronave })
    setComponentesInstalados(getComponentesInstaladosPorMatricula(entry.aeronave.matricula))
    setSavedAt('')
  }

  const matriculaGuardada = String(aeronave.matricula ?? '').trim()
  const hasUnsavedDraft = !matriculaGuardada

  return (
    <div className="main1-page aeronaves-page">
      <header>
        <h1 className="header-page-title">Aeronaves</h1>
        <div className="header-menu" ref={menuRef}>
          <button
            type="button"
            className="header-btn"
            onClick={() => setMenuOpen((open) => !open)}
            aria-label="Menú"
            aria-expanded={menuOpen}
          >
            <img src={loginIcon} alt="" />
          </button>
          {menuOpen ? (
            <div className="header-popup">
              <p className="header-popup-title">Menú</p>
              <ul>
                {onLogout ? (
                  <li
                    onClick={() => {
                      setMenuOpen(false)
                      onLogout()
                    }}
                  >
                    Cerrar sesión
                  </li>
                ) : null}
              </ul>
            </div>
          ) : null}
        </div>
        <img className="gobierno-logo" src={gobiernoLogo} alt="Gobierno" />
      </header>

      <main className="dashboard aeronaves-dashboard">
        <div className="dashboard-content aeronaves-dashboard-content">
          <div className="dashboard-toolbar aeronaves-toolbar">
            <div className="dashboard-toolbar-left aeronaves-toolbar-left">
              <div className="fecha-hoy-box aeronaves-selector-box">
                <span>Aeronave activa</span>
                <select
                  className="aeronaves-selector"
                  value={selectorValue}
                  onChange={(e) => handleSelectAeronave(e.target.value)}
                  aria-label="Seleccionar aeronave"
                >
                  {hasUnsavedDraft ? (
                    <option value="">Nueva (sin guardar)</option>
                  ) : null}
                  {aeronavesGuardadas.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {formatAeronaveLabel(entry)}
                    </option>
                  ))}
                  <option value="new">+ Nueva aeronave</option>
                </select>
              </div>
              <div className="fecha-hoy-box">
                <span>Hoy México</span>
                <strong>{formatFechaHoy(mexicoNow)}</strong>
              </div>
              {savedAt ? (
                <div className="fecha-hoy-box aeronaves-saved-box">
                  <span>Último guardado</span>
                  <strong>{savedAt}</strong>
                </div>
              ) : null}
            </div>
            <div className="admin-actions aeronaves-toolbar-actions">
              {onBack ? (
                <button type="button" className="admin-action-box" onClick={onBack}>
                  Piezas
                </button>
              ) : null}
              <button type="button" className="admin-action-box" onClick={handleAddAeronave}>
                Agregar
              </button>
              <button
                type="button"
                className="admin-action-box active aeronaves-save-btn"
                onClick={handleSave}
                disabled={!matriculaGuardada}
              >
                Guardar
              </button>
            </div>
          </div>

          <div className="aeronaves-panels">
            <section className={`aeronaves-panel aeronaves-panel-info${infoMinimized ? ' minimized' : ''}`}>
              <div className="aeronaves-panel-info-head">
                <div className="aeronaves-panel-info-title-wrap">
                  <h2>Información de la aeronave</h2>
                  {infoMinimized && matriculaGuardada ? (
                    <span className="aeronaves-panel-matricula">{aeronave.matricula}</span>
                  ) : null}
                </div>
                <button
                  type="button"
                  className="dashboard-panel-toggle aeronaves-panel-toggle"
                  onClick={() => setInfoMinimized((open) => !open)}
                  aria-expanded={!infoMinimized}
                  aria-label={infoMinimized ? 'Mostrar información de la aeronave' : 'Minimizar información de la aeronave'}
                >
                  {infoMinimized ? 'Mostrar' : 'Minimizar'}
                </button>
              </div>

              {infoMinimized ? (
                <div className="aeronaves-summary-chips" aria-label="Resumen de la aeronave">
                  {matriculaGuardada ? (
                    <>
                      {aeronave.modelo ? <span className="aeronaves-chip">{aeronave.modelo}</span> : null}
                      {aeronave.fabricante ? <span className="aeronaves-chip">{aeronave.fabricante}</span> : null}
                      {aeronave.horasTotales ? (
                        <span className="aeronaves-chip">{aeronave.horasTotales} h</span>
                      ) : null}
                      <span className={`aeronaves-chip aeronaves-chip-estado dashboard-panel-estado${getAeronaveEstadoClass(aeronave.estado)}`}>
                        {aeronave.estado}
                      </span>
                      <span className="aeronaves-chip aeronaves-chip-count">
                        {componentesInstalados.length} componente{componentesInstalados.length === 1 ? '' : 's'}
                      </span>
                    </>
                  ) : (
                    <span className="aeronaves-chip aeronaves-chip-muted">Completa la matrícula y guarda</span>
                  )}
                </div>
              ) : (
                <form
                  className="aeronaves-form"
                  onSubmit={(e) => {
                    e.preventDefault()
                    handleSave()
                  }}
                >
                  <label className="aeronaves-form-highlight">
                    Matrícula
                    <input
                      type="text"
                      value={aeronave.matricula}
                      onChange={(e) => updateAeronave('matricula', e.target.value)}
                      placeholder="Ej. XA-HEL1"
                      required
                      aria-required="true"
                    />
                  </label>
                  <label>
                    Modelo
                    <input
                      type="text"
                      value={aeronave.modelo}
                      onChange={(e) => updateAeronave('modelo', e.target.value)}
                      placeholder="Ej. AW139"
                    />
                  </label>
                  <label>
                    Fabricante
                    <input
                      type="text"
                      value={aeronave.fabricante}
                      onChange={(e) => updateAeronave('fabricante', e.target.value)}
                      placeholder="Ej. Leonardo"
                    />
                  </label>
                  <label>
                    N/S
                    <input
                      type="text"
                      value={aeronave.numeroSerie}
                      onChange={(e) => updateAeronave('numeroSerie', e.target.value)}
                      placeholder="Número de serie"
                    />
                  </label>
                  <label>
                    Horas totales
                    <input
                      type="text"
                      inputMode="numeric"
                      value={aeronave.horasTotales}
                      onChange={(e) => updateAeronave('horasTotales', e.target.value)}
                      placeholder="0"
                    />
                  </label>
                  <label>
                    Estado
                    <select
                      className={`aeronaves-estado-select${getAeronaveEstadoClass(aeronave.estado)}`}
                      value={aeronave.estado}
                      onChange={(e) => updateAeronave('estado', e.target.value)}
                    >
                      {ESTADOS_AERONAVE.map((estado) => (
                        <option key={estado} value={estado}>
                          {estado}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="aeronaves-form-full">
                    Notas
                    <textarea
                      value={aeronave.notas}
                      onChange={(e) => updateAeronave('notas', e.target.value)}
                      placeholder="Observaciones de la aeronave"
                      rows={3}
                    />
                  </label>
                </form>
              )}
            </section>

            <section className="aeronaves-panel aeronaves-panel-componentes">
              <div className="aeronaves-panel-head">
                <div className="aeronaves-panel-head-main">
                  <h2>Componentes instalados</h2>
                  <span className="aeronaves-count-badge">{componentesInstalados.length}</span>
                </div>
                <span className="aeronaves-panel-subtitle">
                  {matriculaGuardada
                    ? `Piezas asignadas a ${aeronave.matricula}`
                    : 'Indica la matrícula de la aeronave'}
                </span>
              </div>

              <div className="aeronaves-componentes-form">
                <div className="aeronaves-componentes-head aeronaves-componentes-head-instalados">
                  <span>Componente</span>
                  <span>Estado</span>
                  <span>N/P</span>
                  <span>N/S</span>
                  <span>Horas</span>
                </div>

                <div className="aeronaves-componentes-list">
                  {componentesInstalados.length === 0 ? (
                    <div className="aeronaves-componentes-empty">
                      <p>
                        {matriculaGuardada
                          ? 'Sin piezas asignadas a esta matrícula'
                          : 'Guarda la matrícula para ver componentes instalados'}
                      </p>
                      {matriculaGuardada ? (
                        <p className="aeronaves-empty-hint">
                          Asigna piezas desde el panel lateral en Piezas → Aeronave instalada
                        </p>
                      ) : null}
                    </div>
                  ) : (
                    componentesInstalados.map((row) => (
                      <div key={row.piezaId} className="aeronaves-componente-row aeronaves-componente-row-readonly">
                        <span className="aeronaves-componente-nombre">{row.componente || '—'}</span>
                        <span className={`dashboard-cell estado-col${getEstadoClass(row.estado)}`}>
                          {row.estado || '—'}
                        </span>
                        <span>{row.np || '—'}</span>
                        <span>{row.ns || '—'}</span>
                        <span className="aeronaves-componente-horas">{row.horas || '—'}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  )
}
