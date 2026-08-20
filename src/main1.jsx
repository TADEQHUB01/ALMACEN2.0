import { useEffect, useRef, useState } from 'react'
import gobiernoLogo from './assets/GOBIERNO.jpg'
import loginIcon from './assets/login.svg'
import lupaIcon from './assets/Lupasvg.svg'
import './main1.css'

const GRID_HEADERS = ['id', 'Estado', 'Horas totales', '4', '5', '6', '7', 'imagen']
const FIELD_COUNT = 6
const ROWS_PER_PAGE = 16

const INITIAL_ROWS = [
  { id: 1, estado: 'Cuarentena', fields: ['10', '', '', '', '', ''] },
  { id: 2, estado: 'Inspección', fields: ['25', '', '', '', '', ''] },
]

const getRowField = (row, index) => row.fields?.[index] ?? ''

const rowMatchesFilter = (row, filter) => {
  if (!filter) return true

  const searchable = [
    String(row.id),
    row.estado ?? '',
    ...Array.from({ length: FIELD_COUNT }, (_, index) => getRowField(row, index)),
  ]
    .join(' ')
    .toLowerCase()

  return searchable.includes(filter)
}

export default function Main1({ onLogout }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [activePage, setActivePage] = useState(1)
  const [filterOpen, setFilterOpen] = useState(false)
  const [filterText, setFilterText] = useState('')
  const [isEnabling, setIsEnabling] = useState(false)
  const [selectedEnableRowId, setSelectedEnableRowId] = useState(null)
  const [rows, setRows] = useState(INITIAL_ROWS)
  const menuRef = useRef(null)
  const filterRef = useRef(null)

  const normalizedFilter = filterText.trim().toLowerCase()
  const visibleRows = rows.filter((row) => rowMatchesFilter(row, normalizedFilter))
  const totalPages = Math.max(1, Math.ceil(visibleRows.length / ROWS_PER_PAGE))
  const paginatedRows = visibleRows.slice(
    (activePage - 1) * ROWS_PER_PAGE,
    activePage * ROWS_PER_PAGE
  )

  const handleEnableClick = () => {
    if (isEnabling) {
      if (selectedEnableRowId === null) {
        setIsEnabling(false)
        return
      }

      setRows((prev) =>
        prev.map((row) =>
          row.id === selectedEnableRowId ? { ...row, estado: 'Disponible' } : row
        )
      )

      setIsEnabling(false)
      setSelectedEnableRowId(null)
      return
    }

    setIsEnabling(true)
    setSelectedEnableRowId(null)
  }

  const handleSelectRow = (rowId) => {
    if (!isEnabling) return
    setSelectedEnableRowId(rowId)
  }

  useEffect(() => {
    if (activePage > totalPages) {
      setActivePage(totalPages)
    }
  }, [activePage, totalPages])

  useEffect(() => {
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
    <div className="main1-page">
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
            <button type="button" className="admin-action-box">Añadir</button>
            <button type="button" className="admin-action-box">Quitar pieza</button>
            <button
              type="button"
              className={`admin-action-box${isEnabling ? ' active' : ''}`}
              onClick={handleEnableClick}
            >
              {isEnabling && selectedEnableRowId !== null ? 'Confirmar' : 'Editar pieza'}
            </button>
          </div>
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
                    className={`dashboard-grid-row${isEnabling ? ' removable' : ''}${
                      selectedEnableRowId === row.id ? ' row-selected' : ''
                    }`}
                    onClick={() => handleSelectRow(row.id)}
                  >
                    <div className="dashboard-cell number">{row.id}</div>
                    <div className="dashboard-cell estado-col">{row.estado ?? ''}</div>
                    <div className="dashboard-cell">{getRowField(row, 0)}</div>
                    <div className="dashboard-cell">{getRowField(row, 1)}</div>
                    <div className="dashboard-cell">{getRowField(row, 2)}</div>
                    <div className="dashboard-cell">{getRowField(row, 3)}</div>
                    <div className="dashboard-cell">{getRowField(row, 4)}</div>
                    <div className="dashboard-cell imagen-col">{getRowField(row, 5)}</div>
                  </div>
              ))}
            </div>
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
