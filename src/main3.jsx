import { useEffect, useRef, useState } from 'react'
import DatePicker, { registerLocale } from 'react-datepicker'
import { es } from 'date-fns/locale'
import { format, isValid, parse } from 'date-fns'
import aviaMintLogo from './assets/aviamint-logo.png'
import loginIcon from './assets/login.svg'
import lupaIcon from './assets/Lupasvg.svg'
import { inspectAndSanitizeFactura } from './inspectFactura.js'
import { ensureInternetDate, formatMexicoStamp, getSyncedDate } from './internetTime.js'
import { fetchComponentes, saveComponentes } from './componentesApi.js'
import {
  COMPRAS_STORAGE_KEY,
  PIEZAS_STORAGE_KEY,
  samePiezaOrden,
} from './almacenStorage.js'
import 'react-datepicker/dist/react-datepicker.css'
import { HeaderPerfilMenuItem } from './perfil.jsx'
import { registerIngresoFromCompra } from './entradasMovimientos.js'
import './main3.css'

registerLocale('es', es)

const DATE_FORMAT = 'dd/MM/yy'

const GRID_HEADERS = [
  'ID',
  'Componente',
  'Estado',
  'Marca Fabricante',
  'Comercializador',
  'pz',
  'guia',
  'Factura',
  'costo',
  'fecha de arribo',
]
const FIELD_COUNT = 9
const COMPONENTE_FIELD_INDEX = 0
const MARCA_FIELD_INDEX = 1
const COMERCIALIZADOR_FIELD_INDEX = 2
const PZ_FIELD_INDEX = 3
const GUIA_FIELD_INDEX = 4
const IMAGE_FIELD_INDEX = 5
const FACTURA_FIELD_INDEX = 6
const COSTO_FIELD_INDEX = 7
const FECHA_ARRIBO_FIELD_INDEX = 8
const ROWS_PER_PAGE = 16
const ESTADO_OPTIONS = [
  { value: 'sin estado', label: 'Sin estado' },
  { value: 'pendeinte', label: 'Pendiente' },
  { value: 'urgente', label: 'Urgente' },
  { value: 'comprado', label: 'Comprada' },
]
const FACTURA_ACCEPT = 'application/pdf,image/jpeg,application/xml,text/xml,.pdf,.jpg,.jpeg,.xml'
const PIEZAS_SAVED_AT_KEY = 'almacen2-piezas-at'
const PIEZAS_SYNC_AT_KEY = 'almacen2-piezas-sync'
const PIEZA_COMPONENTE_INDEX = 1
const PIEZA_FABRICANTE_INDEX = 8
const PIEZA_HORAS_INDEX = 0
const PIEZA_NS_INDEX = 4
const PIEZA_IMAGE_INDEX = 5
const PIEZA_RESPONSABLE_INDEX = 6
const PIEZA_NP_INDEX = 7
const PANEL_WIDTH_KEY = 'almacen2-compras-panel-width'
const PANEL_WIDTH_MIN = 300
const PANEL_WIDTH_MAX = 936
const PANEL_WIDTH_DEFAULT = 572

const clampPanelWidth = (value) =>
  Math.min(PANEL_WIDTH_MAX, Math.max(PANEL_WIDTH_MIN, Number(value) || PANEL_WIDTH_DEFAULT))

const loadPanelWidth = () => {
  try {
    return clampPanelWidth(localStorage.getItem(PANEL_WIDTH_KEY))
  } catch {
    return PANEL_WIDTH_DEFAULT
  }
}

const isImageData = (value) =>
  typeof value === 'string' &&
  (value.startsWith('data:image/png;base64,') || value.startsWith('data:image/jpeg;base64,'))

const parseFactura = (value) => {
  if (!value || typeof value !== 'string') return null

  if (value.startsWith('{')) {
    try {
      const parsed = JSON.parse(value)
      if (parsed?.kind && parsed?.data) return parsed
    } catch {
      return null
    }
  }

  if (isImageData(value)) {
    return { kind: 'jpg', name: 'factura.jpg', data: value }
  }

  return null
}

const serializeFactura = (factura) => JSON.stringify(factura)

const INITIAL_ROWS = []

const padFields = (fields = []) =>
  Array.from({ length: FIELD_COUNT }, (_, index) => fields[index] ?? '')

const isEmptyCompraRow = (row) => {
  const fields = padFields(row?.fields)
  const componente = String(fields[COMPONENTE_FIELD_INDEX] ?? '').trim()
  const marca = String(fields[MARCA_FIELD_INDEX] ?? '').trim()
  return !componente && !marca && !String(row?.descripcion ?? '').trim()
}

const loadStoredRows = () => {
  try {
    const raw = localStorage.getItem(COMPRAS_STORAGE_KEY)
    if (!raw) return INITIAL_ROWS
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed) || parsed.length === 0) return INITIAL_ROWS
    return parsed
      .map((row) => ({
        ...row,
        fields: padFields(row.fields),
        reportes: Array.isArray(row.reportes) ? row.reportes : [],
      }))
      .filter((row) => !isEmptyCompraRow(row))
  } catch {
    return INITIAL_ROWS
  }
}

const getRowField = (row, index) => row.fields?.[index] ?? ''

const hasFacturaFile = (row) => Boolean(parseFactura(getRowField(row, FACTURA_FIELD_INDEX)))

const hasComercializador = (row) =>
  Boolean(String(getRowField(row, COMERCIALIZADOR_FIELD_INDEX) ?? '').trim())

const getPiezaField = (row, index) => row?.fields?.[index] ?? ''

const loadPiezas = () => {
  try {
    const raw = localStorage.getItem(PIEZAS_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

const persistPiezas = (rows, synced = false) => {
  const stamp = Date.now()
  localStorage.setItem(PIEZAS_STORAGE_KEY, JSON.stringify(rows))
  localStorage.setItem(PIEZAS_SAVED_AT_KEY, String(stamp))
  if (synced) localStorage.setItem(PIEZAS_SYNC_AT_KEY, String(stamp))
}

const findPiezaIdForCompra = (piezas, compra) => {
  const linked = piezas.find((row) => samePiezaOrden(compra, row.id))
  if (linked) return Number(linked.id)

  const componente = String(getRowField(compra, COMPONENTE_FIELD_INDEX) ?? '')
    .trim()
    .toLowerCase()
  const marca = String(getRowField(compra, MARCA_FIELD_INDEX) ?? '')
    .trim()
    .toLowerCase()
  if (!componente) return null

  const match = piezas.find((row) => {
    const name = String(getPiezaField(row, PIEZA_COMPONENTE_INDEX) ?? '')
      .trim()
      .toLowerCase()
    const brand = String(getPiezaField(row, PIEZA_FABRICANTE_INDEX) ?? '')
      .trim()
      .toLowerCase()
    if (name !== componente) return false
    return !marca || brand === marca
  })
  return match ? Number(match.id) : null
}

const buildCompraReporte = (compra, now) => {
  const descripcion = String(compra.descripcion ?? '').trim()
  const estado = compra.estado ?? ''
  return {
    id: now.getTime(),
    fecha: now.toISOString(),
    texto: descripcion || `Compra ${compra.id}${estado ? ` · ${estado}` : ''}`,
    componente: getRowField(compra, COMPONENTE_FIELD_INDEX),
    fabricante: getRowField(compra, MARCA_FIELD_INDEX),
    estado,
    horas: '',
    responsable: '',
    descripcion,
    ns: '',
    np: '',
    imagen: '',
    pz: getRowField(compra, PZ_FIELD_INDEX),
    costo: getRowField(compra, COSTO_FIELD_INDEX),
    fechaArribo: getRowField(compra, FECHA_ARRIBO_FIELD_INDEX),
    origen: 'compra',
  }
}

const appendAntecedenteToPieza = async (compra, now) => {
  let piezas = []
  try {
    const data = await fetchComponentes()
    piezas = Array.isArray(data) ? data : []
  } catch {
    piezas = loadPiezas()
  }
  if (piezas.length === 0) return
  const piezaId = findPiezaIdForCompra(piezas, compra)
  if (piezaId == null) return

  const nextPiezas = piezas.map((row) => {
    if (Number(row.id) !== piezaId) return row
    const reportes = Array.isArray(row.reportes) ? row.reportes : []
    return {
      ...row,
      reportes: [
        {
          id: now.getTime(),
          fecha: now.toISOString(),
          texto: String(compra.descripcion ?? '').trim() ||
            `Compra ${compra.id}${compra.estado ? ` · ${compra.estado}` : ''}${
              getRowField(compra, PZ_FIELD_INDEX) ? ` · ${getRowField(compra, PZ_FIELD_INDEX)} pz` : ''
            }`,
          componente: getPiezaField(row, PIEZA_COMPONENTE_INDEX),
          fabricante: getPiezaField(row, PIEZA_FABRICANTE_INDEX),
          estado: row.estado ?? '',
          horas: getPiezaField(row, PIEZA_HORAS_INDEX),
          responsable: getPiezaField(row, PIEZA_RESPONSABLE_INDEX),
          descripcion: String(compra.descripcion ?? '').trim() || row.descripcion || '',
          ns: getPiezaField(row, PIEZA_NS_INDEX),
          np: getPiezaField(row, PIEZA_NP_INDEX),
          imagen: getPiezaField(row, PIEZA_IMAGE_INDEX),
          fechaArribo: getRowField(compra, FECHA_ARRIBO_FIELD_INDEX),
          origen: 'compra',
        },
        ...reportes,
      ],
    }
  })

  persistPiezas(nextPiezas)
  try {
    const saved = await saveComponentes(nextPiezas)
    persistPiezas(Array.isArray(saved) ? saved : nextPiezas, true)
  } catch {
    /* conservar cache local si la API no responde */
  }
}

const parseStock = (value) => {
  const parsed = Number.parseInt(String(value).trim(), 10)
  return Number.isFinite(parsed) ? parsed : 0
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

const formatCostoTotal = (value) =>
  new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
  }).format(value)

const parseArrivalDate = (value) => {
  if (!value || typeof value !== 'string') return null
  const trimmed = value.trim()
  const parsed = parse(trimmed, DATE_FORMAT, new Date())
  return isValid(parsed) && format(parsed, DATE_FORMAT) === trimmed ? parsed : null
}

const maskArrivalDate = (raw) => {
  const digits = String(raw).replace(/\D/g, '').slice(0, 6)
  if (digits.length <= 2) return digits
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`
}

const getEstadoClass = (estado) => {
  if (estado === 'sin estado') return ' estado-sin-estado'
  if (estado === 'comprado') return ' estado-comprado'
  if (estado === 'pendeinte') return ' estado-pendeinte'
  if (estado === 'urgente') return ' estado-urgente'
  return ' estado-sin-estado'
}

const formatEstadoLabel = (estado) => {
  const match = ESTADO_OPTIONS.find((item) => item.value === estado)
  return match?.label ?? 'Sin estado'
}

const getCompraMissingForComprado = (row) => {
  const missing = []
  if (!hasComercializador(row)) missing.push('Comercializador')
  if (!hasFacturaFile(row)) missing.push('Factura')
  if (!String(getRowField(row, FECHA_ARRIBO_FIELD_INDEX) ?? '').trim()) {
    missing.push('Fecha de arribo')
  }
  if (!String(getRowField(row, COSTO_FIELD_INDEX) ?? '').trim()) missing.push('Costo')
  return missing
}

const CSV_HEADERS = [
  'ID',
  'Componente',
  'Estado',
  'Marca fabricante',
  'Comercializador',
  'Piezas',
  'Guía',
  'Factura',
  'Costo (MXN)',
  'Fecha de arribo',
  'Descripción',
]

const escapeCsvValue = (value) => {
  const text = String(value ?? '')
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`
  }
  return text
}

const csvRow = (cells) => cells.map(escapeCsvValue).join(',')

const formatCsvCosto = (value) => {
  const raw = String(value ?? '').trim()
  if (!raw) return ''
  return parseCosto(raw).toFixed(2)
}

const formatCsvPiezas = (value) => {
  const raw = String(value ?? '').trim()
  if (!raw) return ''
  return String(parseStock(raw))
}

const formatCsvFactura = (row) => {
  const factura = parseFactura(getRowField(row, FACTURA_FIELD_INDEX))
  if (!factura) return ''
  const kind = String(factura.kind ?? '').trim().toUpperCase()
  const name = String(factura.name ?? '').trim()
  if (name && kind) return `${kind} · ${name}`
  return name || kind
}

const formatCsvEstado = (estado) => formatEstadoLabel(estado)

const buildComprasCsv = (rows) => {
  const dataRows = rows
    .filter((row) => !isEmptyCompraRow(row))
    .sort((left, right) => Number(left.id) - Number(right.id))

  const totalComprado = dataRows.reduce((sum, row) => {
    if (row.estado !== 'comprado') return sum
    return sum + parseCosto(getRowField(row, COSTO_FIELD_INDEX))
  }, 0)

  const piezasPendientes = dataRows.reduce((sum, row) => {
    if (row.estado !== 'pendeinte' && row.estado !== 'urgente') return sum
    return sum + parseStock(getRowField(row, PZ_FIELD_INDEX))
  }, 0)

  const exportedAt = format(new Date(), 'dd/MM/yyyy HH:mm')
  const lines = [
    csvRow(['Reporte de compras — Almacén 2.0']),
    csvRow([`Exportado: ${exportedAt}`]),
    csvRow([`Registros: ${dataRows.length}`]),
    '',
    csvRow(CSV_HEADERS),
    ...dataRows.map((row) =>
      csvRow([
        row.id,
        getRowField(row, COMPONENTE_FIELD_INDEX),
        formatCsvEstado(row.estado),
        getRowField(row, MARCA_FIELD_INDEX),
        getRowField(row, COMERCIALIZADOR_FIELD_INDEX),
        formatCsvPiezas(getRowField(row, PZ_FIELD_INDEX)),
        getRowField(row, GUIA_FIELD_INDEX),
        formatCsvFactura(row),
        formatCsvCosto(getRowField(row, COSTO_FIELD_INDEX)),
        getRowField(row, FECHA_ARRIBO_FIELD_INDEX),
        row.descripcion ?? '',
      ])
    ),
    '',
    csvRow(['Resumen']),
    csvRow(['Total comprado (MXN)', totalComprado.toFixed(2)]),
    csvRow(['Piezas pendientes', String(piezasPendientes)]),
    csvRow(['Compras registradas', String(dataRows.length)]),
  ]

  return `\uFEFF${lines.join('\r\n')}`
}

const downloadComprasCsv = (rows) => {
  const blob = new Blob([buildComprasCsv(rows)], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  const stamp = format(new Date(), 'yyyy-MM-dd_HHmm')
  link.href = url
  link.download = `compras-almacen2_${stamp}.csv`
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1500)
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
      if (index === FACTURA_FIELD_INDEX) return parseFactura(value)?.name ?? ''
      return value
    }),
  ]
    .join(' ')
    .toLowerCase()

  return searchable.includes(filter)
}

export default function Main3({
  onLogout,
  onOpenStock,
  onOpenOrdenes,
  onOpenEntradas,
  onOpenPerfil,
  perfilMenuLabel = 'Perfil',
  username = '',
  canEdit = true,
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
  const [panelWidth, setPanelWidth] = useState(loadPanelWidth)
  const [saveLabel, setSaveLabel] = useState('Guardar cambios')
  const [historyOpen, setHistoryOpen] = useState(false)
  const menuRef = useRef(null)
  const filterRef = useRef(null)
  const skipFilterPageResetRef = useRef(false)
  const panelResizeRef = useRef(null)

  const normalizedFilter = filterText.trim().toLowerCase()
  const visibleRows = rows.filter((row) => rowMatchesFilter(row, normalizedFilter))
  const totalPages = Math.max(1, Math.ceil(visibleRows.length / ROWS_PER_PAGE))
  const paginatedRows = visibleRows.slice(
    (activePage - 1) * ROWS_PER_PAGE,
    activePage * ROWS_PER_PAGE
  )
  const emptySlotCount = Math.max(0, ROWS_PER_PAGE - paginatedRows.length)
  const selectedRow = rows.find((row) => row.id === selectedRowId) ?? null
  const selectedFactura = selectedRow
    ? parseFactura(getRowField(selectedRow, FACTURA_FIELD_INDEX))
    : null
  const totalComprado = rows.reduce((sum, row) => {
    if (row.estado !== 'comprado') return sum
    return sum + parseCosto(getRowField(row, COSTO_FIELD_INDEX))
  }, 0)
  const piezasPendientes = rows.reduce((sum, row) => {
    if (row.estado !== 'pendeinte' && row.estado !== 'urgente') return sum
    return sum + parseStock(getRowField(row, PZ_FIELD_INDEX))
  }, 0)

  const isRowEditable = (rowId) =>
    selectedRowId === rowId &&
    (actionMode === 'add' || (canEdit && actionMode === 'edit'))

  const isPanelEditable = (rowId) =>
    canEdit && selectedRowId === rowId && actionMode !== 'remove' && actionMode !== 'add'

  const isFieldEditable = (rowId) => isPanelEditable(rowId) || isRowEditable(rowId)

  const hasFechaArribo = (row) =>
    Boolean(String(getRowField(row, FECHA_ARRIBO_FIELD_INDEX) ?? '').trim())

  const canChangeToEstado = (row, estado) => {
    if (estado === 'sin estado' || estado === 'pendeinte' || estado === 'urgente') return true
    if (estado !== 'comprado') return false
    return getCompraMissingForComprado(row).length === 0
  }

  const updateRowEstado = (rowId, estado) => {
    setRows((prev) => {
      const row = prev.find((item) => item.id === rowId)
      if (!row || !canChangeToEstado(row, estado) || row.estado === estado) return prev
      const stamp = (getSyncedDate() || new Date()).toISOString()
      return prev.map((item) => {
        if (item.id !== rowId) return item
        const urgenteDesde =
          estado === 'urgente'
            ? item.estado === 'urgente' && item.urgenteDesde
              ? item.urgenteDesde
              : stamp
            : ''
        return { ...item, estado, urgenteDesde }
      })
    })
  }

  const updateRowFechaArribo = (rowId, fecha) => {
    updateRowField(rowId, FECHA_ARRIBO_FIELD_INDEX, fecha)
  }

  const persistCompras = (nextRows) => {
    const cleaned = nextRows.filter((row) => !isEmptyCompraRow(row))
    localStorage.setItem(COMPRAS_STORAGE_KEY, JSON.stringify(cleaned))
    window.dispatchEvent(new Event('almacen2-compras-updated'))
    return cleaned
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

  const setPzValue = (rowId, raw) => {
    if (raw === '') {
      updateRowField(rowId, PZ_FIELD_INDEX, '')
      return
    }

    if (!/^\d+$/.test(raw)) return
    updateRowField(rowId, PZ_FIELD_INDEX, String(Number.parseInt(raw, 10)))
  }

  const bumpPz = (rowId, current, delta) => {
    updateRowField(rowId, PZ_FIELD_INDEX, String(Math.max(0, parseStock(current) + delta)))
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
          aria-label="costo"
        />
      </div>
    )
  }

  const renderPzControl = (rowId, current, editable) => {
    if (!editable) {
      return current || '—'
    }

    return (
      <div
        className="stock-control"
        onClick={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="stock-btn"
          onClick={(e) => {
            e.stopPropagation()
            bumpPz(rowId, current, -1)
          }}
          aria-label="Quitar piezas"
        >
          −
        </button>
        <input
          type="text"
          inputMode="numeric"
          value={current}
          onChange={(e) => setPzValue(rowId, e.target.value)}
          aria-label="pz"
        />
        <button
          type="button"
          className="stock-btn"
          onClick={(e) => {
            e.stopPropagation()
            bumpPz(rowId, current, 1)
          }}
          aria-label="Añadir piezas"
        >
          +
        </button>
      </div>
    )
  }

  const renderFechaArribo = (rowId, value, editable) => {
    if (!editable) {
      return value || ''
    }

    return (
      <div
        className="fecha-arribo-picker"
        onClick={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <DatePicker
          selected={parseArrivalDate(value)}
          onChange={(date) =>
            updateRowFechaArribo(rowId, date ? format(date, DATE_FORMAT) : '')
          }
          onChangeRaw={(event) => {
            event.target.value = maskArrivalDate(event.target.value)
          }}
          dateFormat={DATE_FORMAT}
          placeholderText="dd/mm/yy"
          locale="es"
          portalId="root"
          popperProps={{ strategy: 'fixed' }}
          showPopperArrow={false}
          calendarStartDay={1}
          ariaLabel="fecha de arribo"
        />
      </div>
    )
  }

  const renderTextCell = (row, fieldIndex, label, editable) => {
    const value = getRowField(row, fieldIndex)

    return (
      <div key={`${row.id}-${fieldIndex}`} className="dashboard-cell">
        {editable ? (
          <input
            type="text"
            value={value}
            onChange={(e) => updateRowField(row.id, fieldIndex, e.target.value)}
            onClick={(e) => e.stopPropagation()}
            aria-label={label}
          />
        ) : (
          value
        )}
      </div>
    )
  }

  const handleFacturaUpload = async (rowId, file) => {
    if (!file) return

    setImageError('')

    try {
      const factura = await inspectAndSanitizeFactura(file)
      updateRowField(rowId, FACTURA_FIELD_INDEX, serializeFactura(factura))
    } catch (error) {
      setImageError(error instanceof Error ? error.message : 'No se pudo inspeccionar la factura')
    }
  }

  const renderFacturaPreview = (value, compact = false) => {
    const factura = parseFactura(value)
    if (!factura) return compact ? <span>PDF/JPG/XML</span> : 'Subir PDF, JPG o XML'

    if (factura.kind === 'jpg' && isImageData(factura.data)) {
      return <img src={factura.data} alt="" className={compact ? 'cell-image-thumb' : undefined} />
    }

    return (
      <span className={`factura-file-chip factura-${factura.kind}`}>
        {factura.kind.toUpperCase()}
      </span>
    )
  }

  const renderFacturaCell = (row, editable) => {
    const value = getRowField(row, FACTURA_FIELD_INDEX)
    const factura = parseFactura(value)

    return (
      <div className="dashboard-cell imagen-col">
        {editable ? (
          <label className="cell-image-upload" onClick={(e) => e.stopPropagation()}>
            {renderFacturaPreview(value, true)}
            <input
              type="file"
              accept={FACTURA_ACCEPT}
              onChange={(e) => {
                handleFacturaUpload(row.id, e.target.files?.[0])
                e.target.value = ''
              }}
            />
          </label>
        ) : factura ? (
          renderFacturaPreview(value, true)
        ) : null}
      </div>
    )
  }

  const handleEditClick = () => {
    if (actionMode === 'edit') {
      persistCompras(rows)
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

  const handleRowSelect = (event, rowId) => {
    const target = event.target instanceof Element ? event.target : event.target.parentElement
    if (
      target?.closest(
        'input, select, textarea, button, label, .stock-control, .costo-control, .react-datepicker-wrapper'
      )
    ) {
      return
    }
    handleSelectRow(rowId)
  }

  const handleSaveCompras = async () => {
    const now = (await ensureInternetDate()) || new Date()
    let nextRows = rows.filter((row) => !isEmptyCompraRow(row))
    const target = selectedRow ? nextRows.find((row) => row.id === selectedRow.id) ?? null : null

    if (target) {
      nextRows = nextRows.map((row) => {
        if (row.id !== target.id) return row
        const reportes = Array.isArray(row.reportes) ? row.reportes : []
        return {
          ...row,
          reportes: [buildCompraReporte(row, now), ...reportes],
        }
      })
      void appendAntecedenteToPieza(target, now)
      if (target.estado === 'comprado' && !target.ingresoGenerado) {
        try {
          const created = await registerIngresoFromCompra(target)
          if (created) {
            nextRows = nextRows.map((row) =>
              row.id === target.id ? { ...row, ingresoGenerado: true } : row
            )
          }
        } catch {
          /* conservar compra aunque falle el ingreso automático */
        }
      }
    }

    nextRows = persistCompras(nextRows)
    setRows(nextRows)
    setActionMode(null)
    setSaveLabel('Guardado')
    window.setTimeout(() => setSaveLabel('Guardar cambios'), 1500)
  }

  const handleAddPiece = () => {
    if (actionMode === 'add') {
      const nextRows = persistCompras(rows)
      setRows(nextRows)
      setActionMode(null)
      setSelectedRowId(null)
      return
    }

    const nextId = rows.reduce((max, row) => Math.max(max, row.id), 0) + 1
    const nextRows = [
      ...rows,
      {
        id: nextId,
        estado: 'pendeinte',
        descripcion: '',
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
    localStorage.setItem(COMPRAS_STORAGE_KEY, JSON.stringify(rows))
  }, [rows])

  useEffect(() => {
    const reloadCompras = () => {
      setRows(loadStoredRows())
    }
    window.addEventListener('almacen2-compras-updated', reloadCompras)
    const onStorage = (event) => {
      if (event.key && event.key !== COMPRAS_STORAGE_KEY) return
      reloadCompras()
    }
    window.addEventListener('storage', onStorage)
    return () => {
      window.removeEventListener('almacen2-compras-updated', reloadCompras)
      window.removeEventListener('storage', onStorage)
    }
  }, [])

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
    try {
      localStorage.setItem(PANEL_WIDTH_KEY, String(panelWidth))
    } catch {
      /* ignore */
    }
  }, [panelWidth])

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

  const handlePanelResizeStart = (event) => {
    event.preventDefault()
    panelResizeRef.current = { startX: event.clientX, startWidth: panelWidth }

    const onMove = (moveEvent) => {
      const start = panelResizeRef.current
      if (!start) return
      setPanelWidth(clampPanelWidth(start.startWidth + (start.startX - moveEvent.clientX)))
    }

    const onUp = () => {
      panelResizeRef.current = null
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseup', onUp)
    }

    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
    document.addEventListener('mousemove', onMove)
    document.addEventListener('mouseup', onUp)
  }

  return (
    <div className="main3-page">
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
                {onOpenOrdenes ? (
                  <li
                    onClick={() => {
                      setMenuOpen(false)
                      onOpenOrdenes()
                    }}
                  >
                    Órdenes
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
            <div className="compras-stat-boxes">
              <div className="compras-total-box">
                <span>Total comprado</span>
                <strong>{formatCostoTotal(totalComprado)}</strong>
              </div>
              <div className="compras-total-box compras-pendientes-box">
                <span>Piezas pendientes</span>
                <strong>{piezasPendientes}</strong>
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
            <button
              type="button"
              className="admin-action-box"
              onClick={() => downloadComprasCsv(rows)}
            >
              Descargar CSV
            </button>
            <button
              type="button"
              className={`admin-action-box${actionMode === 'add' ? ' active' : ''}`}
              onClick={handleAddPiece}
            >
              {actionMode === 'add' ? 'Confirmar' : 'Añadir compra'}
            </button>
            <button
              type="button"
              className={`admin-action-box${actionMode === 'remove' ? ' active' : ''}`}
              onClick={handleRemoveClick}
            >
              {actionMode === 'remove' && selectedRowId !== null ? 'Confirmar' : 'Quitar compra'}
            </button>
            {canEdit && (
              <button
                type="button"
                className={`admin-action-box${actionMode === 'edit' ? ' active' : ''}`}
                onClick={handleEditClick}
              >
                {actionMode === 'edit' && selectedRowId !== null ? 'Confirmar' : 'Editar compra'}
              </button>
            )}
            <button type="button" className="admin-action-box" onClick={() => void handleSaveCompras()}>
              {saveLabel}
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
              {paginatedRows.map((row) => {
                const editable = isRowEditable(row.id)
                const displayEstado = row.estado || 'sin estado'
                return (
                  <div
                    key={row.id}
                    className={`dashboard-grid-row selectable${
                      selectedRowId === row.id ? ' row-selected' : ''
                    }${actionMode === 'remove' && selectedRowId === row.id ? ' row-remove' : ''}`}
                    onMouseDown={(event) => handleRowSelect(event, row.id)}
                    onClick={(event) => handleRowSelect(event, row.id)}
                  >
                    <div className="dashboard-cell number">{row.id}</div>
                    {renderTextCell(row, COMPONENTE_FIELD_INDEX, 'Componente', editable)}
                    <div className={`dashboard-cell estado-col${getEstadoClass(displayEstado)}`}>
                      {editable ? (
                        <select
                          value={displayEstado}
                          onChange={(e) => updateRowEstado(row.id, e.target.value)}
                          onClick={(e) => e.stopPropagation()}
                          aria-label="Estado"
                        >
                          {ESTADO_OPTIONS.map((estado) => (
                            <option
                              key={estado.value}
                              value={estado.value}
                              disabled={!canChangeToEstado(row, estado.value)}
                            >
                              {estado.label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        formatEstadoLabel(displayEstado)
                      )}
                    </div>
                    <div className="dashboard-cell">
                      {getRowField(row, MARCA_FIELD_INDEX) || '—'}
                    </div>
                    {renderTextCell(
                      row,
                      COMERCIALIZADOR_FIELD_INDEX,
                      'Comercializador',
                      editable
                    )}
                    <div className="dashboard-cell stock-col">
                      {renderPzControl(row.id, getRowField(row, PZ_FIELD_INDEX), editable)}
                    </div>
                    {renderTextCell(row, GUIA_FIELD_INDEX, 'guia', editable)}
                    {renderFacturaCell(row, editable)}
                    <div className="dashboard-cell">
                      {renderCostoControl(row.id, getRowField(row, COSTO_FIELD_INDEX), editable)}
                    </div>
                    <div className="dashboard-cell">
                      {renderFechaArribo(
                        row.id,
                        getRowField(row, FECHA_ARRIBO_FIELD_INDEX),
                        editable
                      )}
                    </div>
                  </div>
                )
              })}
              {Array.from({ length: emptySlotCount }, (_, index) => (
                <div key={`empty-${activePage}-${index}`} className="dashboard-grid-row empty-slot">
                  {GRID_HEADERS.map((label) => (
                    <div
                      key={label}
                      className={`dashboard-cell empty${
                        label === 'Factura' ? ' imagen-col' : ''
                      }${label === 'ID' ? ' number' : ''}${label === 'Estado' ? ' estado-col' : ''}`}
                    />
                  ))}
                </div>
              ))}
            </div>
            </div>
            <aside
              className={`dashboard-panel${panelMinimized ? ' minimized' : ''}`}
              style={panelMinimized ? undefined : { width: `${panelWidth}px` }}
            >
            {!panelMinimized ? (
              <button
                type="button"
                className="dashboard-panel-resize"
                onMouseDown={handlePanelResizeStart}
                aria-label="Cambiar ancho del panel"
              />
            ) : null}
            <div className="dashboard-panel-toolbar">
              {!panelMinimized && (
                <div className="dashboard-panel-actions">
                  <button
                    type="button"
                    className="dashboard-panel-save"
                    onClick={() => void handleSaveCompras()}
                  >
                    {saveLabel}
                  </button>
                  <button
                    type="button"
                    className="dashboard-panel-save"
                    onClick={() =>
                      downloadComprasCsv(selectedRow ? [selectedRow] : rows)
                    }
                  >
                    Descargar CSV
                  </button>
                </div>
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
            {!panelMinimized && (
              selectedRow ? (
              <>
                <h2 className="dashboard-panel-title">Compra {selectedRow.id}</h2>
                <div className="dashboard-panel-fields">
                  <div className="dashboard-panel-item">
                    <span>Componente</span>
                    <strong>{getRowField(selectedRow, COMPONENTE_FIELD_INDEX) || '—'}</strong>
                  </div>
                  <div className="dashboard-panel-item dashboard-panel-item-estado">
                    <span>Estado</span>
                    {isPanelEditable(selectedRow.id) ? (
                      <div className="compra-estado-actions" role="group" aria-label="Estado de la compra">
                        {ESTADO_OPTIONS.map((estado) => (
                          <button
                            key={estado.value}
                            type="button"
                            className={`compra-estado-btn estado-${estado.value.replace(/\s+/g, '-')}${
                              (selectedRow.estado || 'sin estado') === estado.value ? ' active' : ''
                            }`}
                            disabled={!canChangeToEstado(selectedRow, estado.value)}
                            onClick={() => updateRowEstado(selectedRow.id, estado.value)}
                          >
                            {estado.label}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <strong
                        className={`dashboard-panel-estado${getEstadoClass(selectedRow.estado)}`}
                      >
                        {formatEstadoLabel(selectedRow.estado)}
                      </strong>
                    )}
                    {selectedRow.estado === 'urgente' ? (
                      <em className="dashboard-panel-urgente-desde">
                        Urgente desde {formatMexicoStamp(selectedRow.urgenteDesde) || '—'}
                      </em>
                    ) : null}
                    {isPanelEditable(selectedRow.id) &&
                    selectedRow.estado !== 'comprado' &&
                    getCompraMissingForComprado(selectedRow).length > 0 ? (
                      <ul className="compra-estado-checklist">
                        {getCompraMissingForComprado(selectedRow).map((item) => (
                          <li key={item}>{item} — pendiente</li>
                        ))}
                      </ul>
                    ) : null}
                    {selectedRow.estado === 'comprado' ? (
                      <em className="dashboard-panel-comprada-ok">Compra registrada</em>
                    ) : null}
                  </div>
                  <div className="dashboard-panel-item">
                    <span>Marca Fabricante</span>
                    <strong>{getRowField(selectedRow, MARCA_FIELD_INDEX) || '—'}</strong>
                    <em className="dashboard-panel-inherited">Heredada de la orden</em>
                  </div>
                  <div className="dashboard-panel-item">
                    <span>Comercializador</span>
                    {isFieldEditable(selectedRow.id) ? (
                      <input
                        type="text"
                        value={getRowField(selectedRow, COMERCIALIZADOR_FIELD_INDEX)}
                        onChange={(e) =>
                          updateRowField(
                            selectedRow.id,
                            COMERCIALIZADOR_FIELD_INDEX,
                            e.target.value
                          )
                        }
                        aria-label="Comercializador"
                      />
                    ) : (
                      <strong>{getRowField(selectedRow, COMERCIALIZADOR_FIELD_INDEX) || '—'}</strong>
                    )}
                  </div>
                  <div className="dashboard-panel-item">
                    <span>Piezas</span>
                    {renderPzControl(
                      selectedRow.id,
                      getRowField(selectedRow, PZ_FIELD_INDEX),
                      isFieldEditable(selectedRow.id)
                    )}
                  </div>
                  <div className="dashboard-panel-item">
                    <span>Guía</span>
                    {isFieldEditable(selectedRow.id) ? (
                      <input
                        type="text"
                        value={getRowField(selectedRow, GUIA_FIELD_INDEX)}
                        onChange={(e) =>
                          updateRowField(selectedRow.id, GUIA_FIELD_INDEX, e.target.value)
                        }
                        aria-label="Guía"
                      />
                    ) : (
                      <strong>{getRowField(selectedRow, GUIA_FIELD_INDEX) || '—'}</strong>
                    )}
                  </div>
                  <div className="dashboard-panel-item">
                    <span>Costo</span>
                    {renderCostoControl(
                      selectedRow.id,
                      getRowField(selectedRow, COSTO_FIELD_INDEX),
                      isFieldEditable(selectedRow.id)
                    )}
                  </div>
                  <div className="dashboard-panel-item">
                    <span>Fecha de arribo</span>
                    {isFieldEditable(selectedRow.id) ? (
                      renderFechaArribo(
                        selectedRow.id,
                        getRowField(selectedRow, FECHA_ARRIBO_FIELD_INDEX),
                        true
                      )
                    ) : (
                      <strong>{getRowField(selectedRow, FECHA_ARRIBO_FIELD_INDEX) || '—'}</strong>
                    )}
                  </div>
                </div>
                <div className="dashboard-panel-description">
                  <span>Descripción</span>
                  <textarea
                    value={selectedRow.descripcion ?? ''}
                    onChange={(e) => updateRowDescripcion(selectedRow.id, e.target.value)}
                    placeholder="Escribe una descripción de la compra"
                    rows={4}
                    aria-label="Descripción de la compra"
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
                  {historyOpen ? (
                    <div className="dashboard-panel-history-list">
                      {(selectedRow.reportes ?? []).length === 0 ? (
                        <p className="dashboard-panel-history-empty">Sin antecedentes</p>
                      ) : (
                        <ul>
                          {(selectedRow.reportes ?? []).map((reporte) => (
                            <li key={reporte.id}>
                              <strong>{formatMexicoStamp(reporte.fecha)}</strong>
                              {reporte.descripcion || reporte.texto ? (
                                <em>{reporte.descripcion || reporte.texto}</em>
                              ) : null}
                              <span>
                                {reporte.estado || '—'}
                                {reporte.pz ? ` · ${reporte.pz} pz` : ''}
                                {reporte.fechaArribo ? ` · arribo ${reporte.fechaArribo}` : ''}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ) : null}
                </div>
                <div className="dashboard-panel-image">
                  <span>Factura</span>
                  {isFieldEditable(selectedRow.id) ? (
                    <label className="dashboard-panel-image-box">
                      {selectedFactura?.kind === 'jpg' && isImageData(selectedFactura.data) ? (
                        <img src={selectedFactura.data} alt={`Factura ${selectedRow.id}`} />
                      ) : selectedFactura ? (
                        <span className="dashboard-panel-file">
                          <strong>{selectedFactura.kind.toUpperCase()}</strong>
                          <em>{selectedFactura.name}</em>
                        </span>
                      ) : (
                        'Subir PDF, JPG o XML'
                      )}
                      <input
                        type="file"
                        accept={FACTURA_ACCEPT}
                        onChange={(e) => {
                          handleFacturaUpload(selectedRow.id, e.target.files?.[0])
                          e.target.value = ''
                        }}
                      />
                    </label>
                  ) : selectedFactura ? (
                    <div className="dashboard-panel-image-box">
                      {selectedFactura?.kind === 'jpg' && isImageData(selectedFactura.data) ? (
                        <img src={selectedFactura.data} alt={`Factura ${selectedRow.id}`} />
                      ) : (
                        <span className="dashboard-panel-file">
                          <strong>{selectedFactura.kind.toUpperCase()}</strong>
                          <em>{selectedFactura.name}</em>
                        </span>
                      )}
                    </div>
                  ) : null}
                  {selectedFactura ? (
                    <a
                      className="dashboard-panel-file-link"
                      href={selectedFactura.data}
                      download={selectedFactura.name}
                    >
                      Descargar
                    </a>
                  ) : null}
                  {imageError ? <p className="dashboard-panel-image-error">{imageError}</p> : null}
                </div>
              </>
              ) : (
              <p className="dashboard-panel-empty">Selecciona una compra</p>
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
