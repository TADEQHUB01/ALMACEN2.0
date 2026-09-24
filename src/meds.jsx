import { useEffect, useRef, useState } from 'react'
import aviaMintLogo from './assets/aviamint-logo.png'
import loginIcon from './assets/login.svg'
import lupaIcon from './assets/Lupasvg.svg'
import { formatFechaHoy, useInternetMexicoTime } from './internetTime.js'
import { HeaderPerfilMenuItem } from './perfil.jsx'
import { DefaultEMS, DefaultMateriales, MARCAS_EMS } from './nombresEMS.js'
import { EMS_STORAGE_KEY } from './almacenStorage.js'
import { emsFaltante, isEmsLow, parseQty, syncEmsFaltantesToCompras } from './emsStock.js'
import './main1.css'
import './meds.css'

const STORAGE_KEY = EMS_STORAGE_KEY
const ROWS_PER_PAGE = 16
const ESTADOS = ['Disponible', 'En uso', 'Bajo stock', 'Caducado', 'Cuarentena']

const GRID_HEADERS = [
  'ID',
  'Artículo',
  'Categoría',
  'Presentación',
  'Empaque',
  'Stock',
  'Mín',
  'Falta',
  'Estado',
  'Caducidad',
]

const loadRows = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed) || parsed.length === 0) return []
    return parsed.map((row, index) => ({
      id: Number(row.id) || index + 1,
      nombre: String(row.nombre ?? '').trim(),
      categoria: String(row.categoria ?? '').trim(),
      presentacion: String(row.presentacion ?? '').trim(),
      empaque: String(row.empaque ?? 'Unidad').trim(),
      tipo: row.tipo === 'material' ? 'material' : 'medicamento',
      marca: row.tipo === 'material' ? '' : String(row.marca ?? '').trim(),
      stock: parseQty(row.stock),
      minStock: parseQty(row.minStock),
      estado: ESTADOS.includes(row.estado) ? row.estado : 'Disponible',
      fechaCaducidad: String(row.fechaCaducidad ?? row.fecha_caducidad ?? '').trim(),
      descripcion: String(row.descripcion ?? ''),
    }))
  } catch {
    return []
  }
}

const persistRows = (rows, syncCompras = false) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(rows))
  window.dispatchEvent(new Event('almacen2-ems-updated'))
  if (syncCompras) syncEmsFaltantesToCompras()
}

const getEstadoClass = (estado) => {
  if (estado === 'Disponible') return ' estado-uso'
  if (estado === 'En uso') return ' estado-inspeccion'
  if (estado === 'Bajo stock') return ' estado-critico'
  if (estado === 'Caducado') return ' estado-sospechoso'
  if (estado === 'Cuarentena') return ' estado-cuarentena'
  return ''
}

const rowMatchesFilter = (row, filter) => {
  if (!filter) return true
  return [
    String(row.id),
    row.nombre,
    row.categoria,
    row.presentacion,
    row.empaque,
    row.marca,
    row.minStock,
    row.estado,
    row.fechaCaducidad,
    row.tipo,
    row.descripcion,
  ]
    .join(' ')
    .toLowerCase()
    .includes(filter)
}

const catalogItems = (tipo) => (tipo === 'material' ? DefaultMateriales : DefaultEMS)

const namesByCategory = (tipo) => {
  const seen = new Set()
  const groups = new Map()
  for (const item of catalogItems(tipo)) {
    if (seen.has(item.nombre)) continue
    seen.add(item.nombre)
    if (!groups.has(item.categoria)) groups.set(item.categoria, [])
    groups.get(item.categoria).push(item.nombre)
  }
  return [...groups.entries()].map(([categoria, nombres]) => ({ categoria, nombres }))
}

const presentationsFor = (nombre, tipo) =>
  catalogItems(tipo).filter((item) => item.nombre === nombre)

export default function Meds({
  onLogout,
  onOpenPerfil,
  perfilMenuLabel = 'Perfil',
  username = '',
}) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [filterOpen, setFilterOpen] = useState(false)
  const [filterText, setFilterText] = useState('')
  const [catalog, setCatalog] = useState('medicamento')
  const [actionMode, setActionMode] = useState(null)
  const [selectedRowId, setSelectedRowId] = useState(null)
  const [rows, setRows] = useState(loadRows)
  const [activePage, setActivePage] = useState(1)
  const [panelMinimized, setPanelMinimized] = useState(false)
  const [saveLabel, setSaveLabel] = useState('Guardar')
  const menuRef = useRef(null)
  const filterRef = useRef(null)
  const mexicoNow = useInternetMexicoTime()

  const catalogRows = rows.filter((row) => row.tipo === catalog)
  const normalizedFilter = filterText.trim().toLowerCase()
  const visibleRows = catalogRows.filter((row) => rowMatchesFilter(row, normalizedFilter))
  const totalPages = Math.max(1, Math.ceil(visibleRows.length / ROWS_PER_PAGE))
  const currentPage = Math.min(activePage, totalPages)
  const paginatedRows = visibleRows.slice(
    (currentPage - 1) * ROWS_PER_PAGE,
    currentPage * ROWS_PER_PAGE
  )
  const emptySlotCount = Math.max(0, ROWS_PER_PAGE - paginatedRows.length)
  const selectedRow = rows.find((row) => row.id === selectedRowId) ?? null
  const stockBajo = catalogRows.filter((row) => isEmsLow(row)).length
  const isRowEditable = (rowId) =>
    selectedRowId === rowId && (actionMode === 'add' || actionMode === 'edit')

  const updateRow = (rowId, patch) => {
    setRows((prev) =>
      prev.map((row) => {
        if (row.id !== rowId) return row
        const next = { ...row, ...patch }
        const bajo = isEmsLow(next)
        if (bajo && next.estado === 'Disponible') next.estado = 'Bajo stock'
        if (!bajo && next.estado === 'Bajo stock') next.estado = 'Disponible'
        return next
      })
    )
  }

  const applyNombre = (rowId, nombre, tipo = catalog) => {
    const options = presentationsFor(nombre, tipo)
    const first = options[0]
    updateRow(rowId, {
      nombre,
      categoria: first?.categoria ?? '',
      presentacion: '',
      empaque: first?.empaque || 'Unidad',
      tipo: first?.tipo || tipo,
      marca: (first?.tipo || tipo) === 'material' ? '' : first?.marca || '',
    })
  }

  const applyPresentacion = (rowId, presentacion, nombre, tipo = catalog) => {
    const item = presentationsFor(nombre, tipo).find((entry) => entry.presentacion === presentacion)
    updateRow(rowId, {
      presentacion,
      empaque: item?.empaque || 'Unidad',
      categoria: item?.categoria || '',
      marca: tipo === 'material' ? '' : item?.marca || '',
    })
  }

  const handleAdd = () => {
    if (actionMode === 'add') {
      persistRows(rows, true)
      setActionMode(null)
      return
    }
    const nextId = rows.reduce((max, row) => Math.max(max, row.id), 0) + 1
    const nextRows = [
      ...rows,
      {
        id: nextId,
        nombre: '',
        categoria: '',
        presentacion: '',
        empaque: 'Unidad',
        tipo: catalog,
        marca: '',
        stock: 0,
        minStock: 0,
        estado: 'Disponible',
        fechaCaducidad: '',
        descripcion: '',
      },
    ]
    setRows(nextRows)
    setFilterText('')
    setActionMode('add')
    setSelectedRowId(nextId)
    setPanelMinimized(false)
    setActivePage(Math.max(1, Math.ceil((catalogRows.length + 1) / ROWS_PER_PAGE)))
  }

  const handleRemove = () => {
    if (actionMode === 'remove') {
      if (selectedRowId == null) {
        setActionMode(null)
        return
      }
      const next = rows.filter((row) => row.id !== selectedRowId)
      setRows(next)
      persistRows(next, true)
      setSelectedRowId(null)
      setActionMode(null)
      return
    }
    setActionMode('remove')
    setSelectedRowId(null)
  }

  const handleEdit = () => {
    if (actionMode === 'edit') {
      persistRows(rows, true)
      setActionMode(null)
      setSelectedRowId(null)
      return
    }
    setActionMode('edit')
    setSelectedRowId(null)
  }

  const handleSave = () => {
    persistRows(rows, true)
    setActionMode(null)
    setSaveLabel('Guardado')
    window.setTimeout(() => setSaveLabel('Guardar'), 1500)
  }

  useEffect(() => {
    persistRows(rows)
  }, [rows])

  useEffect(() => {
    setActivePage(1)
    setSelectedRowId(null)
    setActionMode(null)
  }, [catalog, normalizedFilter])

  useEffect(() => {
    if (!menuOpen) return
    const onClick = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) setMenuOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [menuOpen])

  useEffect(() => {
    if (!filterOpen) return
    const onClick = (event) => {
      if (filterRef.current && !filterRef.current.contains(event.target)) setFilterOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [filterOpen])

  return (
    <div className="main1-page meds-page">
      <header>
        <h1 className="header-page-title">EMS</h1>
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
          ) : null}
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
              <div className="inventario-total-box">
                <span>{catalog === 'medicamento' ? 'Medicamentos' : 'Materiales'}</span>
                <strong>{catalogRows.length}</strong>
              </div>
              <div className="fecha-hoy-box">
                <span>Falta pedir</span>
                <strong>{stockBajo}</strong>
              </div>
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
                  <button type="button" className="filter-toggle" onClick={() => setFilterOpen(true)}>
                    Filtro
                  </button>
                )}
              </div>
              <button
                type="button"
                className={`admin-action-box${catalog === 'medicamento' ? ' active' : ''}`}
                onClick={() => setCatalog('medicamento')}
              >
                Medicamentos
              </button>
              <button
                type="button"
                className={`admin-action-box${catalog === 'material' ? ' active' : ''}`}
                onClick={() => setCatalog('material')}
              >
                Materiales
              </button>
              <button
                type="button"
                className={`admin-action-box${actionMode === 'add' ? ' active' : ''}`}
                onClick={handleAdd}
              >
                {actionMode === 'add' ? 'Confirmar' : 'Añadir'}
              </button>
              <button
                type="button"
                className={`admin-action-box${actionMode === 'remove' ? ' active' : ''}`}
                onClick={handleRemove}
              >
                {actionMode === 'remove' && selectedRowId != null ? 'Confirmar' : 'Quitar'}
              </button>
              <button
                type="button"
                className={`admin-action-box${actionMode === 'edit' ? ' active' : ''}`}
                onClick={handleEdit}
              >
                {actionMode === 'edit' && selectedRowId != null ? 'Confirmar' : 'Editar'}
              </button>
              <button type="button" className="admin-action-box" onClick={handleSave}>
                {saveLabel}
              </button>
            </div>
          </div>

          <div className={`dashboard-body${panelMinimized ? ' panel-minimized' : ''}`}>
            <div className="dashboard-grid">
              <div className="dashboard-grid-scroll">
                <div className="dashboard-grid-header">
                  {GRID_HEADERS.map((label) => (
                    <div
                      key={label}
                      className={`dashboard-cell header${label === 'ID' ? ' number' : ''}`}
                    >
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
                      onClick={() => {
                        setSelectedRowId(row.id)
                        setPanelMinimized(false)
                      }}
                    >
                      <div className="dashboard-cell number">{row.id}</div>
                      <div className="dashboard-cell">
                        {editable ? (
                          <select
                            value={row.nombre}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => applyNombre(row.id, e.target.value)}
                            aria-label="Artículo"
                          >
                            <option value="">Seleccionar</option>
                            {namesByCategory(catalog).map((group) => (
                              <optgroup key={group.categoria} label={group.categoria}>
                                {group.nombres.map((nombre) => (
                                  <option key={nombre} value={nombre}>
                                    {nombre}
                                  </option>
                                ))}
                              </optgroup>
                            ))}
                          </select>
                        ) : (
                          row.nombre || '—'
                        )}
                      </div>
                      <div className="dashboard-cell">{row.categoria || '—'}</div>
                      <div className="dashboard-cell">
                        {editable ? (
                          <select
                            value={row.presentacion}
                            disabled={!row.nombre}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => applyPresentacion(row.id, e.target.value, row.nombre)}
                            aria-label="Presentación"
                          >
                            <option value="">Seleccionar</option>
                            {presentationsFor(row.nombre, row.tipo || catalog).map((item) => (
                              <option key={`${item.nombre}-${item.presentacion}`} value={item.presentacion}>
                                {item.presentacion || 'Sin presentación'}
                              </option>
                            ))}
                          </select>
                        ) : (
                          row.presentacion || '—'
                        )}
                      </div>
                      <div className="dashboard-cell">{row.empaque || '—'}</div>
                      <div className="dashboard-cell stock-col">
                        {editable ? (
                          <input
                            type="text"
                            inputMode="numeric"
                            value={row.stock}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => {
                              const raw = e.target.value
                              if (raw === '') {
                                updateRow(row.id, { stock: 0 })
                                return
                              }
                              if (!/^\d+$/.test(raw)) return
                              updateRow(row.id, { stock: Number.parseInt(raw, 10) })
                            }}
                            aria-label="Stock"
                          />
                        ) : (
                          row.stock
                        )}
                      </div>
                      <div className="dashboard-cell stock-col">
                        {editable ? (
                          <input
                            type="text"
                            inputMode="numeric"
                            value={row.minStock}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => {
                              const raw = e.target.value
                              if (raw === '') {
                                updateRow(row.id, { minStock: 0 })
                                return
                              }
                              if (!/^\d+$/.test(raw)) return
                              updateRow(row.id, { minStock: Number.parseInt(raw, 10) })
                            }}
                            aria-label="Stock mínimo"
                          />
                        ) : (
                          row.minStock
                        )}
                      </div>
                      <div className={`dashboard-cell${isEmsLow(row) ? ' estado-col estado-critico' : ''}`}>
                        {emsFaltante(row) || '—'}
                      </div>
                      <div className={`dashboard-cell estado-col${getEstadoClass(row.estado)}`}>
                        {editable ? (
                          <select
                            value={row.estado}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => updateRow(row.id, { estado: e.target.value })}
                            aria-label="Estado"
                          >
                            {ESTADOS.map((estado) => (
                              <option key={estado} value={estado}>
                                {estado}
                              </option>
                            ))}
                          </select>
                        ) : (
                          row.estado
                        )}
                      </div>
                      <div className="dashboard-cell">
                        {editable ? (
                          <input
                            type="date"
                            value={row.fechaCaducidad}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => updateRow(row.id, { fechaCaducidad: e.target.value })}
                            aria-label="Fecha de caducidad"
                          />
                        ) : (
                          row.fechaCaducidad || '—'
                        )}
                      </div>
                    </div>
                  )
                })}
                {Array.from({ length: emptySlotCount }, (_, index) => (
                  <div key={`empty-${currentPage}-${index}`} className="dashboard-grid-row empty-slot">
                    {GRID_HEADERS.map((label) => (
                      <div
                        key={label}
                        className={`dashboard-cell empty${label === 'ID' ? ' number' : ''}${
                          label === 'Estado' ? ' estado-col' : ''
                        }`}
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>

            <aside className={`dashboard-panel${panelMinimized ? ' minimized' : ''}`}>
              <div className="dashboard-panel-toolbar">
                {!panelMinimized ? (
                  <button type="button" className="dashboard-panel-save" onClick={handleSave}>
                    {saveLabel}
                  </button>
                ) : null}
                <button
                  type="button"
                  className="dashboard-panel-toggle"
                  onClick={() => setPanelMinimized((open) => !open)}
                >
                  {panelMinimized ? 'Panel' : 'Minimizar'}
                </button>
              </div>
              {!panelMinimized &&
                (selectedRow ? (
                  <>
                    <h2 className="dashboard-panel-title">
                      {selectedRow.tipo === 'material' ? 'Material' : 'Medicamento'} {selectedRow.id}
                    </h2>
                    <div className="dashboard-panel-fields">
                      <div className="dashboard-panel-item">
                        <span>Artículo</span>
                        <strong>{selectedRow.nombre || '—'}</strong>
                      </div>
                      <div className="dashboard-panel-item">
                        <span>Categoría</span>
                        <strong>{selectedRow.categoria || '—'}</strong>
                      </div>
                      {selectedRow.tipo !== 'material' ? (
                        <div className="dashboard-panel-item">
                          <span>Marca</span>
                          <select
                            value={selectedRow.marca || ''}
                            onChange={(e) => updateRow(selectedRow.id, { marca: e.target.value })}
                            aria-label="Marca"
                          >
                            <option value="">Seleccionar marca</option>
                            {MARCAS_EMS.map((marca) => (
                              <option key={marca} value={marca}>
                                {marca}
                              </option>
                            ))}
                          </select>
                        </div>
                      ) : null}
                      <div className="dashboard-panel-item">
                        <span>Presentación</span>
                        <select
                          value={selectedRow.presentacion}
                          disabled={!selectedRow.nombre}
                          onChange={(e) =>
                            applyPresentacion(
                              selectedRow.id,
                              e.target.value,
                              selectedRow.nombre,
                              selectedRow.tipo
                            )
                          }
                          aria-label="Presentación"
                        >
                          <option value="">Seleccionar presentación</option>
                          {presentationsFor(selectedRow.nombre, selectedRow.tipo).map((item) => (
                            <option
                              key={`${item.nombre}-${item.presentacion}`}
                              value={item.presentacion}
                            >
                              {item.presentacion || 'Sin presentación'}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="dashboard-panel-item">
                        <span>Empaque</span>
                        <strong>{selectedRow.empaque || '—'}</strong>
                      </div>
                      <div className="dashboard-panel-item">
                        <span>Stock</span>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={selectedRow.stock}
                          onChange={(e) => {
                            const raw = e.target.value
                            if (raw === '' || /^\d+$/.test(raw)) {
                              updateRow(selectedRow.id, { stock: raw === '' ? 0 : Number.parseInt(raw, 10) })
                            }
                          }}
                          aria-label="Stock"
                        />
                      </div>
                      <div className="dashboard-panel-item">
                        <span>Stock mínimo</span>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={selectedRow.minStock}
                          onChange={(e) => {
                            const raw = e.target.value
                            if (raw === '' || /^\d+$/.test(raw)) {
                              updateRow(selectedRow.id, {
                                minStock: raw === '' ? 0 : Number.parseInt(raw, 10),
                              })
                            }
                          }}
                          aria-label="Stock mínimo"
                        />
                      </div>
                      <div className="dashboard-panel-item">
                        <span>Estado</span>
                        <strong className={`dashboard-panel-estado${getEstadoClass(selectedRow.estado)}`}>
                          {selectedRow.estado}
                        </strong>
                      </div>
                      <div className="dashboard-panel-item">
                        <span>Fecha de caducidad</span>
                        <input
                          type="date"
                          value={selectedRow.fechaCaducidad}
                          onChange={(e) =>
                            updateRow(selectedRow.id, { fechaCaducidad: e.target.value })
                          }
                          aria-label="Fecha de caducidad"
                        />
                      </div>
                    </div>
                    <div className="dashboard-panel-description">
                      <span>Notas</span>
                      <textarea
                        value={selectedRow.descripcion}
                        onChange={(e) => updateRow(selectedRow.id, { descripcion: e.target.value })}
                        placeholder="Lote,  ubicación o incidencias"
                        rows={4}
                        aria-label="Notas del artículo"
                      />
                    </div>
                  </>
                ) : (
                  <p className="dashboard-panel-empty">Selecciona un artículo EMS</p>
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
