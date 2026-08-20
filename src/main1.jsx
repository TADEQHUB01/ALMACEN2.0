import { useEffect, useRef, useState } from 'react'
import gobiernoLogo from './assets/GOBIERNO.jpg'
import loginIcon from './assets/login.svg'
import lupaIcon from './assets/Lupasvg.svg'
import { inspectAndSanitizeImage } from './inspectImage.js'
import './main1.css'

const GRID_HEADERS = ['id', 'Estado', 'Horas totales', '4', '5', '6', '7', 'imagen']
const FIELD_COUNT = 6
const IMAGE_FIELD_INDEX = 5
const ROWS_PER_PAGE = 16
const ESTADOS = ['Cuarentena', 'Inspección', 'Uso']
const IMAGE_ACCEPT = 'image/png,image/jpeg,.png,.jpg,.jpeg'

const isAllowedImageFile = (file) => {
  if (!(file instanceof File)) return false
  const name = file.name.toLowerCase()
  const validName = name.endsWith('.png') || name.endsWith('.jpg') || name.endsWith('.jpeg')
  const validType = !file.type || file.type === 'image/png' || file.type === 'image/jpeg'
  return validName && validType
}

const isImageData = (value) =>
  typeof value === 'string' &&
  (value.startsWith('data:image/png;base64,') || value.startsWith('data:image/jpeg;base64,'))

const INITIAL_ROWS = [
  { id: 1, estado: 'Cuarentena', descripcion: '', fields: ['10', '', '', '', '', ''] },
  { id: 2, estado: 'Inspección', descripcion: '', fields: ['25', '', '', '', '', ''] },
]

const getRowField = (row, index) => row.fields?.[index] ?? ''

const rowMatchesFilter = (row, filter) => {
  if (!filter) return true

  const searchable = [
    String(row.id),
    row.estado ?? '',
    row.descripcion ?? '',
    ...Array.from({ length: FIELD_COUNT }, (_, index) => {
      const value = getRowField(row, index)
      if (index === IMAGE_FIELD_INDEX && isImageData(value)) return ''
      return value
    }),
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
  const [actionMode, setActionMode] = useState(null)
  const [selectedRowId, setSelectedRowId] = useState(null)
  const [rows, setRows] = useState(INITIAL_ROWS)
  const [imageError, setImageError] = useState('')
  const [panelMinimized, setPanelMinimized] = useState(false)
  const menuRef = useRef(null)
  const filterRef = useRef(null)
  const skipFilterPageResetRef = useRef(false)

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
    (actionMode === 'add' || actionMode === 'edit') && selectedRowId === rowId

  const updateRowEstado = (rowId, estado) => {
    setRows((prev) => prev.map((row) => (row.id === rowId ? { ...row, estado } : row)))
  }

  const updateRowDescripcion = (rowId, descripcion) => {
    setRows((prev) => prev.map((row) => (row.id === rowId ? { ...row, descripcion } : row)))
  }

  const updateRowField = (rowId, index, value) => {
    setRows((prev) =>
      prev.map((row) => {
        if (row.id !== rowId) return row
        const fields = [...(row.fields ?? [])]
        fields[index] = value
        return { ...row, fields }
      })
    )
  }

  const handleImageUpload = async (rowId, file) => {
    if (!file) return

    setImageError('')

    if (!isAllowedImageFile(file)) {
      setImageError('Solo se permiten archivos PNG o JPG')
      return
    }

    try {
      const safeImage = await inspectAndSanitizeImage(file)
      updateRowField(rowId, IMAGE_FIELD_INDEX, safeImage)
    } catch (error) {
      setImageError(error instanceof Error ? error.message : 'No se pudo inspeccionar la imagen')
    }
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

  const handleSelectRow = (rowId) => {
    if (actionMode === 'add') return
    setImageError('')
    setSelectedRowId(rowId)
    setPanelMinimized(false)
  }

  const handleAddPiece = () => {
    if (actionMode === 'add') {
      setActionMode(null)
      setSelectedRowId(null)
      return
    }

    const nextId = rows.reduce((max, row) => Math.max(max, row.id), 0) + 1
    const nextRows = [
      ...rows,
      {
        id: nextId,
        estado: 'Cuarentena',
        descripcion: '',
        fields: Array.from({ length: FIELD_COUNT }, () => ''),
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

  useEffect(() => {
    if (activePage > totalPages) {
      setActivePage(totalPages)
    }
  }, [activePage, totalPages])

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
            <button
              type="button"
              className={`admin-action-box${actionMode === 'add' ? ' active' : ''}`}
              onClick={handleAddPiece}
            >
              {actionMode === 'add' ? 'Confirmar' : 'Añadir pieza'}
            </button>
            <button
              type="button"
              className={`admin-action-box${actionMode === 'remove' ? ' active' : ''}`}
              onClick={handleRemoveClick}
            >
              {actionMode === 'remove' && selectedRowId !== null ? 'Confirmar' : 'Quitar pieza'}
            </button>
            <button
              type="button"
              className={`admin-action-box${actionMode === 'edit' ? ' active' : ''}`}
              onClick={handleEditClick}
            >
              {actionMode === 'edit' && selectedRowId !== null ? 'Confirmar' : 'Editar pieza'}
            </button>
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
                    <div
                      className={`dashboard-cell estado-col${
                        row.estado === 'Inspección' ? ' estado-inspeccion' : ''
                      }${row.estado === 'Uso' ? ' estado-uso' : ''}`}
                    >
                      {editable ? (
                        <select
                          value={row.estado || 'Cuarentena'}
                          onChange={(e) => updateRowEstado(row.id, e.target.value)}
                          onClick={(e) => e.stopPropagation()}
                          aria-label="Estado"
                        >
                          {ESTADOS.map((estado) => (
                            <option key={estado} value={estado}>
                              {estado}
                            </option>
                          ))}
                        </select>
                      ) : (
                        row.estado ?? ''
                      )}
                    </div>
                    {Array.from({ length: FIELD_COUNT }, (_, index) => {
                      const value = getRowField(row, index)
                      const isImage = index === IMAGE_FIELD_INDEX

                      return (
                      <div
                        key={`${row.id}-${index}`}
                        className={`dashboard-cell${isImage ? ' imagen-col' : ''}`}
                      >
                        {isImage ? (
                          editable ? (
                            <label
                              className="cell-image-upload"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {isImageData(value) ? (
                                <img src={value} alt="" />
                              ) : (
                                <span>PNG/JPG</span>
                              )}
                              <input
                                type="file"
                                accept={IMAGE_ACCEPT}
                                onChange={(e) => {
                                  handleImageUpload(row.id, e.target.files?.[0])
                                  e.target.value = ''
                                }}
                              />
                            </label>
                          ) : isImageData(value) ? (
                            <img src={value} alt="" className="cell-image-thumb" />
                          ) : null
                        ) : editable ? (
                          <input
                            type="text"
                            value={value}
                            onChange={(e) => updateRowField(row.id, index, e.target.value)}
                            onClick={(e) => e.stopPropagation()}
                            aria-label={GRID_HEADERS[index + 2]}
                          />
                        ) : (
                          value
                        )}
                      </div>
                      )
                    })}
                  </div>
                )
              })}
              {Array.from({ length: emptySlotCount }, (_, index) => (
                <div key={`empty-${activePage}-${index}`} className="dashboard-grid-row empty-slot">
                  {GRID_HEADERS.map((label) => (
                    <div
                      key={label}
                      className={`dashboard-cell empty${label === 'imagen' ? ' imagen-col' : ''}${
                        label === 'id' ? ' number' : ''
                      }${label === 'Estado' ? ' estado-col' : ''}`}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>
          {/*
            Panel derecho de detalle de pieza.
            Muestra estado, campos, descripción e imagen de la fila seleccionada.
            Funciones:
            - handleSelectRow: elige la pieza al pulsar una fila
            - updateRowDescripcion: guarda el texto del cuadro Descripción
            - handleImageUpload: sube PNG/JPG al panel y a la columna imagen
            - inspectAndSanitizeImage: validación del archivo en src/inspectImage.js
            - selectedRow / selectedRowId: datos que pinta este panel
            - panelMinimized / setPanelMinimized: minimizar o volver a abrir el panel
          */}
          <aside className={`dashboard-panel${panelMinimized ? ' minimized' : ''}`}>
            <button
              type="button"
              className="dashboard-panel-toggle"
              onClick={() => setPanelMinimized((open) => !open)}
              aria-expanded={!panelMinimized}
              aria-label={panelMinimized ? 'Mostrar panel' : 'Minimizar panel'}
            >
              {panelMinimized ? 'Panel' : 'Minimizar'}
            </button>
            {!panelMinimized && (
              selectedRow ? (
              <>
                <h2 className="dashboard-panel-title">Pieza {selectedRow.id}</h2>
                <div className="dashboard-panel-fields">
                  <div className="dashboard-panel-item">
                    <span>Estado</span>
                    <strong
                      className={`dashboard-panel-estado${
                        selectedRow.estado === 'Inspección' ? ' estado-inspeccion' : ''
                      }${selectedRow.estado === 'Uso' ? ' estado-uso' : ''}`}
                    >
                      {selectedRow.estado || '—'}
                    </strong>
                  </div>
                  <div className="dashboard-panel-item">
                    <span>Horas totales</span>
                    <strong>{getRowField(selectedRow, 0) || '—'}</strong>
                  </div>
                  <div className="dashboard-panel-item">
                    <span>4</span>
                    <strong>{getRowField(selectedRow, 1) || '—'}</strong>
                  </div>
                  <div className="dashboard-panel-item">
                    <span>5</span>
                    <strong>{getRowField(selectedRow, 2) || '—'}</strong>
                  </div>
                  <div className="dashboard-panel-item">
                    <span>6</span>
                    <strong>{getRowField(selectedRow, 3) || '—'}</strong>
                  </div>
                  <div className="dashboard-panel-item">
                    <span>7</span>
                    <strong>{getRowField(selectedRow, 4) || '—'}</strong>
                  </div>
                </div>
                <div className="dashboard-panel-description">
                  <span>Descripción</span>
                  <textarea
                    value={selectedRow.descripcion ?? ''}
                    onChange={(e) => updateRowDescripcion(selectedRow.id, e.target.value)}
                    placeholder="Escribe una descripción de la pieza"
                    rows={4}
                    aria-label="Descripción de la pieza"
                  />
                </div>
                <div className="dashboard-panel-image">
                  <span>Imagen</span>
                  <label className="dashboard-panel-image-box">
                    {isImageData(getRowField(selectedRow, IMAGE_FIELD_INDEX)) ? (
                      <img
                        src={getRowField(selectedRow, IMAGE_FIELD_INDEX)}
                        alt={`Pieza ${selectedRow.id}`}
                      />
                    ) : (
                      'Subir PNG o JPG'
                    )}
                    <input
                      type="file"
                      accept={IMAGE_ACCEPT}
                      onChange={(e) => {
                        handleImageUpload(selectedRow.id, e.target.files?.[0])
                        e.target.value = ''
                      }}
                    />
                  </label>
                  {imageError ? <p className="dashboard-panel-image-error">{imageError}</p> : null}
                </div>
              </>
              ) : (
              <p className="dashboard-panel-empty">Selecciona una pieza</p>
              )
            )}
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
