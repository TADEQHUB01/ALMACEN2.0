import { useEffect, useRef, useState } from 'react'
import gobiernoLogo from './assets/GOBIERNO.jpg'
import loginIcon from './assets/login.svg'
import lupaIcon from './assets/Lupasvg.svg'
import './main1.css'
import './entradas.css'

const GRID_HEADERS = [
  'ID',
  'Componente',
  'Ingreso',
  'Salida',
  'Reingreso',
  'hora',
  'fecha',
  'Responsable',
  'N/P',
  'N/S',
]
const FIELD_COUNT = 7
const COMPONENTE_FIELD_INDEX = 1
const HORA_FIELD_INDEX = 2
const FECHA_FIELD_INDEX = 3
const RESPONSABLE_FIELD_INDEX = 4
const N_P_FIELD_INDEX = 5
const N_S_FIELD_INDEX = 6
const ROWS_PER_PAGE = 16
const STORAGE_KEY = 'almacen2-entradas'

const padFields = (fields) =>
  Array.from({ length: FIELD_COUNT }, (_, index) => fields?.[index] ?? '')

const getRowField = (row, index) => row.fields?.[index] ?? ''

const formatFechaHoy = (date = new Date()) => {
  const day = String(date.getDate()).padStart(2, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  return `${day}/${month}/${date.getFullYear()}`
}

const formatHora = (date = new Date()) => {
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  return `${hours}:${minutes}`
}

const getMovimientoClass = (movimiento) => {
  if (movimiento === 'Entrada') return ' estado-uso'
  if (movimiento === 'Salida') return ' estado-critico'
  return ''
}

const displayHora = (value) => {
  const text = String(value ?? '').trim()
  return text || '—'
}

const normalizeMemoria = (row) => {
  const horaIngreso = String(row.horaIngreso ?? '').trim()
  const horaSalida = String(row.horaSalida ?? '').trim()
  const horaRegreso = String(row.horaRegreso ?? '').trim()

  return {
    ingreso: row.ingreso === true || Boolean(horaIngreso),
    horaIngreso,
    horaSalida,
    horaRegreso,
  }
}

const INITIAL_ROWS = [
  {
    id: 1,
    movimiento: '',
    descripcion: '',
    ingreso: false,
    horaIngreso: '',
    horaSalida: '',
    horaRegreso: '',
    fields: padFields([]),
  },
  {
    id: 2,
    movimiento: '',
    descripcion: '',
    ingreso: false,
    horaIngreso: '',
    horaSalida: '',
    horaRegreso: '',
    fields: padFields([]),
  },
]

const loadStoredRows = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return INITIAL_ROWS
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed) || parsed.length === 0) return INITIAL_ROWS
    return parsed.map((row) => {
      const fields = padFields(row.fields)
      const memoria = normalizeMemoria({ ...row, fields })
      return {
        ...row,
        movimiento: row.movimiento === 'Salida' ? 'Salida' : 'Entrada',
        descripcion: row.descripcion ?? '',
        fields,
        ingreso: memoria.ingreso,
        horaIngreso: memoria.horaIngreso,
        horaSalida: memoria.horaSalida,
        horaRegreso: memoria.horaRegreso,
      }
    })
  } catch {
    return INITIAL_ROWS
  }
}

const rowMatchesFilter = (row, filter) => {
  if (!filter) return true

  const searchable = [
    String(row.id),
    row.movimiento ?? '',
    row.descripcion ?? '',
    row.ingreso ? `ya ingreso ingreso ${row.horaIngreso ?? ''}` : '',
    row.horaSalida ? `ya salio salida ${row.horaSalida}` : '',
    row.horaRegreso ? `reingreso regreso ${row.horaRegreso}` : '',
    ...Array.from({ length: FIELD_COUNT }, (_, index) => getRowField(row, index)),
  ]
    .join(' ')
    .toLowerCase()

  return searchable.includes(filter)
}

export default function Entradas({ onLogout, onBack }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [activePage, setActivePage] = useState(1)
  const [filterOpen, setFilterOpen] = useState(false)
  const [filterText, setFilterText] = useState('')
  const [selectedRowId, setSelectedRowId] = useState(null)
  const [rows, setRows] = useState(loadStoredRows)
  const [panelMinimized, setPanelMinimized] = useState(false)
  const [saveLabel, setSaveLabel] = useState('Guardar')
  const menuRef = useRef(null)
  const filterRef = useRef(null)
  const rowsRef = useRef(rows)

  useEffect(() => {
    rowsRef.current = rows
  }, [rows])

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

  const updateRowDescripcion = (rowId, descripcion) => {
    setRows((prev) => prev.map((row) => (row.id === rowId ? { ...row, descripcion } : row)))
  }

  const handleSelectRow = (rowId) => {
    setSelectedRowId(rowId)
    setPanelMinimized(false)
  }

  const handleGenerarIngreso = () => {
    if (selectedRowId == null) return

    setRows((prev) =>
      prev.map((row) => {
        if (row.id !== selectedRowId) return row

        const hora = formatHora()
        return {
          ...row,
          ingreso: true,
          horaIngreso: hora,
          movimiento: 'Entrada',
        }
      })
    )
  }

  const handleGenerarSalida = () => {
    if (selectedRowId == null) return

    setRows((prev) =>
      prev.map((row) => {
        if (row.id !== selectedRowId) return row

        const hora = formatHora()
        return {
          ...row,
          horaSalida: hora,
          movimiento: 'Salida',
        }
      })
    )
  }

  const handleToggleReingreso = () => {
    if (selectedRowId == null) return

    setRows((prev) =>
      prev.map((row) => {
        if (row.id !== selectedRowId) return row

        const yaRegreso = Boolean(String(row.horaRegreso ?? '').trim())
        if (yaRegreso) {
          return {
            ...row,
            horaRegreso: '',
            movimiento: row.horaSalida ? 'Salida' : row.movimiento,
          }
        }

        const hora = formatHora()
        return {
          ...row,
          horaRegreso: hora,
          movimiento: 'Entrada',
        }
      })
    )
  }

  const handleSavePanel = () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(rows))
    setSaveLabel('Guardado')
    window.setTimeout(() => setSaveLabel('Guardar'), 1500)
  }

  useEffect(() => {
    return () => {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(rowsRef.current))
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
            <div className="header-popup">
              <p className="header-popup-title">Menú</p>
              <ul>
                <li>Perfil</li>
                <li onClick={onLogout}>Cerrar sesión</li>
              </ul>
            </div>
          )}
        </div>
        <img className="gobierno-logo" src={gobiernoLogo} alt="Gobierno" />
      </header>
      <main className="dashboard">
        <div className="dashboard-content">
          <div className="dashboard-toolbar">
            <div className="dashboard-toolbar-left">
              <div className="fecha-hoy-box">
                <span>Hoy</span>
                <strong>{formatFechaHoy()}</strong>
              </div>
              <button type="button" className="admin-action-box" onClick={onBack}>
                Piezas
              </button>
            </div>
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
                className="admin-action-box"
                onClick={handleGenerarIngreso}
              >
                Generar ingreso
              </button>
              <button
                type="button"
                className="admin-action-box"
                onClick={handleGenerarSalida}
              >
                Generar salida
              </button>
            </div>
          </div>
          <div className={`dashboard-body${panelMinimized ? ' panel-minimized' : ''}`}>
            <div className="dashboard-grid">
              <div className="dashboard-grid-scroll">
                <div className="dashboard-grid-header">
                  {GRID_HEADERS.map((label) => (
                    <div key={label} className="dashboard-cell header">
                      {label}
                    </div>
                  ))}
                </div>
                {paginatedRows.map((row) => (
                  <div
                    key={row.id}
                    className={`dashboard-grid-row selectable${
                      selectedRowId === row.id ? ' row-selected' : ''
                    }`}
                    onClick={() => handleSelectRow(row.id)}
                  >
                    <div className="dashboard-cell number">{row.id}</div>
                    <div className="dashboard-cell">{getRowField(row, COMPONENTE_FIELD_INDEX)}</div>
                    <div className={`dashboard-cell estado-col${row.horaIngreso ? ' estado-uso' : ''}`}>
                      {displayHora(row.horaIngreso)}
                    </div>
                    <div className={`dashboard-cell estado-col${row.horaSalida ? ' estado-critico' : ''}`}>
                      {displayHora(row.horaSalida)}
                    </div>
                    <div className={`dashboard-cell estado-col${row.horaRegreso ? ' estado-uso' : ''}`}>
                      {displayHora(row.horaRegreso)}
                    </div>
                    <div className="dashboard-cell">{getRowField(row, HORA_FIELD_INDEX)}</div>
                    <div className="dashboard-cell">{getRowField(row, FECHA_FIELD_INDEX)}</div>
                    <div className="dashboard-cell">{getRowField(row, RESPONSABLE_FIELD_INDEX)}</div>
                    <div className="dashboard-cell">{getRowField(row, N_P_FIELD_INDEX)}</div>
                    <div className="dashboard-cell">{getRowField(row, N_S_FIELD_INDEX)}</div>
                  </div>
                ))}
                {Array.from({ length: emptySlotCount }, (_, index) => (
                  <div key={`empty-${activePage}-${index}`} className="dashboard-grid-row empty-slot">
                    {GRID_HEADERS.map((label) => (
                      <div
                        key={label}
                        className={`dashboard-cell empty${label === 'ID' ? ' number' : ''}`}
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
                        <span>Ingreso</span>
                        <strong className={`dashboard-panel-estado${selectedRow.horaIngreso ? ' estado-uso' : ''}`}>
                          {selectedRow.horaIngreso ? `Ingresó ${selectedRow.horaIngreso}` : 'Sin ingreso'}
                        </strong>
                      </div>
                      <div className="dashboard-panel-item">
                        <span>Salida</span>
                        <strong className={`dashboard-panel-estado${selectedRow.horaSalida ? ' estado-critico' : ''}`}>
                          {selectedRow.horaSalida ? `Salió ${selectedRow.horaSalida}` : 'En almacén'}
                        </strong>
                      </div>
                      <button
                        type="button"
                        className="dashboard-panel-item clickable"
                        onClick={handleToggleReingreso}
                      >
                        <span>Reingreso</span>
                        <strong className={`dashboard-panel-estado${selectedRow.horaRegreso ? ' estado-uso' : ''}`}>
                          {selectedRow.horaRegreso ? `Regresó ${selectedRow.horaRegreso}` : 'Sin reingreso'}
                        </strong>
                      </button>
                      <div className="dashboard-panel-item">
                        <span>Movimiento</span>
                        <strong className={`dashboard-panel-estado${getMovimientoClass(selectedRow.movimiento)}`}>
                          {selectedRow.movimiento || '—'}
                        </strong>
                      </div>
                      <div className="dashboard-panel-item">
                        <span>hora</span>
                        <strong>{getRowField(selectedRow, HORA_FIELD_INDEX) || '—'}</strong>
                      </div>
                      <div className="dashboard-panel-item">
                        <span>fecha</span>
                        <strong>{getRowField(selectedRow, FECHA_FIELD_INDEX) || '—'}</strong>
                      </div>
                      <div className="dashboard-panel-item">
                        <span>Responsable</span>
                        <strong>{getRowField(selectedRow, RESPONSABLE_FIELD_INDEX) || '—'}</strong>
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
