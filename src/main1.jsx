import { useEffect, useRef, useState } from 'react'
import gobiernoLogo from './assets/GOBIERNO.jpg'
import loginIcon from './assets/login.svg'
import lupaIcon from './assets/Lupasvg.svg'
import './main1.css'

export default function Main1({ onLogout }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [activePage, setActivePage] = useState(1)
  const [filterOpen, setFilterOpen] = useState(false)
  const [filterText, setFilterText] = useState('')
  const menuRef = useRef(null)
  const filterRef = useRef(null)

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
            <button type="button" className="admin-action-box">Editar pieza</button>
          </div>
          <div className="dashboard-columns">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((col) => (
              <div key={col} className="dashboard-col">Columna {col}</div>
            ))}
          </div>
        </div>
        <nav className="subpage-nav" aria-label="Subpáginas">
          {[1, 2, 3].map((page) => (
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
