import { useEffect, useRef, useState } from 'react'
import gobiernoLogo from './assets/GOBIERNO.jpg'
import loginIcon from './assets/login.svg'
import lupaIcon from './assets/Lupasvg.svg'
import './main3.css'
import './ordenes.css'

const PIEZAS_STORAGE_KEY = 'almacen2-piezas'
const COMPONENTE_FIELD_INDEX = 1
const STOCK_FIELD_INDEX = 3
const ROWS_PER_PAGE = 16
const GRID_HEADERS = ['ID', 'Componente', 'Stock', 'Min stock', 'A pedir', 'Estado']
const INITIAL_PIEZAS = [
  { id: 1, estado: 'Cuarentena', descripcion: '', minStock: 0, fields: ['10', '', '', '', '', ''] },
  { id: 2, estado: 'Inspección', descripcion: '', minStock: 0, fields: ['25', '', '', '', '', ''] },
]

const parseStock = (value) => {
  const parsed = Number.parseInt(String(value ?? '').trim(), 10)
  return Number.isFinite(parsed) ? parsed : 0
}

const getRowField = (row, index) => row.fields?.[index] ?? ''

const getStockValue = (row) => {
  const fields = Array.isArray(row.fields) ? row.fields : []
  const index = fields.length <= 5 ? 2 : STOCK_FIELD_INDEX
  return parseStock(fields[index])
}

const isStockLow = (row, stock = getStockValue(row)) => {
  const minStock = Number(row.minStock) || 0
  if (minStock > 0) return stock <= minStock
  return stock <= 0
}

const loadPiezas = () => {
  try {
    const raw = localStorage.getItem(PIEZAS_STORAGE_KEY)
    if (!raw) return INITIAL_PIEZAS
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed) || parsed.length === 0) return INITIAL_PIEZAS
    return parsed.map((row) => ({
      ...row,
      minStock: Number.isFinite(Number(row.minStock)) ? Number(row.minStock) : 0,
    }))
  } catch {
    return INITIAL_PIEZAS
  }
}

const toOrden = (row) => {
  const minStock = Number.isFinite(Number(row.minStock)) ? Number(row.minStock) : 0
  const stock = getStockValue(row)
  const bajo = isStockLow(row, stock)
  const aPedir = bajo ? Math.max(minStock - stock, 1) : 0

  return {
    id: row.id,
    componente: String(getRowField(row, COMPONENTE_FIELD_INDEX) ?? '').trim(),
    stock,
    minStock,
    aPedir,
    bajo,
    estado: row.estado ?? '',
    descripcion: row.descripcion ?? '',
  }
}

const generateOrdenes = () =>
  loadPiezas()
    .map(toOrden)
    .sort((a, b) => Number(b.bajo) - Number(a.bajo) || a.id - b.id)

const rowMatchesFilter = (row, filter) => {
  if (!filter) return true

  return [String(row.id), row.componente, String(row.stock), String(row.minStock), String(row.aPedir), row.bajo ? 'stock bajo' : 'en rango']
    .join(' ')
    .toLowerCase()
    .includes(filter)
}

export default function Ordenes({ onLogout, onBack, onOpenStock }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [activePage, setActivePage] = useState(1)
  const [filterOpen, setFilterOpen] = useState(false)
  const [filterText, setFilterText] = useState('')
  const [rows, setRows] = useState(() => generateOrdenes())
  const [selectedRowId, setSelectedRowId] = useState(null)
  const [panelMinimized, setPanelMinimized] = useState(false)
  const [generateLabel, setGenerateLabel] = useState('Generar órdenes')
  const menuRef = useRef(null)
  const filterRef = useRef(null)

  const normalizedFilter = filterText.trim().toLowerCase()
  const visibleRows = rows.filter((row) => rowMatchesFilter(row, normalizedFilter))
  const totalPages = Math.max(1, Math.ceil(visibleRows.length / ROWS_PER_PAGE))
  const paginatedRows = visibleRows.slice(
    (activePage - 1) * ROWS_PER_PAGE,
    activePage * ROWS_PER_PAGE
  )
  const emptySlotCount = Math.max(0, ROWS_PER_PAGE - paginatedRows.length)
  const selectedRow = rows.find((row) => row.id === selectedRowId) ?? null
  const lowCount = rows.filter((row) => row.bajo).length

  const refreshOrdenes = () => {
    const next = generateOrdenes()
    setRows(next)
    setSelectedRowId((current) =>
      current != null && next.some((row) => row.id === current) ? current : null
    )
    return next
  }

  const handleGenerate = () => {
    refreshOrdenes()
    setGenerateLabel('Generadas')
    window.setTimeout(() => setGenerateLabel('Generar órdenes'), 1200)
  }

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

  useEffect(() => {
    setActivePage(1)
  }, [normalizedFilter])

  useEffect(() => {
    if (activePage > totalPages) setActivePage(totalPages)
  }, [activePage, totalPages])

  useEffect(() => {
    const handleStorage = (event) => {
      if (event.key && event.key !== PIEZAS_STORAGE_KEY) return
      refreshOrdenes()
    }

    window.addEventListener('storage', handleStorage)
    window.addEventListener('focus', refreshOrdenes)
    return () => {
      window.removeEventListener('storage', handleStorage)
      window.removeEventListener('focus', refreshOrdenes)
    }
  }, [])

  return (
    <div className="main3-page ordenes-page">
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
            <div className="compras-total-box">
              <span>Stock bajo</span>
              <strong>{lowCount}</strong>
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
              <button type="button" className="admin-action-box" onClick={handleGenerate}>
                {generateLabel}
              </button>
              <button type="button" className="admin-action-box" onClick={onBack}>
                Compras
              </button>
              <button type="button" className="admin-action-box" onClick={() => onOpenStock?.()}>
                Stock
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
                    key={row.id}
                    className={`dashboard-grid-row selectable${
                      selectedRowId === row.id ? ' row-selected' : ''
                    }`}
                    onClick={() =>
                      setSelectedRowId((current) => (current === row.id ? null : row.id))
                    }
                  >
                    <div className="dashboard-cell number">{row.id}</div>
                    <div className="dashboard-cell">{row.componente || '—'}</div>
                    <div className={`dashboard-cell${row.bajo ? ' stock-low' : ''}`}>{row.stock}</div>
                    <div className="dashboard-cell">{row.minStock}</div>
                    <div className="dashboard-cell">{row.aPedir || '—'}</div>
                    <div className={`dashboard-cell estado-col${row.bajo ? ' estado-urgente' : ' estado-comprado'}`}>
                      {row.bajo ? 'Stock bajo' : 'En rango'}
                    </div>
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
                    <h2 className="dashboard-panel-title">Orden {selectedRow.id}</h2>
                    <div className="dashboard-panel-fields">
                      <div className="dashboard-panel-item">
                        <span>ID</span>
                        <strong>{selectedRow.id}</strong>
                      </div>
                      <div className="dashboard-panel-item">
                        <span>Componente</span>
                        <strong>{selectedRow.componente || '—'}</strong>
                      </div>
                      <div className={`dashboard-panel-item${selectedRow.bajo ? ' stock-low' : ''}`}>
                        <span>Stock</span>
                        <strong>{selectedRow.stock}</strong>
                        {selectedRow.bajo ? (
                          <em className="dashboard-panel-stock-alert">Stock bajo</em>
                        ) : null}
                      </div>
                      <div className="dashboard-panel-item">
                        <span>Min stock</span>
                        <strong>{selectedRow.minStock}</strong>
                      </div>
                      <div className="dashboard-panel-item">
                        <span>A pedir</span>
                        <strong>{selectedRow.aPedir}</strong>
                      </div>
                      <div className="dashboard-panel-item">
                        <span>Estado pieza</span>
                        <strong>{selectedRow.estado || '—'}</strong>
                      </div>
                    </div>
                    {selectedRow.descripcion ? (
                      <div className="dashboard-panel-description">
                        <span>Descripción</span>
                        <strong>{selectedRow.descripcion}</strong>
                      </div>
                    ) : null}
                  </>
                ) : (
                  <p className="dashboard-panel-empty">Selecciona una orden</p>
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
