import { useEffect, useRef, useState } from 'react'
import gobiernoLogo from './assets/GOBIERNO.jpg'
import loginIcon from './assets/login.svg'
import lupaIcon from './assets/Lupasvg.svg'
import './main1.css'
import './entradas.css'

const GRID_HEADERS = ['ID', 'Componente', 'hora', 'fecha', 'Responsable', 'N/P', 'N/S']
const FIELD_COUNT = 7
const COMPONENTE_FIELD_INDEX = 1
const HORA_FIELD_INDEX = 2
const FECHA_FIELD_INDEX = 3
const RESPONSABLE_FIELD_INDEX = 4
const N_P_FIELD_INDEX = 5
const N_S_FIELD_INDEX = 6
const ROWS_PER_PAGE = 16
const MOVIMIENTOS = ['Entrada', 'Salida']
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

const formatFecha = (date = new Date()) => {
  const day = String(date.getDate()).padStart(2, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const year = String(date.getFullYear()).slice(-2)
  return `${day}/${month}/${year}`
}

const maskHora = (raw) => {
  const digits = String(raw).replace(/\D/g, '').slice(0, 4)
  if (digits.length <= 2) return digits
  return `${digits.slice(0, 2)}:${digits.slice(2)}`
}

const maskFecha = (raw) => {
  const digits = String(raw).replace(/\D/g, '').slice(0, 6)
  if (digits.length <= 2) return digits
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`
}

const getMovimientoClass = (movimiento) => {
  if (movimiento === 'Entrada') return ' estado-uso'
  if (movimiento === 'Salida') return ' estado-critico'
  return ''
}

const INITIAL_ROWS = [
  {
    id: 1,
    movimiento: 'Entrada',
    descripcion: '',
    fields: padFields([]),
  },
  {
    id: 2,
    movimiento: 'Salida',
    descripcion: '',
    fields: padFields([]),
  },
]

const loadStoredRows = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return INITIAL_ROWS
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed) || parsed.length === 0) return INITIAL_ROWS
    return parsed.map((row) => ({
      ...row,
      movimiento: row.movimiento === 'Salida' ? 'Salida' : 'Entrada',
      descripcion: row.descripcion ?? '',
      fields: padFields(row.fields),
    }))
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
  const [actionMode, setActionMode] = useState(null)
  const [selectedRowId, setSelectedRowId] = useState(null)
  const [rows, setRows] = useState(loadStoredRows)
  const [panelMinimized, setPanelMinimized] = useState(false)
  const [saveLabel, setSaveLabel] = useState('Guardar')
  const menuRef = useRef(null)
  const filterRef = useRef(null)
  const skipFilterPageResetRef = useRef(false)
  const rowsRef = useRef(rows)
  rowsRef.current = rows

  const normalizedFilter = filterText.trim().toLowerCase()
  const visibleRows = rows.filter((row) => rowMatchesFilter(row, normalizedFilter))
  const totalPages = Math.max(1, Math.ceil(visibleRows.length / ROWS_PER_PAGE))
  const paginatedRows = visibleRows.slice(
    (activePage - 1) * ROWS_PER_PAGE,
    activePage * ROWS_PER_PAGE
  )
  const emptySlotCount = Math.max(0, ROWS_PER_PAGE - paginatedRows.length)
  const selectedRow = rows.find((row) => row.id === selectedRowId) ?? null

  const isRowEditable = (rowId) =>
    selectedRowId === rowId && (actionMode === 'add' || actionMode === 'edit')

  const updateRowMovimiento = (rowId, movimiento) => {
    setRows((prev) => prev.map((row) => (row.id === rowId ? { ...row, movimiento } : row)))
  }

  const updateRowDescripcion = (rowId, descripcion) => {
    setRows((prev) => prev.map((row) => (row.id === rowId ? { ...row, descripcion } : row)))
  }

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

  const renderTextCell = (row, index, label, editable, mask) => {
    const value = getRowField(row, index)

    return (
      <div className="dashboard-cell">
        {editable ? (
          <input
            type="text"
            value={value}
            onChange={(e) => updateRowField(row.id, index, mask ? mask(e.target.value) : e.target.value)}
            onClick={(e) => e.stopPropagation()}
            aria-label={label}
          />
        ) : (
          value
        )}
      </div>
    )
  }

  const handleSelectRow = (rowId) => {
    if (actionMode === 'add') return
    setSelectedRowId(rowId)
    setPanelMinimized(false)
  }

  const handleSavePanel = () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(rows))
    setActionMode(null)
    setSaveLabel('Guardado')
    window.setTimeout(() => setSaveLabel('Guardar'), 1500)
  }

  const handleAddClick = () => {
    if (actionMode === 'add') {
      setActionMode(null)
      setSelectedRowId(null)
      return
    }

    const now = new Date()
    const nextId = rows.reduce((max, row) => Math.max(max, row.id), 0) + 1
    const fields = padFields([])
    fields[HORA_FIELD_INDEX] = formatHora(now)
    fields[FECHA_FIELD_INDEX] = formatFecha(now)

    const nextRows = [
      ...rows,
      {
        id: nextId,
        movimiento: 'Entrada',
        descripcion: '',
        fields,
      },
    ]
    const targetPage = Math.max(1, Math.ceil(nextRows.length / ROWS_PER_PAGE))

    skipFilterPageResetRef.current = true
    setFilterText('')
    setRows(nextRows)
    setActivePage(targetPage)
    setActionMode('add')
    setSelectedRowId(nextId)
  }

  const handleEditClick = () => {
    if (actionMode === 'edit') {
      setActionMode(null)
      setSelectedRowId(null)
      return
    }

    setActionMode('edit')
    setSelectedRowId(null)
  }

  const handleRemoveClick = () => {
    if (actionMode === 'remove') {
      if (selectedRowId === null) {
        setActionMode(null)
        return
      }

      setRows((prev) => prev.filter((row) => row.id !== selectedRowId))
      setActionMode(null)
      setSelectedRowId(null)
      return
    }

    setActionMode('remove')
    setSelectedRowId(null)
  }

  useEffect(() => {
    if (activePage > totalPages) setActivePage(totalPages)
  }, [activePage, totalPages])

  useEffect(() => {
    return () => {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(rowsRef.current))
    }
  }, [])

  useEffect(() => {
    if (skipFilterPageResetRef.current) {
      skipFilterPageResetRef.current = false
      return
    }
    setActivePage(1)
  }, [normalizedFilter])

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
                    onChange={(e) => setFilterText(e.target.value)}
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
                className={`admin-action-box${actionMode === 'add' ? ' active' : ''}`}
                onClick={handleAddClick}
              >
                {actionMode === 'add' ? 'Confirmar' : 'Añadir movimiento'}
              </button>
              <button
                type="button"
                className={`admin-action-box${actionMode === 'remove' ? ' active' : ''}`}
                onClick={handleRemoveClick}
              >
                {actionMode === 'remove' && selectedRowId !== null ? 'Confirmar' : 'Quitar movimiento'}
              </button>
              <button
                type="button"
                className={`admin-action-box${actionMode === 'edit' ? ' active' : ''}`}
                onClick={handleEditClick}
              >
                {actionMode === 'edit' && selectedRowId !== null ? 'Confirmar' : 'Editar movimiento'}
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
                {paginatedRows.map((row) => {
                  const editable = isRowEditable(row.id)

                  return (
                    <div
                      key={row.id}
                      className={`dashboard-grid-row selectable${
                        selectedRowId === row.id ? ' row-selected' : ''
                      }${actionMode === 'remove' && selectedRowId === row.id ? ' row-remove' : ''}`}
                      onClick={() => handleSelectRow(row.id)}
                    >
                      <div className="dashboard-cell number">{row.id}</div>
                      {renderTextCell(row, COMPONENTE_FIELD_INDEX, 'Componente', editable)}
                      {renderTextCell(row, HORA_FIELD_INDEX, 'hora', editable, maskHora)}
                      {renderTextCell(row, FECHA_FIELD_INDEX, 'fecha', editable, maskFecha)}
                      {renderTextCell(row, RESPONSABLE_FIELD_INDEX, 'Responsable', editable)}
                      {renderTextCell(row, N_P_FIELD_INDEX, 'N/P', editable)}
                      {renderTextCell(row, N_S_FIELD_INDEX, 'N/S', editable)}
                    </div>
                  )
                })}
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
                        <span>Movimiento</span>
                        {isRowEditable(selectedRow.id) ? (
                          <select
                            value={selectedRow.movimiento || 'Entrada'}
                            onChange={(e) => updateRowMovimiento(selectedRow.id, e.target.value)}
                            aria-label="Movimiento"
                          >
                            {MOVIMIENTOS.map((movimiento) => (
                              <option key={movimiento} value={movimiento}>
                                {movimiento}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <strong className={`dashboard-panel-estado${getMovimientoClass(selectedRow.movimiento)}`}>
                            {selectedRow.movimiento || '—'}
                          </strong>
                        )}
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
              className={`subpage-box${activePage === page ? ' active' : ''}`}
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
