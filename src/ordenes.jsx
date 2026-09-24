import { useEffect, useRef, useState } from 'react'
import aviaMintLogo from './assets/aviamint-logo.png'
import loginIcon from './assets/login.svg'
import lupaIcon from './assets/Lupasvg.svg'
import { formatFechaHoy, formatFechaHoraMexico, stampMexico, getSyncedDate, useInternetMexicoTime } from './internetTime.js'
import {
  COMPRAS_STORAGE_KEY,
  EMS_STORAGE_KEY,
  PEDIR_STORAGE_KEY,
  PIEZAS_STORAGE_KEY,
  emsOrdenKey,
  piezaOrdenKey,
  samePiezaOrden,
} from './almacenStorage.js'
import { loadEmsOrdenes } from './emsStock.js'
import { BRAND_HEX, ENABLE_EMS, TRIM_HEX } from './appConfig.js'
import { downloadOrdenesPdf } from './ordenesPdf.js'
import { fetchComponentes } from './componentesApi.js'
import { NOTIF_TIPOS, postNotificacion } from './notificacionesApi.js'
import { HeaderPerfilMenuItem } from './perfil.jsx'
import './main3.css'
import './ordenes.css'

const COMPONENTE_FIELD_INDEX = 1
const STOCK_FIELD_INDEX = 3
const NP_FIELD_INDEX = 7
const FABRICANTE_FIELD_INDEX = 8
const COMPRAS_FIELD_COUNT = 9
const COMPRAS_COMPONENTE_INDEX = 0
const COMPRAS_MARCA_INDEX = 1
const COMPRAS_PZ_INDEX = 3
const ROWS_PER_PAGE = 16
const GRID_HEADERS = ['ID', 'Área', 'Componente', 'Fabricante', 'Stock', 'Min stock', 'A pedir', 'Estado']
const CSV_HEADERS = [
  'ID',
  'Área',
  'Artículo',
  'Marca / fabricante',
  'Empaque / N/P',
  'Stock actual',
  'Stock mínimo',
  'Piezas a pedir',
  'Estado',
]

const parseStock = (value) => {
  const parsed = Number.parseInt(String(value ?? '').trim(), 10)
  return Number.isFinite(parsed) ? parsed : 0
}

const getRowField = (row, index) => row.fields?.[index] ?? ''

const FIELD_COUNT = 11
const getStockValue = (row) => {
  if (row?.stock != null && String(row.stock).trim() !== '') {
    return parseStock(row.stock)
  }
  const fields = Array.isArray(row.fields) ? row.fields : []
  if (fields.length <= 5) return parseStock(fields[2])
  return parseStock(fields[STOCK_FIELD_INDEX])
}

const isStockLow = (row, stock = getStockValue(row)) => {
  const minStock = Number(row.minStock) || 0
  if (minStock > 0) return stock <= minStock
  return stock <= 0
}

const loadPedirMap = () => {
  try {
    const raw = localStorage.getItem(PEDIR_STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    return Object.fromEntries(
      Object.entries(parsed).map(([id, value]) => [String(id), Math.max(0, parseStock(value))])
    )
  } catch {
    return {}
  }
}

const persistPedirMap = (map) => {
  localStorage.setItem(PEDIR_STORAGE_KEY, JSON.stringify(map))
}

const padCompraFields = (fields = []) =>
  Array.from({ length: COMPRAS_FIELD_COUNT }, (_, index) => fields[index] ?? '')

const loadCompras = () => {
  try {
    const raw = localStorage.getItem(COMPRAS_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.map((row) => ({ ...row, fields: padCompraFields(row.fields) }))
  } catch {
    return []
  }
}

const isPlaceholderCompra = (row) => {
  if (row?.piezaId != null) return false
  const fields = padCompraFields(row?.fields)
  return !String(row?.descripcion ?? '').trim() && fields.every((value) => !String(value ?? '').trim())
}

const pushOrdenesToCompras = (ordenes, now = new Date()) => {
  const toBuy = ordenes.filter((row) => parseStock(row.aPedir) > 0)
  if (toBuy.length === 0) return 0

  const compras = loadCompras().filter((row) => !isPlaceholderCompra(row))
  const pendingLike = (estado) => estado === 'pendeinte' || estado === 'urgente'
  let nextId = compras.reduce((max, row) => Math.max(max, Number(row.id) || 0), 0)
  const stampIso = now instanceof Date && !Number.isNaN(now.getTime()) ? now.toISOString() : new Date().toISOString()

  toBuy.forEach((orden) => {
    const estado = orden.bajo ? 'urgente' : 'pendeinte'
    const isEms = orden.origen === 'ems'
    const piezaId = isEms ? null : Number(orden.id)
    const ordenKey = isEms ? emsOrdenKey(orden.emsId) : piezaOrdenKey(piezaId)
    const fields = padCompraFields()
    fields[COMPRAS_COMPONENTE_INDEX] = orden.componente || ''
    fields[COMPRAS_MARCA_INDEX] = orden.fabricante || ''
    fields[COMPRAS_PZ_INDEX] = String(orden.aPedir)

    const existing = compras.find((row) =>
      isEms
        ? String(row.ordenKey ?? '') === ordenKey && pendingLike(row.estado)
        : samePiezaOrden(row, piezaId) && pendingLike(row.estado)
    )

    if (existing) {
      const keepStamp = existing.estado === 'urgente' ? existing.urgenteDesde : ''
      existing.estado = estado
      existing.piezaId = piezaId
      existing.ordenKey = ordenKey
      existing.urgenteDesde = estado === 'urgente' ? keepStamp || stampIso : ''
      existing.fields = fields.map((value, index) =>
        index === COMPRAS_COMPONENTE_INDEX ||
        index === COMPRAS_MARCA_INDEX ||
        index === COMPRAS_PZ_INDEX
          ? value
          : existing.fields[index] ?? ''
      )
      return
    }

    nextId += 1
    compras.push({
      id: nextId,
      piezaId,
      ordenKey,
      origen: isEms ? 'ems' : 'pieza',
      estado,
      urgenteDesde: estado === 'urgente' ? stampIso : '',
      descripcion: '',
      reportes: [],
      fields,
    })
  })

  localStorage.setItem(COMPRAS_STORAGE_KEY, JSON.stringify(compras))
  window.dispatchEvent(new Event('almacen2-compras-updated'))
  return toBuy.length
}

const loadPiezas = () => {
  try {
    const raw = localStorage.getItem(PIEZAS_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.map((row) => {
      const fields = Array.isArray(row.fields) ? [...row.fields] : []
      while (fields.length < FIELD_COUNT) fields.push('')
      return {
        ...row,
        fields,
        minStock: Number.isFinite(Number(row.minStock)) ? Number(row.minStock) : 0,
      }
    })
  } catch {
    return []
  }
}

const suggestedPedir = (bajo, minStock, stock) => (bajo ? Math.max(minStock - stock, 1) : 0)

const toOrden = (row, pedirMap = {}) => {
  const minStock = Number.isFinite(Number(row.minStock)) ? Number(row.minStock) : 0
  const stock = getStockValue(row)
  const bajo = isStockLow(row, stock)
  const saved = pedirMap[String(row.id)]
  const suggested = suggestedPedir(bajo, minStock, stock)
  const aPedir = saved > 0 ? saved : suggested

  return {
    id: row.id,
    area: 'Almacén',
    origen: 'almacen',
    componente: String(getRowField(row, COMPONENTE_FIELD_INDEX) ?? '').trim(),
    fabricante: String(getRowField(row, FABRICANTE_FIELD_INDEX) ?? '').trim(),
    np: String(getRowField(row, NP_FIELD_INDEX) ?? '').trim(),
    stock,
    minStock,
    aPedir,
    bajo,
    estado: row.estado ?? '',
    descripcion: row.descripcion ?? '',
  }
}

const sourceIndex = (row) => {
  const value = Number(row.emsId ?? row.id)
  return Number.isFinite(value) ? value : Number.MAX_SAFE_INTEGER
}

const generateOrdenes = () => {
  const pedirMap = loadPedirMap()
  const piezas = loadPiezas().map((row) => toOrden(row, pedirMap))
  const ems = ENABLE_EMS ? loadEmsOrdenes() : []
  const merged = [...piezas, ...ems].sort((a, b) => {
    const byBajo = Number(b.bajo) - Number(a.bajo)
    if (byBajo !== 0) return byBajo
    const byArea = String(a.area || '').localeCompare(String(b.area || ''), 'es')
    if (byArea !== 0) return byArea
    return sourceIndex(a) - sourceIndex(b)
  })
  return merged.map((row, index) => ({ ...row, folio: index + 1 }))
}

const escapeCsvValue = (value) => {
  const text = String(value ?? '')
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`
  }
  return text
}

const csvRow = (cells) => cells.map(escapeCsvValue).join(',')

const csvMarca = (row) => {
  const value = String(row.fabricante ?? '').trim()
  if (value) return value
  return row.origen === 'ems' ? 'N/A' : ''
}

const csvEstado = (row) => (row.bajo ? 'Stock bajo' : 'En rango')

const buildOrdenesCsv = (rows) => {
  const dataRows = [...rows].sort((a, b) => Number(a.folio ?? 0) - Number(b.folio ?? 0))
  const lowCount = dataRows.filter((row) => row.bajo).length
  const pedirTotal = dataRows.reduce((sum, row) => sum + parseStock(row.aPedir), 0)
  const almacenCount = dataRows.filter((row) => row.origen !== 'ems').length
  const emsCount = dataRows.filter((row) => row.origen === 'ems').length
  const now = getSyncedDate() || new Date()

  const lines = [
    csvRow(['Reporte de órdenes — Almacén 2.0']),
    csvRow([`Exportado: ${formatFechaHoraMexico(now)}`]),
    csvRow([`Registros: ${dataRows.length}`]),
    csvRow([
      ENABLE_EMS
        ? 'El ID es el índice de esta tabla (1, 2, 3…). El área indica si viene de Almacén o de EMS.'
        : 'El ID es el índice de esta tabla (1, 2, 3…).',
    ]),
    '',
    csvRow(CSV_HEADERS),
    ...dataRows.map((row) =>
      csvRow([
        row.folio ?? '',
        row.area || 'Almacén',
        row.componente || '',
        csvMarca(row),
        row.np || '',
        String(parseStock(row.stock)),
        String(parseStock(row.minStock)),
        String(parseStock(row.aPedir)),
        csvEstado(row),
      ])
    ),
    '',
    csvRow(['Resumen']),
    csvRow(['Órdenes listadas', String(dataRows.length)]),
    csvRow(['Con stock bajo', String(lowCount)]),
    csvRow(['Piezas a pedir', String(pedirTotal)]),
    csvRow(['De Almacén', String(almacenCount)]),
    ...(ENABLE_EMS ? [csvRow(['De EMS', String(emsCount)])] : []),
  ]

  return `\uFEFF${lines.join('\r\n')}`
}

const downloadOrdenesCsv = (rows) => {
  const blob = new Blob([buildOrdenesCsv(rows)], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  const now = getSyncedDate() || new Date()
  const stamp = formatFechaHoy(now).replaceAll('/', '-')
  link.href = url
  link.download = `ordenes-almacen2_${stamp}.csv`
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1500)
}

const rowMatchesFilter = (row, filter) => {
  if (!filter) return true

  return [String(row.folio ?? row.emsId ?? row.id), row.area || 'Almacén', row.componente, row.fabricante, String(row.stock), String(row.minStock), String(row.aPedir), row.bajo ? 'stock bajo' : 'en rango']
    .join(' ')
    .toLowerCase()
    .includes(filter)
}

export default function Ordenes({
  onLogout,
  onBack,
  onOpenStock,
  onOpenEntradas,
  onOpenPerfil,
  perfilMenuLabel = 'Perfil',
  username = '',
}) {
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
  const mexicoNow = useInternetMexicoTime()
  const mexicoStamp = stampMexico(mexicoNow ?? new Date())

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
    const typedQty = Object.fromEntries(
      rows.map((row) => [String(row.id), parseStock(row.aPedir)])
    )
    const next = generateOrdenes().map((row) => {
      const typed = typedQty[String(row.id)]
      const qty = typed > 0 ? typed : suggestedPedir(row.bajo, row.minStock, row.stock)
      return { ...row, aPedir: qty }
    })
    persistPedirMap(Object.fromEntries(next.map((row) => [String(row.id), row.aPedir])))
    setRows(next)
    setSelectedRowId((current) =>
      current != null && next.some((row) => row.id === current) ? current : null
    )
    const now = getSyncedDate() || new Date()
    const count = pushOrdenesToCompras(next, now)
    if (count > 0) {
      const ordenes = next
        .filter((row) => parseStock(row.aPedir) > 0)
        .map((row) => ({
          id: row.id,
          componente: row.componente,
          fabricante: row.fabricante,
          pz: row.aPedir,
          aPedir: row.aPedir,
          estado: row.bajo ? 'urgente' : 'pendeinte',
        }))
      void postNotificacion({
        tipo: NOTIF_TIPOS.ORDENES_NUEVAS,
        titulo: 'Almacén — Órdenes nuevas',
        datos: { cantidad: count, ordenes },
      })
    }
    setGenerateLabel(count > 0 ? 'Generadas' : 'Sin piezas a pedir')
    window.setTimeout(() => setGenerateLabel('Generar órdenes'), 1500)
  }

  const setAPedirValue = (rowId, raw) => {
    if (raw !== '' && !/^\d+$/.test(raw)) return
    const nextValue = raw === '' ? 0 : Number.parseInt(raw, 10)

    setRows((prev) =>
      prev.map((row) => (row.id === rowId ? { ...row, aPedir: nextValue } : row))
    )
    persistPedirMap({ ...loadPedirMap(), [String(rowId)]: nextValue })
  }

  const bumpAPedir = (rowId, current, delta) => {
    setAPedirValue(rowId, String(Math.max(0, parseStock(current) + delta)))
  }

  const renderAPedirControl = (rowId, current) => (
    <div className="stock-control" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        className="stock-btn"
        onClick={() => bumpAPedir(rowId, current, -1)}
        aria-label="Bajar piezas a pedir"
      >
        −
      </button>
      <input
        type="text"
        inputMode="numeric"
        value={String(current || 0)}
        onChange={(e) => setAPedirValue(rowId, e.target.value)}
        aria-label="Piezas a pedir"
        placeholder="0"
      />
      <button
        type="button"
        className="stock-btn"
        onClick={() => bumpAPedir(rowId, current, 1)}
        aria-label="Subir piezas a pedir"
      >
        +
      </button>
    </div>
  )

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
    let cancelled = false

    fetchComponentes()
      .then((data) => {
        if (cancelled || !Array.isArray(data)) return
        localStorage.setItem(PIEZAS_STORAGE_KEY, JSON.stringify(data))
        refreshOrdenes()
      })
      .catch(() => {})

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const handleStorage = (event) => {
      if (
        event.key &&
        event.key !== PIEZAS_STORAGE_KEY &&
        (!ENABLE_EMS || event.key !== EMS_STORAGE_KEY)
      ) {
        return
      }
      refreshOrdenes()
    }

    window.addEventListener('storage', handleStorage)
    if (ENABLE_EMS) {
      window.addEventListener('almacen2-ems-updated', refreshOrdenes)
    }
    window.addEventListener('focus', refreshOrdenes)
    return () => {
      window.removeEventListener('storage', handleStorage)
      window.removeEventListener('almacen2-ems-updated', refreshOrdenes)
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
                {onBack ? (
                  <li
                    onClick={() => {
                      setMenuOpen(false)
                      onBack()
                    }}
                  >
                    Compras
                  </li>
                ) : null}
                {onOpenStock ? (
                  <li
                    onClick={() => {
                      setMenuOpen(false)
                      onOpenStock()
                    }}
                  >
                    Stock
                  </li>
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
                <span>Fecha</span>
                <strong>{formatFechaHoy(mexicoNow)}</strong>
              </div>
              <div className="fecha-hoy-box">
                <span>Hora México</span>
                <strong>{mexicoStamp.hora}</strong>
              </div>
              <div className="compras-total-box">
                <span>Stock bajo</span>
                <strong>{lowCount}</strong>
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
              <button type="button" className="admin-action-box" onClick={() => downloadOrdenesCsv(rows)}>
                Descargar CSV
              </button>
              <button
                type="button"
                className="admin-action-box"
                onClick={() => {
                  const now = getSyncedDate() || new Date()
                  downloadOrdenesPdf({
                    rows: paginatedRows,
                    page: activePage,
                    totalPages,
                    parseStock,
                    exportedAt: formatFechaHoraMexico(now),
                    fileStamp: formatFechaHoy(now).replaceAll('/', '-'),
                    brandHex: BRAND_HEX,
                    trimHex: TRIM_HEX,
                    enableEms: ENABLE_EMS,
                  })
                }}
              >
                Descargar PDF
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
                    <div className="dashboard-cell number">{row.folio}</div>
                    <div className="dashboard-cell">{row.area || 'Almacén'}</div>
                    <div className="dashboard-cell">{row.componente || '—'}</div>
                    <div className="dashboard-cell">{row.fabricante || (row.origen === 'ems' ? 'N/A' : '—')}</div>
                    <div className={`dashboard-cell${row.bajo ? ' stock-low' : ''}`}>{row.stock}</div>
                    <div className="dashboard-cell">{row.minStock}</div>
                    <div className="dashboard-cell">{renderAPedirControl(row.id, row.aPedir)}</div>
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
                    <h2 className="dashboard-panel-title">Orden {selectedRow.folio}</h2>
                    <div className="dashboard-panel-fields">
                      <div className="dashboard-panel-item">
                        <span>ID</span>
                        <strong>{selectedRow.folio}</strong>
                      </div>
                      <div className="dashboard-panel-item">
                        <span>Área</span>
                        <strong>{selectedRow.area || 'Almacén'}</strong>
                      </div>
                      <div className="dashboard-panel-item">
                        <span>Componente</span>
                        <strong>{selectedRow.componente || '—'}</strong>
                      </div>
                      <div className="dashboard-panel-item">
                        <span>{selectedRow.origen === 'ems' ? 'Marca' : 'Fabricante'}</span>
                        <strong>
                          {selectedRow.fabricante || (selectedRow.origen === 'ems' ? 'N/A' : '—')}
                        </strong>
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
                        {renderAPedirControl(selectedRow.id, selectedRow.aPedir)}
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
