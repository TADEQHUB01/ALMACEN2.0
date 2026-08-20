import { useEffect, useRef, useState } from 'react'
import gobiernoLogo from './assets/GOBIERNO.jpg'
import loginIcon from './assets/login.svg'
import lupaIcon from './assets/Lupasvg.svg'
import { inspectAndSanitizeImage } from './inspectImage.js'
import {
  ensureInternetDate,
  formatFechaHoy,
  formatMexicoStamp,
  useInternetMexicoTime,
} from './internetTime.js'
import { responsableOptions } from './responsables.js'
import './main1.css'

const GRID_HEADERS = ['ID', 'Componente', 'Estado', 'Horas totales', 'Responsable de Mantenimiento', 'Stock', 'N/P', 'N/S', 'Imagen']
const STOCK_HEADERS = ['ID', 'Componente', 'Estado', 'Horas totales', 'Valor', 'Stock', 'N/P', 'N/S', 'Imagen']
const FIELD_COUNT = 8
const IMAGE_FIELD_INDEX = 5
const COMPONENTE_FIELD_INDEX = 1
const HORAS_FIELD_INDEX = 0
const COSTO_FIELD_INDEX = 2
const STOCK_FIELD_INDEX = 3
const NS_FIELD_INDEX = 4
const RESPONSABLE_FIELD_INDEX = 6
const NP_FIELD_INDEX = 7
const ROWS_PER_PAGE = 16
const ESTADOS = ['Cuarentena', 'Inspección', 'Uso', 'Crítico'] // estados de la pieza
const IMAGE_ACCEPT = 'image/png,image/jpeg,.png,.jpg,.jpeg'
const STORAGE_KEY = 'almacen2-piezas'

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
  { id: 1, estado: 'Cuarentena', descripcion: '', minStock: 0, reportes: [], fields: ['10', '', '', '', '', '', '', ''] },
  { id: 2, estado: 'Inspección', descripcion: '', minStock: 0, reportes: [], fields: ['25', '', '', '', '', '', '', ''] },
]

const padFields = (fields) =>
  Array.from({ length: FIELD_COUNT }, (_, index) => fields?.[index] ?? '')

const formatReporteFecha = (value) => formatMexicoStamp(value)

const displayValue = (value) => {
  const text = String(value ?? '').trim()
  return text || '—'
}

const buildReporteSnapshot = (row) => ({
  componente: getRowField(row, COMPONENTE_FIELD_INDEX),
  estado: row.estado ?? '',
  horas: getRowField(row, HORAS_FIELD_INDEX),
  responsable: getRowField(row, RESPONSABLE_FIELD_INDEX),
  descripcion: row.descripcion ?? '',
  ns: getRowField(row, NS_FIELD_INDEX),
  np: getRowField(row, NP_FIELD_INDEX),
  imagen: getRowField(row, IMAGE_FIELD_INDEX),
})

const loadStoredRows = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return INITIAL_ROWS
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed) || parsed.length === 0) return INITIAL_ROWS
    return parsed.map((row) => ({
      ...row,
      minStock: Number.isFinite(Number(row.minStock)) ? Number(row.minStock) : 0,
      fields: padFields(row.fields),
      reportes: Array.isArray(row.reportes) ? row.reportes : [],
    }))
  } catch {
    return INITIAL_ROWS
  }
}

const getRowField = (row, index) => row.fields?.[index] ?? ''

const parseStock = (value) => {
  const parsed = Number.parseInt(String(value).trim(), 10)
  return Number.isFinite(parsed) ? parsed : 0
}

const isStockLow = (row) => {
  const minStock = Number(row.minStock) || 0
  if (minStock <= 0) return false
  return parseStock(getRowField(row, STOCK_FIELD_INDEX)) <= minStock
}

const isStockNear = (row) => {
  const minStock = Number(row.minStock) || 0
  if (minStock <= 0 || isStockLow(row)) return false
  const stock = parseStock(getRowField(row, STOCK_FIELD_INDEX))
  return stock <= Math.ceil(minStock * 1.1)
}

const getStockAlertClass = (row) => {
  if (isStockLow(row)) return ' stock-low'
  if (isStockNear(row)) return ' stock-near'
  return ''
}

const parseCosto = (value) => {
  const raw = String(value ?? '').trim().replace(/[$\s]/g, '')
  if (!raw) return 0

  const normalized =
    raw.includes(',') && raw.includes('.')
      ? raw.replace(/,/g, '')
      : raw.replace(',', '.')
  const parsed = Number.parseFloat(normalized)
  return Number.isFinite(parsed) ? Math.round(parsed * 100) / 100 : 0
}

const formatCostoAmount = (value) => {
  if (value === '' || value == null) return ''
  return `$${parseCosto(value).toFixed(2)}`
}

const maskCostoInput = (raw) => {
  let next = String(raw).replace(/[^\d.]/g, '')
  const dot = next.indexOf('.')
  if (dot !== -1) {
    next = `${next.slice(0, dot + 1)}${next.slice(dot + 1).replace(/\./g, '')}`
    const [integerPart, decimalPart = ''] = next.split('.')
    next = `${integerPart}.${decimalPart.slice(0, 2)}`
  }
  return next
}

const getEstadoClass = (estado) => { // colores CSS de cada estado
  if (estado === 'Cuarentena') return ' estado-cuarentena'
  if (estado === 'Inspección') return ' estado-inspeccion'
  if (estado === 'Uso') return ' estado-uso'
  if (estado === 'Crítico') return ' estado-critico'
  return ''
}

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

export default function Main1({
  onLogout,
  onBack,
  onOpenEntradas,
  canEdit = true,
  readOnly = false,
  hidePanel = false,
  inventoryValue = false,
  editCostoOnly = false,
}) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [activePage, setActivePage] = useState(1)
  const [filterOpen, setFilterOpen] = useState(false)
  const [filterText, setFilterText] = useState('')
  const [actionMode, setActionMode] = useState(null)
  const [selectedRowId, setSelectedRowId] = useState(null)
  const [rows, setRows] = useState(loadStoredRows)
  const [imageError, setImageError] = useState('')
  const [panelMinimized, setPanelMinimized] = useState(false)
  const [saveLabel, setSaveLabel] = useState('Guardar')
  const [historyOpen, setHistoryOpen] = useState(false)
  const [reporteDraft, setReporteDraft] = useState('')
  const menuRef = useRef(null)
  const filterRef = useRef(null)
  const skipFilterPageResetRef = useRef(false)
  const mexicoNow = useInternetMexicoTime()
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
  const gridHeaders = inventoryValue ? STOCK_HEADERS : GRID_HEADERS

  const getInventoryValor = (row) => {
    const unit = parseCosto(getRowField(row, COSTO_FIELD_INDEX))
    const qty = parseStock(getRowField(row, STOCK_FIELD_INDEX))
    return unit * qty
  }

  const totalInventario = rows.reduce((sum, row) => sum + getInventoryValor(row), 0)

  const isRowEditable = (rowId) =>
    !readOnly &&
    !editCostoOnly &&
    selectedRowId === rowId &&
    (actionMode === 'add' || (canEdit && actionMode === 'edit'))

  const isCostoEditable = (rowId) =>
    selectedRowId === rowId &&
    (editCostoOnly
      ? actionMode === 'edit'
      : isRowEditable(rowId))

  const updateRowEstado = (rowId, estado) => {
    setRows((prev) => prev.map((row) => (row.id === rowId ? { ...row, estado } : row)))
  }

  const updateRowDescripcion = (rowId, descripcion) => {
    setRows((prev) => prev.map((row) => (row.id === rowId ? { ...row, descripcion } : row)))
  }

  const addReporte = async (rowId, texto) => {
    const trimmed = texto.trim()
    const now = await ensureInternetDate()
    if (!now) return

    setRows((prev) =>
      prev.map((row) => {
        if (row.id !== rowId) return row
        const reportes = Array.isArray(row.reportes) ? row.reportes : []
        return {
          ...row,
          reportes: [
            {
              id: now.getTime(),
              fecha: now.toISOString(),
              texto: trimmed,
              ...buildReporteSnapshot(row),
            },
            ...reportes,
          ],
        }
      })
    )
    setReporteDraft('')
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

  const setStockValue = (rowId, raw) => {
    if (raw === '') {
      updateRowField(rowId, STOCK_FIELD_INDEX, '')
      return
    }

    if (!/^\d+$/.test(raw)) return
    updateRowField(rowId, STOCK_FIELD_INDEX, String(Number.parseInt(raw, 10)))
  }

  const bumpStock = (rowId, current, delta) => {
    updateRowField(rowId, STOCK_FIELD_INDEX, String(Math.max(0, parseStock(current) + delta)))
  }

  const setMinStockValue = (rowId, raw) => {
    if (raw === '') {
      setRows((prev) => prev.map((row) => (row.id === rowId ? { ...row, minStock: 0 } : row)))
      return
    }

    if (!/^\d+$/.test(raw)) return
    setRows((prev) =>
      prev.map((row) =>
        row.id === rowId ? { ...row, minStock: Number.parseInt(raw, 10) } : row
      )
    )
  }

  const bumpMinStock = (rowId, current, delta) => {
    setRows((prev) =>
      prev.map((row) =>
        row.id === rowId ? { ...row, minStock: Math.max(0, parseStock(current) + delta) } : row
      )
    )
  }

  const renderMinStockControl = (rowId, current, editable) => {
    const value = current ? String(current) : ''

    if (!editable) {
      return value || '—'
    }

    return (
      <div className="stock-control" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="stock-btn"
          onClick={() => bumpMinStock(rowId, current, -1)}
          aria-label="Bajar min stock"
        >
          −
        </button>
        <input
          type="text"
          inputMode="numeric"
          value={value}
          onChange={(e) => setMinStockValue(rowId, e.target.value)}
          aria-label="Min stock"
        />
        <button
          type="button"
          className="stock-btn"
          onClick={() => bumpMinStock(rowId, current, 1)}
          aria-label="Subir min stock"
        >
          +
        </button>
      </div>
    )
  }

  const setCostoValue = (rowId, raw) => {
    updateRowField(rowId, COSTO_FIELD_INDEX, maskCostoInput(raw))
  }

  const commitCostoValue = (rowId, raw) => {
    if (raw === '' || raw === '.') {
      updateRowField(rowId, COSTO_FIELD_INDEX, '')
      return
    }

    updateRowField(rowId, COSTO_FIELD_INDEX, parseCosto(raw).toFixed(2))
  }

  const renderCostoControl = (rowId, current, editable) => {
    if (!editable) {
      return formatCostoAmount(current) || '—'
    }

    return (
      <div className="costo-control" onClick={(e) => e.stopPropagation()}>
        <span>$</span>
        <input
          type="text"
          inputMode="decimal"
          value={current}
          onChange={(e) => setCostoValue(rowId, e.target.value)}
          onBlur={() => commitCostoValue(rowId, current)}
          placeholder="0.00"
          aria-label="Costo"
        />
      </div>
    )
  }

  const renderStockControl = (rowId, current, editable) => {
    if (!editable) {
      return current || '—'
    }

    return (
      <div className="stock-control" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="stock-btn"
          onClick={() => bumpStock(rowId, current, -1)}
          aria-label="Quitar stock"
        >
          −
        </button>
        <input
          type="text"
          inputMode="numeric"
          value={current}
          onChange={(e) => setStockValue(rowId, e.target.value)}
          aria-label="Stock"
        />
        <button
          type="button"
          className="stock-btn"
          onClick={() => bumpStock(rowId, current, 1)}
          aria-label="Añadir stock"
        >
          +
        </button>
      </div>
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
    setReporteDraft('')
  }

  const handleSavePanel = () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(rows))
    setActionMode(null)
    setSaveLabel('Guardado')
    window.setTimeout(() => setSaveLabel('Guardar'), 1500)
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
        minStock: 0,
        reportes: [],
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
                {onOpenEntradas ? (
                  <li
                    onClick={() => {
                      setMenuOpen(false)
                      onOpenEntradas()
                    }}
                  >
                    Entradas y salidas
                  </li>
                ) : null}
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
                <span>Hoy México</span>
                <strong>{formatFechaHoy(mexicoNow)}</strong>
              </div>
              {inventoryValue ? (
                <div className="inventario-total-box">
                  <span>Valor inventario</span>
                  <strong>{formatCostoAmount(totalInventario)}</strong>
                </div>
              ) : null}
              {onBack ? (
                <button type="button" className="admin-action-box" onClick={onBack}>
                  Compras
                </button>
              ) : null}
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
            {!readOnly && !editCostoOnly && (
              <>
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
              </>
            )}
            {canEdit && !readOnly && (
              <button
                type="button"
                className={`admin-action-box${actionMode === 'edit' ? ' active' : ''}`}
                onClick={handleEditClick}
              >
                {actionMode === 'edit' && selectedRowId !== null
                  ? 'Confirmar'
                  : editCostoOnly
                    ? 'Editar valor'
                    : 'Editar pieza'}
              </button>
            )}
            {hidePanel && (editCostoOnly || !readOnly) && (
              <button type="button" className="admin-action-box" onClick={handleSavePanel}>
                {saveLabel}
              </button>
            )}
            </div>
          </div>
          <div className={`dashboard-body${panelMinimized || hidePanel ? ' panel-minimized' : ''}${inventoryValue ? ' show-valor' : ''}`}>
          <div className="dashboard-grid">
            <div className="dashboard-grid-scroll">
              <div className="dashboard-grid-header">
                {gridHeaders.map((label) => (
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
                    <div className="dashboard-cell">
                      {editable ? (
                        <input
                          type="text"
                          value={getRowField(row, COMPONENTE_FIELD_INDEX)}
                          onChange={(e) => updateRowField(row.id, COMPONENTE_FIELD_INDEX, e.target.value)}
                          onClick={(e) => e.stopPropagation()}
                          aria-label="Componente"
                        />
                      ) : (
                        getRowField(row, COMPONENTE_FIELD_INDEX)
                      )}
                    </div>
                    {/* Columna Estado */}
                    <div className={`dashboard-cell estado-col${getEstadoClass(row.estado)}`}>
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
                    <div className="dashboard-cell">
                      {editable ? (
                        <input
                          type="text"
                          value={getRowField(row, HORAS_FIELD_INDEX)}
                          onChange={(e) => updateRowField(row.id, HORAS_FIELD_INDEX, e.target.value)}
                          onClick={(e) => e.stopPropagation()}
                          aria-label="Horas totales"
                        />
                      ) : (
                        getRowField(row, HORAS_FIELD_INDEX)
                      )}
                    </div>
                    {inventoryValue ? (
                      <div className="dashboard-cell">
                        {renderCostoControl(
                          row.id,
                          getRowField(row, COSTO_FIELD_INDEX),
                          isCostoEditable(row.id)
                        )}
                      </div>
                    ) : (
                      <div className="dashboard-cell responsable-col">
                        {editable ? (
                          <select
                            value={getRowField(row, RESPONSABLE_FIELD_INDEX)}
                            onChange={(e) =>
                              updateRowField(row.id, RESPONSABLE_FIELD_INDEX, e.target.value)
                            }
                            onClick={(e) => e.stopPropagation()}
                            aria-label="Responsable de Mantenimiento"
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
                        ) : (
                          getRowField(row, RESPONSABLE_FIELD_INDEX)
                        )}
                      </div>
                    )}
                    <div className={`dashboard-cell stock-col${getStockAlertClass(row)}`}>
                      {renderStockControl(row.id, getRowField(row, STOCK_FIELD_INDEX), editable)}
                    </div>
                    <div className="dashboard-cell">
                      {editable ? (
                        <input
                          type="text"
                          value={getRowField(row, NP_FIELD_INDEX)}
                          onChange={(e) => updateRowField(row.id, NP_FIELD_INDEX, e.target.value)}
                          onClick={(e) => e.stopPropagation()}
                          aria-label="N/P"
                        />
                      ) : (
                        getRowField(row, NP_FIELD_INDEX)
                      )}
                    </div>
                    <div className="dashboard-cell">
                      {editable ? (
                        <input
                          type="text"
                          value={getRowField(row, NS_FIELD_INDEX)}
                          onChange={(e) => updateRowField(row.id, NS_FIELD_INDEX, e.target.value)}
                          onClick={(e) => e.stopPropagation()}
                          aria-label="N/S"
                        />
                      ) : (
                        getRowField(row, NS_FIELD_INDEX)
                      )}
                    </div>
                    <div className="dashboard-cell imagen-col">
                      {editable ? (
                        <label className="cell-image-upload" onClick={(e) => e.stopPropagation()}>
                          {isImageData(getRowField(row, IMAGE_FIELD_INDEX)) ? (
                            <img src={getRowField(row, IMAGE_FIELD_INDEX)} alt="" />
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
                      ) : isImageData(getRowField(row, IMAGE_FIELD_INDEX)) ? (
                        <img
                          src={getRowField(row, IMAGE_FIELD_INDEX)}
                          alt=""
                          className="cell-image-thumb"
                        />
                      ) : null}
                    </div>
                  </div>
                )
              })}
              {Array.from({ length: emptySlotCount }, (_, index) => (
                <div key={`empty-${activePage}-${index}`} className="dashboard-grid-row empty-slot">
                  {gridHeaders.map((label) => (
                    <div
                      key={label}
                      className={`dashboard-cell empty${label === 'Imagen' ? ' imagen-col' : ''}${
                        label === 'ID' ? ' number' : ''
                      }${label === 'Estado' ? ' estado-col' : ''}${
                        label === 'Responsable de Mantenimiento' ? ' responsable-col' : ''
                      }`}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>
          {!hidePanel && (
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
              {/* Minimizar / mostrar panel */}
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
            {!panelMinimized && (
              selectedRow ? (
              <>
                <h2 className="dashboard-panel-title">Pieza {selectedRow.id}</h2>
                <div className="dashboard-panel-fields">
                  <div className="dashboard-panel-item">
                    <span>Componente</span>
                    <strong>{getRowField(selectedRow, COMPONENTE_FIELD_INDEX) || '—'}</strong>
                  </div>
                  <div className="dashboard-panel-item">
                    <span>Estado</span>
                    <strong className={`dashboard-panel-estado${getEstadoClass(selectedRow.estado)}`}>
                      {selectedRow.estado || '—'}
                    </strong>
                  </div>
                  <div className="dashboard-panel-item">
                    <span>Horas totales</span>
                    <strong>{getRowField(selectedRow, HORAS_FIELD_INDEX) || '—'}</strong>
                  </div>
                  <div className="dashboard-panel-item">
                    <span>Responsable</span>
                    {isRowEditable(selectedRow.id) ? (
                      <select
                        value={getRowField(selectedRow, RESPONSABLE_FIELD_INDEX)}
                        onChange={(e) =>
                          updateRowField(selectedRow.id, RESPONSABLE_FIELD_INDEX, e.target.value)
                        }
                        aria-label="Responsable de Mantenimiento"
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
                    ) : (
                      <strong>{getRowField(selectedRow, RESPONSABLE_FIELD_INDEX) || '—'}</strong>
                    )}
                  </div>
                  <div className={`dashboard-panel-item${getStockAlertClass(selectedRow)}`}>
                    <span>Stock</span>
                    {renderStockControl(
                      selectedRow.id,
                      getRowField(selectedRow, STOCK_FIELD_INDEX),
                      isRowEditable(selectedRow.id)
                    )}
                  </div>
                  <div className="dashboard-panel-item">
                    <span>Min stock</span>
                    {renderMinStockControl(
                      selectedRow.id,
                      selectedRow.minStock,
                      canEdit && !readOnly && !editCostoOnly
                    )}
                    {isStockLow(selectedRow) ? (
                      <em className="dashboard-panel-stock-alert">Stock bajo</em>
                    ) : isStockNear(selectedRow) ? (
                      <em className="dashboard-panel-stock-near">Cerca del mínimo</em>
                    ) : (
                      <em className="dashboard-panel-stock-hint">Alerta si el stock es igual o menor</em>
                    )}
                  </div>
                  <div className="dashboard-panel-item">
                    <span>N/P</span>
                    <strong>{getRowField(selectedRow, NP_FIELD_INDEX) || '—'}</strong>
                  </div>
                  <div className="dashboard-panel-item">
                    <span>N/S</span>
                    <strong>{getRowField(selectedRow, NS_FIELD_INDEX) || '—'}</strong>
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
                <div className="dashboard-panel-history">
                  <button
                    type="button"
                    className={`dashboard-panel-history-toggle${historyOpen ? ' open' : ''}`}
                    onClick={() => setHistoryOpen((open) => !open)}
                    aria-expanded={historyOpen}
                  >
                    Antecedentes
                  </button>
                  {historyOpen && (
                    <div className="dashboard-panel-history-list">
                      {canEdit && !readOnly && !editCostoOnly && (
                        <form
                          className="dashboard-panel-history-form"
                          onSubmit={(e) => {
                            e.preventDefault()
                            addReporte(selectedRow.id, reporteDraft)
                          }}
                        >
                          <textarea
                            value={reporteDraft}
                            onChange={(e) => setReporteDraft(e.target.value)}
                            placeholder="Nota opcional del reporte"
                            rows={3}
                            aria-label="Nota del reporte"
                          />
                          <button type="submit" className="dashboard-panel-save">
                            Guardar reporte
                          </button>
                        </form>
                      )}
                      {(selectedRow.reportes ?? []).length === 0 ? (
                        <p className="dashboard-panel-history-empty">Sin reportes</p>
                      ) : (
                        <ul>
                          {(selectedRow.reportes ?? []).map((reporte) => (
                            <li key={reporte.id} className="dashboard-panel-reporte">
                              <strong>{formatReporteFecha(reporte.fecha)}</strong>
                              {reporte.texto ? <em>{reporte.texto}</em> : null}
                              <div className="dashboard-panel-reporte-grid">
                                <span>
                                  Componente
                                  <b>{displayValue(reporte.componente)}</b>
                                </span>
                                <span>
                                  Estado
                                  <b className={getEstadoClass(reporte.estado).trim()}>
                                    {displayValue(reporte.estado)}
                                  </b>
                                </span>
                                <span>
                                  Horas
                                  <b>{displayValue(reporte.horas)}</b>
                                </span>
                                <span>
                                  Responsable
                                  <b>{displayValue(reporte.responsable)}</b>
                                </span>
                                <span>
                                  N/P
                                  <b>{displayValue(reporte.np)}</b>
                                </span>
                                <span>
                                  N/S
                                  <b>{displayValue(reporte.ns)}</b>
                                </span>
                              </div>
                              {reporte.descripcion ? (
                                <p className="dashboard-panel-reporte-desc">{reporte.descripcion}</p>
                              ) : null}
                              {isImageData(reporte.imagen) ? (
                                <img
                                  className="dashboard-panel-reporte-img"
                                  src={reporte.imagen}
                                  alt={`Reporte ${formatReporteFecha(reporte.fecha)}`}
                                />
                              ) : null}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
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
          )}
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
