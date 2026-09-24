import { useEffect, useRef, useState } from 'react'
import aviaMintLogo from './assets/aviamint-logo.png'
import loginIcon from './assets/login.svg'
import lupaIcon from './assets/Lupasvg.svg'
import { responsableOptions } from './responsables.js'
import { ensureInternetDate, formatFechaHoy, stampMexico, useInternetMexicoTime } from './internetTime.js'
import { fetchComponentes } from './componentesApi.js'
import { fetchEntradas, saveEntradas } from './entradasApi.js'
import { NOTIF_TIPOS, postNotificacion } from './notificacionesApi.js'
import { HeaderPerfilMenuItem } from './perfil.jsx'
import './main1.css'
import './entradas.css'

const GRID_HEADERS = [
  'ID',
  'Componente',
  'Ingreso',
  'Salida',
  'Reingreso',
  'Responsable',
  'N/P',
  'N/S',
]
const FIELD_COUNT = 4
const COMPONENTE_FIELD_INDEX = 0
const RESPONSABLE_FIELD_INDEX = 1
const N_P_FIELD_INDEX = 2
const N_S_FIELD_INDEX = 3
const ROWS_PER_PAGE = 16
const STORAGE_KEY = 'almacen2-entradas'
const PIEZA_COMPONENTE_INDEX = 1
const PIEZA_NS_INDEX = 4
const PIEZA_RESPONSABLE_INDEX = 6
const PIEZA_NP_INDEX = 7

const padFields = (fields) =>
  Array.from({ length: FIELD_COUNT }, (_, index) => fields?.[index] ?? '')

const migrateFields = (fields) => {
  const raw = Array.isArray(fields) ? fields : []
  if (raw.length >= 7) {
    return padFields([raw[1], raw[4], raw[5], raw[6]])
  }
  return padFields(raw)
}

const getRowField = (row, index) => row.fields?.[index] ?? ''

const formatStamp = (fecha, hora) => {
  const time = String(hora ?? '').trim()
  const day = String(fecha ?? '').trim()
  if (!time && !day) return '—'
  if (time && day) return `${day} ${time}`
  return time || day
}

const hasValue = (value) => Boolean(String(value ?? '').trim())

const getEstadoMovimiento = (row) => {
  if (hasValue(row.horaRegreso)) return 'Reingreso'
  if (hasValue(row.horaSalida)) return 'Salida'
  if (hasValue(row.horaIngreso)) return 'Ingreso'
  return ''
}

const getMovimientoClass = (estado) => {
  if (estado === 'Ingreso' || estado === 'Reingreso') return ' estado-uso'
  if (estado === 'Salida') return ' estado-critico'
  return ''
}

const normalizeMemoria = (row) => ({
  horaIngreso: String(row.horaIngreso ?? '').trim(),
  fechaIngreso: String(row.fechaIngreso ?? '').trim(),
  horaSalida: String(row.horaSalida ?? '').trim(),
  fechaSalida: String(row.fechaSalida ?? '').trim(),
  horaRegreso: String(row.horaRegreso ?? '').trim(),
  fechaRegreso: String(row.fechaRegreso ?? '').trim(),
})

const INITIAL_ROWS = []

const isEmptyEntradaRow = (row) => {
  const fields = migrateFields(row?.fields)
  const componente = String(fields[COMPONENTE_FIELD_INDEX] ?? '').trim()
  const hasMovimiento =
    hasValue(row?.horaIngreso) ||
    hasValue(row?.horaSalida) ||
    hasValue(row?.horaRegreso) ||
    hasValue(row?.fechaIngreso) ||
    hasValue(row?.fechaSalida) ||
    hasValue(row?.fechaRegreso)
  return !componente && !String(row?.descripcion ?? '').trim() && !hasMovimiento
}

const normalizeEntradaRow = (row) => ({
  id: Number(row.id),
  piezaId: Number(row.piezaId ?? row.pieza_id) || null,
  descripcion: row.descripcion ?? '',
  fields: migrateFields(row.fields),
  ...normalizeMemoria(row),
})

const getPiezaField = (pieza, index) => pieza?.fields?.[index] ?? ''

const piezaToEntradaRow = (pieza) => ({
  id: Number(pieza.id),
  piezaId: Number(pieza.id),
  descripcion: pieza.descripcion ?? '',
  fields: padFields([
    getPiezaField(pieza, PIEZA_COMPONENTE_INDEX),
    getPiezaField(pieza, PIEZA_RESPONSABLE_INDEX),
    getPiezaField(pieza, PIEZA_NP_INDEX),
    getPiezaField(pieza, PIEZA_NS_INDEX),
  ]),
  horaIngreso: '',
  fechaIngreso: '',
  horaSalida: '',
  fechaSalida: '',
  horaRegreso: '',
  fechaRegreso: '',
  virtual: true,
})

const buildDisplayRows = (movimientos, piezas) => {
  const saved = movimientos.map(normalizeEntradaRow)
  const usedPiezas = new Set(
    saved.map((row) => Number(row.piezaId)).filter((id) => Number.isFinite(id) && id > 0)
  )
  const extras = piezas
    .filter((pieza) => !usedPiezas.has(Number(pieza.id)))
    .map(piezaToEntradaRow)
  return [...saved, ...extras].sort((left, right) => {
    const nameA = getRowField(left, COMPONENTE_FIELD_INDEX).toLowerCase()
    const nameB = getRowField(right, COMPONENTE_FIELD_INDEX).toLowerCase()
    if (nameA && nameB && nameA !== nameB) return nameA.localeCompare(nameB, 'es')
    return Number(left.id) - Number(right.id)
  })
}

const rowsForPersist = (rows) =>
  rows
    .filter((row) => !row.virtual && !isEmptyEntradaRow(row))
    .map((row) => {
      const { virtual, ...rest } = row
      return rest
    })

const loadStoredRows = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return INITIAL_ROWS
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed) || parsed.length === 0) return INITIAL_ROWS
    return parsed.map(normalizeEntradaRow).filter((row) => !isEmptyEntradaRow(row))
  } catch {
    return INITIAL_ROWS
  }
}

const canApplyIngreso = (row) =>
  Boolean(row) && !hasValue(row.horaIngreso) && Boolean(getRowField(row, COMPONENTE_FIELD_INDEX).trim())

const canApplySalida = (row) =>
  Boolean(row) && hasValue(row.horaIngreso) && !hasValue(row.horaSalida)

const canApplyReingreso = (row) =>
  Boolean(row) && hasValue(row.horaSalida) && !hasValue(row.horaRegreso)

const rowMatchesFilter = (row, filter) => {
  if (!filter) return true

  const searchable = [
    String(row.id),
    getEstadoMovimiento(row),
    row.descripcion ?? '',
    formatStamp(row.fechaIngreso, row.horaIngreso),
    formatStamp(row.fechaSalida, row.horaSalida),
    formatStamp(row.fechaRegreso, row.horaRegreso),
    ...Array.from({ length: FIELD_COUNT }, (_, index) => getRowField(row, index)),
  ]
    .join(' ')
    .toLowerCase()

  return searchable.includes(filter)
}

export default function Entradas({
  onLogout,
  onBack,
  backLabel = 'Compras',
  onOpenPerfil,
  perfilMenuLabel = 'Perfil',
  username = '',
}) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [activePage, setActivePage] = useState(1)
  const [filterOpen, setFilterOpen] = useState(false)
  const [filterText, setFilterText] = useState('')
  const [selectedRowId, setSelectedRowId] = useState(null)
  const [rows, setRows] = useState(INITIAL_ROWS)
  const [piezas, setPiezas] = useState([])
  const [pickMode, setPickMode] = useState(null)
  const [dbStatus, setDbStatus] = useState('')
  const [panelMinimized, setPanelMinimized] = useState(false)
  const [saveLabel, setSaveLabel] = useState('Guardar')
  const menuRef = useRef(null)
  const filterRef = useRef(null)
  const rowsRef = useRef(rows)
  const mexicoNow = useInternetMexicoTime()

  useEffect(() => {
    rowsRef.current = rows
  }, [rows])

  useEffect(() => {
    let cancelled = false

    const loadData = async () => {
      let catalog = []
      let movimientos = loadStoredRows()

      try {
        const data = await fetchComponentes()
        catalog = Array.isArray(data) ? data : []
      } catch {
        try {
          const raw = localStorage.getItem('almacen2-piezas')
          catalog = raw ? JSON.parse(raw) : []
          if (!Array.isArray(catalog)) catalog = []
        } catch {
          catalog = []
        }
      }

      try {
        const data = await fetchEntradas()
        movimientos = Array.isArray(data) ? data.map(normalizeEntradaRow) : []
      } catch {
        movimientos = loadStoredRows()
      }

      if (cancelled) return
      setPiezas(catalog)
      setRows(buildDisplayRows(movimientos, catalog))
    }

    void loadData()
    return () => {
      cancelled = true
    }
  }, [])

  const persistEntradas = async (nextRows) => {
    const payload = rowsForPersist(nextRows)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
    try {
      const saved = await saveEntradas(payload)
      const merged = buildDisplayRows(
        Array.isArray(saved) ? saved.map(normalizeEntradaRow) : payload,
        piezas
      )
      setRows(merged)
      setDbStatus('Guardado en DB')
      window.setTimeout(() => setDbStatus(''), 2000)
      return merged
    } catch {
      setRows(nextRows)
      setDbStatus('Sin DB — solo local')
      window.setTimeout(() => setDbStatus(''), 2500)
      return nextRows
    }
  }

  const normalizedFilter = filterText.trim().toLowerCase()
  const visibleRows = rows.filter((row) => rowMatchesFilter(row, normalizedFilter))
  const totalPages = Math.max(1, Math.ceil(visibleRows.length / ROWS_PER_PAGE))
  const currentPage = Math.min(activePage, totalPages)
  const paginatedRows = visibleRows.slice(
    (currentPage - 1) * ROWS_PER_PAGE,
    currentPage * ROWS_PER_PAGE
  )
  const emptySlotCount = Math.max(0, ROWS_PER_PAGE - paginatedRows.length)
  const selectedRow = rows.find((row) => row.id === selectedRowId) ?? null
  const selectedEstado = selectedRow ? getEstadoMovimiento(selectedRow) : ''

  const updateRowField = (rowId, index, value) => {
    setRows((prev) =>
      prev.map((row) => {
        if (row.id !== rowId) return row
        const fields = padFields(row.fields)
        fields[index] = value
        return { ...row, fields }
      })
    )
  }

  const applyIngreso = async (rowId) => {
    const now = await ensureInternetDate()
    if (!now) return null
    const { hora, fecha } = stampMexico(now)
    const base = rows.find((item) => item.id === rowId)
    if (!base || !canApplyIngreso(base)) return null
    const nextRow = {
      ...base,
      virtual: false,
      horaIngreso: hora,
      fechaIngreso: fecha,
    }
    const nextRows = rows.map((row) => (row.id === rowId ? nextRow : row))
    notifyMovimiento(NOTIF_TIPOS.ENTRADA, nextRow, hora, fecha, 'ingreso')
    await persistEntradas(nextRows)
    return nextRow
  }

  const applySalida = async (rowId) => {
    const now = await ensureInternetDate()
    if (!now) return null
    const { hora, fecha } = stampMexico(now)
    const base = rows.find((item) => item.id === rowId)
    if (!base || !canApplySalida(base)) return null
    const nextRow = {
      ...base,
      virtual: false,
      horaSalida: hora,
      fechaSalida: fecha,
    }
    const nextRows = rows.map((row) => (row.id === rowId ? nextRow : row))
    notifyMovimiento(NOTIF_TIPOS.SALIDA, nextRow, hora, fecha, 'salida')
    await persistEntradas(nextRows)
    return nextRow
  }

  const applyReingreso = async (rowId) => {
    const now = await ensureInternetDate()
    if (!now) return null
    const { hora, fecha } = stampMexico(now)
    const base = rows.find((item) => item.id === rowId)
    if (!base || !canApplyReingreso(base)) return null
    const nextRow = {
      ...base,
      virtual: false,
      horaRegreso: hora,
      fechaRegreso: fecha,
    }
    const nextRows = rows.map((row) => (row.id === rowId ? nextRow : row))
    notifyMovimiento(NOTIF_TIPOS.ENTRADA, nextRow, hora, fecha, 'reingreso')
    await persistEntradas(nextRows)
    return nextRow
  }

  const handleSelectRow = async (rowId) => {
    const row = rows.find((item) => item.id === rowId)
    if (!row) return

    if (pickMode === 'ingreso' && canApplyIngreso(row)) {
      await applyIngreso(rowId)
      setPickMode(null)
      setSelectedRowId(rowId)
      setPanelMinimized(false)
      return
    }

    if (pickMode === 'salida' && canApplySalida(row)) {
      await applySalida(rowId)
      setPickMode(null)
      setSelectedRowId(rowId)
      setPanelMinimized(false)
      return
    }

    if (pickMode === 'reingreso' && canApplyReingreso(row)) {
      await applyReingreso(rowId)
      setPickMode(null)
      setSelectedRowId(rowId)
      setPanelMinimized(false)
      return
    }

    setSelectedRowId(rowId)
    setPanelMinimized(false)
  }

  const notifyMovimiento = (tipo, row, hora, fecha, movimiento) => {
    void postNotificacion({
      tipo,
      titulo: movimiento === 'reingreso' ? 'Almacén — Reingreso' : undefined,
      datos: {
        id: row.id,
        componente: getRowField(row, COMPONENTE_FIELD_INDEX),
        responsable: getRowField(row, RESPONSABLE_FIELD_INDEX),
        np: getRowField(row, N_P_FIELD_INDEX),
        ns: getRowField(row, N_S_FIELD_INDEX),
        hora,
        fecha,
        movimiento,
      },
    })
  }

  const togglePickMode = (mode) => {
    setPickMode((current) => (current === mode ? null : mode))
    setSelectedRowId(null)
  }

  const handleGenerarIngreso = () => {
    if (pickMode === 'ingreso') {
      setPickMode(null)
      return
    }
    if (selectedRowId != null) {
      void applyIngreso(selectedRowId)
      return
    }
    togglePickMode('ingreso')
  }

  const handleGenerarSalida = () => {
    if (pickMode === 'salida') {
      setPickMode(null)
      return
    }
    if (selectedRowId != null && canApplySalida(rows.find((row) => row.id === selectedRowId))) {
      void applySalida(selectedRowId)
      return
    }
    togglePickMode('salida')
  }

  const handleToggleReingreso = () => {
    if (pickMode === 'reingreso') {
      setPickMode(null)
      return
    }
    if (selectedRowId != null && canApplyReingreso(rows.find((row) => row.id === selectedRowId))) {
      void applyReingreso(selectedRowId)
      return
    }
    togglePickMode('reingreso')
  }

  const handleSavePanel = async () => {
    await persistEntradas(rows)
    setSaveLabel('Guardado')
    window.setTimeout(() => setSaveLabel('Guardar'), 1500)
  }

  const pickHint =
    pickMode === 'salida'
      ? 'Selecciona la pieza en almacén (con ingreso) para registrar la salida.'
      : pickMode === 'ingreso'
        ? 'Selecciona la pieza que entra al almacén.'
        : pickMode === 'reingreso'
          ? 'Selecciona la pieza que regresa (con salida registrada).'
          : ''

  const rowPickClass = (row) => {
    if (pickMode === 'salida' && canApplySalida(row)) return ' row-pick-salida'
    if (pickMode === 'ingreso' && canApplyIngreso(row)) return ' row-pick-ingreso'
    if (pickMode === 'reingreso' && canApplyReingreso(row)) return ' row-pick-reingreso'
    if (pickMode) return ' row-pick-disabled'
    return ''
  }

  const updateRowDescripcion = (rowId, descripcion) => {
    setRows((prev) => prev.map((row) => (row.id === rowId ? { ...row, descripcion } : row)))
  }

  useEffect(() => {
    return () => {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(rowsForPersist(rowsRef.current)))
      void saveEntradas(rowsForPersist(rowsRef.current)).catch(() => {})
    }
  }, [])

  useEffect(() => {
    if (!menuOpen) return

    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [menuOpen])

  useEffect(() => {
    if (!filterOpen) return

    const handleClickOutside = (event) => {
      if (filterRef.current && !filterRef.current.contains(event.target)) {
        setFilterOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [filterOpen])

  return (
    <div className="main1-page entradas-page">
      <header>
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
          {menuOpen && (
            <div className={`header-popup${onOpenPerfil ? ' header-popup-wide' : ''}`}>
              <p className="header-popup-title">Menú</p>
              <ul>
                {onOpenPerfil ? (
                  <HeaderPerfilMenuItem
                    username={username}
                    label={perfilMenuLabel}
                    onClick={() => {
                      setMenuOpen(false)
                      onOpenPerfil()
                    }}
                  />
                ) : null}
                <li onClick={onLogout}>Cerrar sesión</li>
              </ul>
            </div>
          )}
        </div>
        <img className="gobierno-logo" src={aviaMintLogo} alt="AviaMint" />
      </header>
      <main className="dashboard">
        <div className="dashboard-content">
          <div className="dashboard-toolbar">
            <div className="dashboard-toolbar-left">
              <div className="fecha-hoy-box">
                <span>Hoy México</span>
                <strong>{formatFechaHoy(mexicoNow)}</strong>
              </div>
              <button type="button" className="admin-action-box" onClick={onBack}>
                {backLabel}
              </button>
            </div>
            {pickHint ? <p className="entradas-pick-hint">{pickHint}</p> : null}
            {dbStatus ? <p className="entradas-db-status">{dbStatus}</p> : null}
            <div className="admin-actions">
              <div
                ref={filterRef}
                className={`admin-action-box filter-box${filterOpen ? ' expanded' : ''}`}
              >
                <img src={lupaIcon} alt="" />
                {filterOpen ? (
                  <input
                    type="text"
                    placeholder="Buscar..."
                    value={filterText}
                    onChange={(e) => {
                      setFilterText(e.target.value)
                      setActivePage(1)
                    }}
                    autoFocus
                  />
                ) : (
                  <button
                    type="button"
                    className="filter-toggle"
                    onClick={() => setFilterOpen(true)}
                  >
                    Filtro
                  </button>
                )}
              </div>
              <button
                type="button"
                className={`admin-action-box${pickMode === 'ingreso' ? ' active-pick' : ''}`}
                onClick={handleGenerarIngreso}
              >
                {pickMode === 'ingreso' ? 'Cancelar ingreso' : 'Generar ingreso'}
              </button>
              <button
                type="button"
                className={`admin-action-box${pickMode === 'salida' ? ' active-pick' : ''}`}
                onClick={handleGenerarSalida}
              >
                {pickMode === 'salida' ? 'Cancelar salida' : 'Generar salida'}
              </button>
              <button
                type="button"
                className={`admin-action-box${pickMode === 'reingreso' ? ' active-pick' : ''}`}
                onClick={handleToggleReingreso}
              >
                {pickMode === 'reingreso' ? 'Cancelar reingreso' : 'Generar reingreso'}
              </button>
            </div>
          </div>
          <div className={`dashboard-body${panelMinimized ? ' panel-minimized' : ''}`}>
            <div className="dashboard-grid">
              <div className="dashboard-grid-scroll">
                <div className="dashboard-grid-header">
                  {GRID_HEADERS.map((label) => (
                    <div key={label} className={`dashboard-cell header${label === 'ID' ? ' number' : ''}`}>
                      {label}
                    </div>
                  ))}
                </div>
                {paginatedRows.map((row) => (
                  <div
                    key={`${row.id}-${row.piezaId ?? 'x'}`}
                    className={`dashboard-grid-row selectable${
                      selectedRowId === row.id ? ' row-selected' : ''
                    }${rowPickClass(row)}`}
                    onClick={() => void handleSelectRow(row.id)}
                  >
                    <div className="dashboard-cell number">{row.id}</div>
                    <div className="dashboard-cell">{getRowField(row, COMPONENTE_FIELD_INDEX)}</div>
                    <div className={`dashboard-cell estado-col${hasValue(row.horaIngreso) ? ' estado-uso' : ''}`}>
                      {formatStamp(row.fechaIngreso, row.horaIngreso)}
                    </div>
                    <div className={`dashboard-cell estado-col${hasValue(row.horaSalida) ? ' estado-critico' : ''}`}>
                      {formatStamp(row.fechaSalida, row.horaSalida)}
                    </div>
                    <div className={`dashboard-cell estado-col${hasValue(row.horaRegreso) ? ' estado-uso' : ''}`}>
                      {formatStamp(row.fechaRegreso, row.horaRegreso)}
                    </div>
                    <div
                      className="dashboard-cell responsable-col"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <select
                        value={getRowField(row, RESPONSABLE_FIELD_INDEX)}
                        onChange={(e) =>
                          updateRowField(row.id, RESPONSABLE_FIELD_INDEX, e.target.value)
                        }
                        aria-label="Responsable"
                      >
                        <option value="">Seleccionar</option>
                        {responsableOptions(getRowField(row, RESPONSABLE_FIELD_INDEX)).map(
                          (nombre) => (
                            <option key={nombre} value={nombre}>
                              {nombre}
                            </option>
                          )
                        )}
                      </select>
                    </div>
                    <div className="dashboard-cell">{getRowField(row, N_P_FIELD_INDEX)}</div>
                    <div className="dashboard-cell">{getRowField(row, N_S_FIELD_INDEX)}</div>
                  </div>
                ))}
                {Array.from({ length: emptySlotCount }, (_, index) => (
                  <div key={`empty-${currentPage}-${index}`} className="dashboard-grid-row empty-slot">
                    {GRID_HEADERS.map((label) => (
                      <div
                        key={label}
                        className={`dashboard-cell empty${label === 'ID' ? ' number' : ''}${
                          label === 'Responsable' ? ' responsable-col' : ''
                        }`}
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>
            <aside className={`dashboard-panel${panelMinimized ? ' minimized' : ''}`}>
              <div className="dashboard-panel-toolbar">
                {!panelMinimized && (
                  <button
                    type="button"
                    className="dashboard-panel-save"
                    onClick={handleSavePanel}
                  >
                    {saveLabel}
                  </button>
                )}
                <button
                  type="button"
                  className="dashboard-panel-toggle"
                  onClick={() => setPanelMinimized((open) => !open)}
                  aria-expanded={!panelMinimized}
                  aria-label={panelMinimized ? 'Mostrar panel' : 'Minimizar panel'}
                >
                  {panelMinimized ? 'Panel' : 'Minimizar'}
                </button>
              </div>
              {!panelMinimized &&
                (selectedRow ? (
                  <>
                    <h2 className="dashboard-panel-title">Movimiento {selectedRow.id}</h2>
                    <div className="dashboard-panel-fields">
                      <div className="dashboard-panel-item">
                        <span>Componente</span>
                        <strong>{getRowField(selectedRow, COMPONENTE_FIELD_INDEX) || '—'}</strong>
                      </div>
                      <div className="dashboard-panel-item">
                        <span>Estado</span>
                        <strong className={`dashboard-panel-estado${getMovimientoClass(selectedEstado)}`}>
                          {selectedEstado || '—'}
                        </strong>
                      </div>
                      <button
                        type="button"
                        className="dashboard-panel-item clickable"
                        onClick={() => void applyIngreso(selectedRow.id)}
                        disabled={!canApplyIngreso(selectedRow)}
                      >
                        <span>Ingreso</span>
                        <strong className={`dashboard-panel-estado${hasValue(selectedRow.horaIngreso) ? ' estado-uso' : ''}`}>
                          {hasValue(selectedRow.horaIngreso)
                            ? formatStamp(selectedRow.fechaIngreso, selectedRow.horaIngreso)
                            : 'Sin ingreso'}
                        </strong>
                      </button>
                      <button
                        type="button"
                        className="dashboard-panel-item clickable"
                        onClick={() => void applySalida(selectedRow.id)}
                        disabled={!canApplySalida(selectedRow)}
                      >
                        <span>Salida</span>
                        <strong className={`dashboard-panel-estado${hasValue(selectedRow.horaSalida) ? ' estado-critico' : ''}`}>
                          {hasValue(selectedRow.horaSalida)
                            ? formatStamp(selectedRow.fechaSalida, selectedRow.horaSalida)
                            : 'En almacén'}
                        </strong>
                      </button>
                      <button
                        type="button"
                        className="dashboard-panel-item clickable"
                        onClick={() => void applyReingreso(selectedRow.id)}
                        disabled={!canApplyReingreso(selectedRow)}
                      >
                        <span>Reingreso</span>
                        <strong className={`dashboard-panel-estado${hasValue(selectedRow.horaRegreso) ? ' estado-uso' : ''}`}>
                          {hasValue(selectedRow.horaRegreso)
                            ? formatStamp(selectedRow.fechaRegreso, selectedRow.horaRegreso)
                            : 'Sin reingreso'}
                        </strong>
                      </button>
                      <div className="dashboard-panel-item">
                        <span>Responsable</span>
                        <select
                          value={getRowField(selectedRow, RESPONSABLE_FIELD_INDEX)}
                          onChange={(e) =>
                            updateRowField(selectedRow.id, RESPONSABLE_FIELD_INDEX, e.target.value)
                          }
                          aria-label="Responsable"
                        >
                          <option value="">Seleccionar</option>
                          {responsableOptions(getRowField(selectedRow, RESPONSABLE_FIELD_INDEX)).map(
                            (nombre) => (
                              <option key={nombre} value={nombre}>
                                {nombre}
                              </option>
                            )
                          )}
                        </select>
                      </div>
                      <div className="dashboard-panel-item">
                        <span>N/P</span>
                        <strong>{getRowField(selectedRow, N_P_FIELD_INDEX) || '—'}</strong>
                      </div>
                      <div className="dashboard-panel-item">
                        <span>N/S</span>
                        <strong>{getRowField(selectedRow, N_S_FIELD_INDEX) || '—'}</strong>
                      </div>
                    </div>
                    <div className="dashboard-panel-description">
                      <span>Descripción</span>
                      <textarea
                        value={selectedRow.descripcion ?? ''}
                        onChange={(e) => updateRowDescripcion(selectedRow.id, e.target.value)}
                        placeholder="Escribe una descripción del movimiento"
                        rows={4}
                        aria-label="Descripción del movimiento"
                      />
                    </div>
                  </>
                ) : (
                  <p className="dashboard-panel-empty">Selecciona un movimiento</p>
                ))}
            </aside>
          </div>
        </div>
        <nav className="subpage-nav" aria-label="Subpáginas">
          {Array.from({ length: totalPages }, (_, index) => index + 1).map((page) => (
            <button
              key={page}
              type="button"
              className={`subpage-box${currentPage === page ? ' active' : ''}`}
              onClick={() => setActivePage(page)}
            >
              {page}
            </button>
          ))}
        </nav>
      </main>
    </div>
  )
}
