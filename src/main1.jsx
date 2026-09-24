import { useEffect, useRef, useState } from 'react'
import DatePicker, { registerLocale } from 'react-datepicker'
import { es } from 'date-fns/locale'
import { format, isValid, parse } from 'date-fns'
import aviaMintLogo from './assets/aviamint-logo.png'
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
import { addFabricante, fabricanteOptions, getFabricantes } from './fabricantes.js'
import {
  addNombreComponente,
  componenteOptions,
  formatComponenteOptionLabel,
} from './nombresComponentes.js'
import {
  addNombreConsumible,
  consumibleOptions,
  formatConsumibleOptionLabel,
} from './nombresConsuibles.js'
import {
  deleteComponente,
  deleteConsumible,
  fetchComponentes,
  fetchConsumibles,
  fetchStock,
  saveComponentes,
  saveConsumibles,
  saveStockConsumibles,
  saveStockPiezas,
} from './componentesApi.js'
import { NOTIF_TIPOS, postNotificacion } from './notificacionesApi.js'
import { loadAeronavesOptions } from './aeronavesStorage.js'
import 'react-datepicker/dist/react-datepicker.css'
import { HeaderPerfilMenuItem } from './perfil.jsx'
import './main1.css'

registerLocale('es', es)

const DATE_FORMAT = 'dd/MM/yy'


const GRID_HEADERS = ['ID', 'Componente', 'Fabricante', 'Estado', 'Horas totales', 'Responsable de Mantenimiento', 'Stock', 'N/P', 'N/S', 'Imagen']
const STOCK_HEADERS = ['ID', 'Componente', 'Fabricante', 'Estado', 'Horas totales', 'Valor', 'Stock', 'N/P', 'N/S', 'Imagen']
const FIELD_COUNT = 11
const IMAGE_FIELD_INDEX = 5
const COMPONENTE_FIELD_INDEX = 1
const HORAS_FIELD_INDEX = 0
const COSTO_FIELD_INDEX = 2
const STOCK_FIELD_INDEX = 3
const NS_FIELD_INDEX = 4
const RESPONSABLE_FIELD_INDEX = 6
const NP_FIELD_INDEX = 7
const FABRICANTE_FIELD_INDEX = 8
const FECHA_CADUCIDAD_FIELD_INDEX = 9
const LIMITE_ESTABLECIDO_FIELD_INDEX = 10
const DEFAULT_ROWS_PER_PAGE = 16
const MOBILE_ROWS_PER_PAGE = 8

function useRowsPerPage() {
  const [rowsPerPage, setRowsPerPage] = useState(() =>
    typeof window !== 'undefined' && window.innerWidth <= 768
      ? MOBILE_ROWS_PER_PAGE
      : DEFAULT_ROWS_PER_PAGE
  )

  useEffect(() => {
    const media = window.matchMedia('(max-width: 768px)')
    const update = () =>
      setRowsPerPage(media.matches ? MOBILE_ROWS_PER_PAGE : DEFAULT_ROWS_PER_PAGE)
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])

  return rowsPerPage
}
const ESTADOS = ['Cuarentena', 'Inspección', 'Uso', 'Crítico', 'Almacenaje', 'Sospechoso']
const IMAGE_ACCEPT = 'image/png,image/jpeg,.png,.jpg,.jpeg'
const PIEZAS_STORAGE = {
  key: 'almacen2-piezas',
  savedAt: 'almacen2-piezas-at',
  syncAt: 'almacen2-piezas-sync',
}

const CONSUMIBLES_STORAGE = {
  key: 'almacen2-consumibles',
  savedAt: 'almacen2-consumibles-at',
  syncAt: 'almacen2-consumibles-sync',
}

const STOCK_PIEZAS_STORAGE = {
  key: 'almacen2-stock-piezas',
  savedAt: 'almacen2-stock-piezas-at',
  syncAt: 'almacen2-stock-piezas-sync',
}

const STOCK_CONSUMIBLES_STORAGE = {
  key: 'almacen2-stock-consumibles',
  savedAt: 'almacen2-stock-consumibles-at',
  syncAt: 'almacen2-stock-consumibles-sync',
}
const OTHER_FABRICANTE_VALUE = '__otra__'
const OTHER_COMPONENTE_VALUE = '__otro_componente__'
const PANEL_WIDTH_KEY = 'almacen2-panel-width'
const PANEL_WIDTH_DEFAULT = 416
const PANEL_WIDTH_MIN = 280
const PANEL_WIDTH_MAX = 640

const loadPanelWidth = () => {
  const saved = Number(localStorage.getItem(PANEL_WIDTH_KEY))
  if (!Number.isFinite(saved)) return PANEL_WIDTH_DEFAULT
  return Math.min(PANEL_WIDTH_MAX, Math.max(PANEL_WIDTH_MIN, saved))
}

const isAllowedImageFile = (file) => {
  if (!(file instanceof File)) return false
  const name = file.name.toLowerCase()
  const validName = name.endsWith('.png') || name.endsWith('.jpg') || name.endsWith('.jpeg')
  const type = file.type.toLowerCase()
  const validType =
    !type ||
    type === 'image/png' ||
    type === 'image/jpeg' ||
    type === 'image/jpg' ||
    type === 'image/pjpeg' ||
    type === 'application/octet-stream'
  return validName && validType
}

const isImageData = (value) =>
  typeof value === 'string' &&
  (value.startsWith('data:image/png;base64,') || value.startsWith('data:image/jpeg;base64,'))

const INITIAL_ROWS = []

const parseCaducidadDate = (value) => {
  if (!value || typeof value !== 'string') return null
  const trimmed = value.trim()
  const parsed = parse(trimmed, DATE_FORMAT, new Date())
  return isValid(parsed) && format(parsed, DATE_FORMAT) === trimmed ? parsed : null
}

const maskCaducidadDate = (raw) => {
  const digits = String(raw).replace(/\D/g, '').slice(0, 6)
  if (digits.length <= 2) return digits
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`
}

const padFields = (fields) =>
  Array.from({ length: FIELD_COUNT }, (_, index) => fields?.[index] ?? '')

const formatReporteFecha = (value) => formatMexicoStamp(value)

const displayValue = (value) => {
  const text = String(value ?? '').trim()
  return text || '—'
}

const buildReporteSnapshot = (row) => ({
  componente: getRowField(row, COMPONENTE_FIELD_INDEX),
  fabricante: getRowField(row, FABRICANTE_FIELD_INDEX),
  estado: row.estado ?? '',
  horas: getRowField(row, HORAS_FIELD_INDEX),
  responsable: getRowField(row, RESPONSABLE_FIELD_INDEX),
  descripcion: row.descripcion ?? '',
  ns: getRowField(row, NS_FIELD_INDEX),
  np: getRowField(row, NP_FIELD_INDEX),
  imagen: getRowField(row, IMAGE_FIELD_INDEX),
  fechaCaducidad: getRowField(row, FECHA_CADUCIDAD_FIELD_INDEX),
  limiteEstablecido: getRowField(row, LIMITE_ESTABLECIDO_FIELD_INDEX),
  vidaRemanente: computeVidaRemanente(
    getRowField(row, LIMITE_ESTABLECIDO_FIELD_INDEX),
    getRowField(row, HORAS_FIELD_INDEX)
  ),
})

const normalizeRows = (parsed) => {
  if (!Array.isArray(parsed)) return []
  return parsed.map((row, index) => {
    const fields = padFields(row.fields)
    const fillField = (fieldIndex, value) => {
      if (String(fields[fieldIndex] ?? '').trim()) return
      const text = String(value ?? '').trim()
      if (text) fields[fieldIndex] = text
    }
    fillField(COMPONENTE_FIELD_INDEX, row.nombre ?? row.consumible)
    fillField(STOCK_FIELD_INDEX, row.stock)
    fillField(NS_FIELD_INDEX, row.ns ?? row.serie)
    fillField(HORAS_FIELD_INDEX, row.horas)
    fillField(COSTO_FIELD_INDEX, row.costo)
    fillField(RESPONSABLE_FIELD_INDEX, row.responsable)
    fillField(NP_FIELD_INDEX, row.np)
    fillField(IMAGE_FIELD_INDEX, row.imagen)
    fillField(FECHA_CADUCIDAD_FIELD_INDEX, row.fecha_caducidad ?? row.fechaCaducidad)
    fillField(LIMITE_ESTABLECIDO_FIELD_INDEX, row.limite_establecido ?? row.limiteEstablecido)
    const idNum = Number(row.id)
    return {
      ...row,
      id: Number.isFinite(idNum) && idNum > 0 ? idNum : index + 1,
      estado: row.estado ?? '',
      minStock: Number.isFinite(Number(row.minStock)) ? Number(row.minStock) : 0,
      fields,
      reportes: Array.isArray(row.reportes) ? row.reportes : [],
      aeronaveInstalada: row.aeronaveInstalada ?? '',
    }
  }).filter((row) => {
    const name = String(row.fields?.[COMPONENTE_FIELD_INDEX] ?? '').trim()
    const fabricante = String(row.fields?.[FABRICANTE_FIELD_INDEX] ?? '').trim()
    const descripcion = String(row.descripcion ?? '').trim()
    const hasId = Number.isFinite(Number(row.id)) && Number(row.id) > 0
    return Boolean(name || fabricante || descripcion) || hasId
  })
}

const loadStoredRows = (storage = PIEZAS_STORAGE, fallbackStorage = null) => {
  try {
    let raw = localStorage.getItem(storage.key)
    if ((!raw || raw === '[]') && fallbackStorage && fallbackStorage.key !== storage.key) {
      raw = localStorage.getItem(fallbackStorage.key)
    }
    if (!raw) return INITIAL_ROWS
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed) || parsed.length === 0) return INITIAL_ROWS
    return normalizeRows(parsed)
  } catch {
    return INITIAL_ROWS
  }
}

const persistLocal = (rows, synced = false, storage = PIEZAS_STORAGE) => {
  const stamp = Date.now()
  localStorage.setItem(storage.key, JSON.stringify(rows))
  localStorage.setItem(storage.savedAt, String(stamp))
  if (synced) localStorage.setItem(storage.syncAt, String(stamp))
}

const getCatalogStorage = (consumiblesMode) =>
  consumiblesMode ? CONSUMIBLES_STORAGE : PIEZAS_STORAGE

const persistRows = (rows, synced, storage, inventoryValue, consumiblesMode) => {
  persistLocal(rows, synced, storage)
  if (!inventoryValue) return
  const catalogStorage = getCatalogStorage(consumiblesMode)
  if (catalogStorage.key !== storage.key) {
    persistLocal(rows, synced, catalogStorage)
  }
}

const hasUnsyncedLocal = (storage = PIEZAS_STORAGE) =>
  Number(localStorage.getItem(storage.savedAt) || 0) >
  Number(localStorage.getItem(storage.syncAt) || 0)

const getRowField = (row, index) => row.fields?.[index] ?? ''

const parseStock = (value) => {
  const parsed = Number.parseInt(String(value).trim(), 10)
  return Number.isFinite(parsed) ? parsed : 0
}

const computeVidaRemanente = (limite, horas) => {
  const limiteText = String(limite ?? '').trim()
  if (!limiteText) return ''
  const limiteNum = Number.parseInt(limiteText, 10)
  if (!Number.isFinite(limiteNum)) return ''
  return String(limiteNum - parseStock(horas))
}

const getVidaRemanente = (row) =>
  computeVidaRemanente(
    getRowField(row, LIMITE_ESTABLECIDO_FIELD_INDEX),
    getRowField(row, HORAS_FIELD_INDEX)
  )

const formatVidaRemanente = (row) => {
  const value = getVidaRemanente(row)
  return value !== '' ? value : '—'
}

const getVidaRemanenteAlertClass = (row) => {
  const value = getVidaRemanente(row)
  if (value === '') return ''
  return parseStock(value) <= 0 ? ' vida-baja' : ''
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
  if (estado === 'Almacenaje') return ' estado-almacenaje'
  if (estado === 'Sospechoso de estado' || estado === 'Sospechoso') return ' estado-sospechoso'
  return ''
}

const rowMatchesFilter = (row, filter, estados = [], marcas = []) => {
  if (estados.length && !estados.includes(row.estado)) return false

  const marca = getRowField(row, FABRICANTE_FIELD_INDEX)
  if (marcas.length && !marcas.includes(marca)) return false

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
  onOpenOrdenes,
  onOpenConsumibles,
  onOpenAeronaves,
  onOpenPerfil,
  perfilMenuLabel = 'Perfil',
  username = '',
  consumiblesMode = false,
  customGridHeaders = null,
  estadosCatalog = null,
  defaultEstadoCatalog = null,
  estadoClassResolver = null,
  canEdit = true,
  readOnly = false,
  hidePanel = false,
  inventoryValue = false,
  editCostoOnly = false,
  restrictedEdit = false,
  canAdd = true,
  canRemove = true,
  stockCatalog = 'Piezas',
  onStockCatalogChange = null,
}) {
  const catalogStorage = consumiblesMode ? CONSUMIBLES_STORAGE : PIEZAS_STORAGE
  const storage = catalogStorage
  const saveCatalogRows = consumiblesMode ? saveConsumibles : saveComponentes
  const saveRowsApi = inventoryValue
    ? consumiblesMode
      ? saveStockConsumibles
      : saveStockPiezas
    : saveCatalogRows
  const estados = estadosCatalog ?? ESTADOS
  const defaultEstado = defaultEstadoCatalog ?? 'Cuarentena'
  const estadoClass = estadoClassResolver ?? getEstadoClass
  const estadoSelectValue = (current) => {
    const value = String(current ?? '').trim()
    return estados.includes(value) ? value : defaultEstado
  }
  const labels = consumiblesMode
    ? {
        item: 'Consumible',
        add: 'Añadir consumible',
        remove: 'Quitar consumible',
        edit: 'Editar consumible',
        panelTitle: (id) => `Consumible ${id}`,
        panelEmpty: 'Selecciona un consumible',
        descPlaceholder: 'Escribe una descripción del consumible',
        notifNueva: 'Almacén — Consumible nuevo',
        notifBorrada: 'Almacén — Consumible borrado',
      }
    : {
        item: 'Componente',
        add: 'Añadir pieza',
        remove: 'Quitar pieza',
        edit: 'Editar pieza',
        panelTitle: (id) => `Pieza ${id}`,
        panelEmpty: 'Selecciona una pieza',
        descPlaceholder: 'Escribe una descripción de la pieza',
        notifNueva: 'Almacén — Pieza nueva',
        notifBorrada: 'Almacén — Pieza borrada',
      }
  const [menuOpen, setMenuOpen] = useState(false)
  const [activePage, setActivePage] = useState(1)
  const [filterOpen, setFilterOpen] = useState(false)
  const [filterText, setFilterText] = useState('')
  const [filterEstados, setFilterEstados] = useState([])
  const [filterMarcas, setFilterMarcas] = useState([])
  const [actionMode, setActionMode] = useState(null)
  const [selectedRowId, setSelectedRowId] = useState(null)
  const [rows, setRows] = useState(() => loadStoredRows(storage))
  const [imageError, setImageError] = useState('')
  const [panelMinimized, setPanelMinimized] = useState(false)
  const [panelWidth, setPanelWidth] = useState(loadPanelWidth)
  const [saveLabel, setSaveLabel] = useState('Guardar')
  const [historyOpen, setHistoryOpen] = useState(false)
  const [reporteDraft, setReporteDraft] = useState('')
  const [aeronavesOptions, setAeronavesOptions] = useState(() => loadAeronavesOptions())
  const [fabricanteOtherRowId, setFabricanteOtherRowId] = useState(null)
  const [fabricanteOtherText, setFabricanteOtherText] = useState('')
  const [componenteOtherRowId, setComponenteOtherRowId] = useState(null)
  const [componenteOtherText, setComponenteOtherText] = useState('')
  const menuRef = useRef(null)
  const filterRef = useRef(null)
  const skipFilterPageResetRef = useRef(false)
  const mexicoNow = useInternetMexicoTime()
  const rowsRef = useRef(rows)
  rowsRef.current = rows
  const panelWidthRef = useRef(panelWidth)
  panelWidthRef.current = panelWidth
  const panelResizeRef = useRef({ active: false, startX: 0, startWidth: PANEL_WIDTH_DEFAULT })

  const handlePanelResizeStart = (event) => {
    if (panelMinimized) return
    event.preventDefault()
    panelResizeRef.current = {
      active: true,
      startX: event.clientX,
      startWidth: panelWidthRef.current,
    }
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
  }

  useEffect(() => {
    const handleMove = (event) => {
      if (!panelResizeRef.current.active) return
      const delta = panelResizeRef.current.startX - event.clientX
      const next = Math.min(
        PANEL_WIDTH_MAX,
        Math.max(PANEL_WIDTH_MIN, panelResizeRef.current.startWidth + delta)
      )
      setPanelWidth(next)
    }

    const handleUp = () => {
      if (!panelResizeRef.current.active) return
      panelResizeRef.current.active = false
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      localStorage.setItem(PANEL_WIDTH_KEY, String(panelWidthRef.current))
    }

    window.addEventListener('mousemove', handleMove)
    window.addEventListener('mouseup', handleUp)
    return () => {
      window.removeEventListener('mousemove', handleMove)
      window.removeEventListener('mouseup', handleUp)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }
  }, [])

  const normalizedFilter = filterText.trim().toLowerCase()
  const visibleRows = rows.filter((row) =>
    rowMatchesFilter(row, normalizedFilter, filterEstados, filterMarcas)
  )
  const hasActiveFilters =
    Boolean(normalizedFilter) || filterEstados.length > 0 || filterMarcas.length > 0
  const rowsPerPage = useRowsPerPage()
  const totalPages = Math.max(1, Math.ceil(visibleRows.length / rowsPerPage))
  const paginatedRows = visibleRows.slice(
    (activePage - 1) * rowsPerPage,
    activePage * rowsPerPage
  )
  const emptySlotCount = Math.max(0, rowsPerPage - paginatedRows.length)
  const selectedRow = rows.find((row) => row.id === selectedRowId) ?? null
  const gridHeaders = inventoryValue
    ? customGridHeaders ?? STOCK_HEADERS
    : customGridHeaders ?? GRID_HEADERS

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

  const isFieldEditable = (rowId, field) => {
    if (!isRowEditable(rowId)) return false
    if (!restrictedEdit) return true
    return (
      field === 'estado' ||
      field === 'horas' ||
      field === 'imagen' ||
      field === 'componente' ||
      field === 'fabricante' ||
      field === 'limiteEstablecido'
    )
  }

  const canManageRows = canEdit && !readOnly && !editCostoOnly
  const canAddPiezas = canAdd && canManageRows
  const canRemovePiezas = canRemove && canManageRows && !restrictedEdit
  const canUseAntecedentes = canEdit && !readOnly && !editCostoOnly

  const isCostoEditable = (rowId) =>
    selectedRowId === rowId &&
    (editCostoOnly
      ? actionMode === 'edit'
      : isRowEditable(rowId))

  const isStockEditable = (rowId) => {
    if (readOnly) return false
    if (inventoryValue) return true
    return isFieldEditable(rowId, 'stock')
  }

  const isFechaCaducidadEditable = (rowId) => {
    if (readOnly) return false
    if (inventoryValue && consumiblesMode) {
      return editCostoOnly
        ? actionMode === 'edit' && selectedRowId === rowId
        : true
    }
    return isFieldEditable(rowId, 'fechaCaducidad')
  }

  const updateRowEstado = (rowId, estado) => {
    setRows((prev) => prev.map((row) => (row.id === rowId ? { ...row, estado } : row)))
  }

  const updateRowAeronave = (rowId, aeronaveInstalada) => {
    setRows((prev) =>
      prev.map((row) => (row.id === rowId ? { ...row, aeronaveInstalada } : row))
    )
  }

  const countInspecciones = (row) =>
    (row.reportes ?? []).filter((reporte) => reporte.estado === 'Inspección').length

  const toggleFilterEstado = (estado) => {
    setFilterEstados((prev) =>
      prev.includes(estado) ? prev.filter((item) => item !== estado) : [...prev, estado]
    )
  }

  const toggleFilterMarca = (marca) => {
    setFilterMarcas((prev) =>
      prev.includes(marca) ? prev.filter((item) => item !== marca) : [...prev, marca]
    )
  }

  const marcaFilterTags = [...new Set([
    ...getFabricantes(),
    ...rows.map((row) => getRowField(row, FABRICANTE_FIELD_INDEX).trim()).filter(Boolean),
    ...filterMarcas,
  ])].sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }))

  const updateRowDescripcion = (rowId, descripcion) => {
    if (restrictedEdit) return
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
    if (
      restrictedEdit &&
      index !== HORAS_FIELD_INDEX &&
      index !== IMAGE_FIELD_INDEX &&
      index !== COMPONENTE_FIELD_INDEX &&
      index !== FABRICANTE_FIELD_INDEX &&
      index !== LIMITE_ESTABLECIDO_FIELD_INDEX
    ) {
      return
    }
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

  const setLimiteEstablecidoValue = (rowId, raw) => {
    if (raw === '') {
      updateRowField(rowId, LIMITE_ESTABLECIDO_FIELD_INDEX, '')
      return
    }

    if (!/^\d+$/.test(raw)) return
    updateRowField(rowId, LIMITE_ESTABLECIDO_FIELD_INDEX, String(Number.parseInt(raw, 10)))
  }

  const setHorasValue = (rowId, raw) => {
    if (raw === '') {
      updateRowField(rowId, HORAS_FIELD_INDEX, '')
      return
    }

    if (!/^\d+$/.test(raw)) return
    updateRowField(rowId, HORAS_FIELD_INDEX, String(Number.parseInt(raw, 10)))
  }

  const bumpStock = (rowId, current, delta) => {
    updateRowField(rowId, STOCK_FIELD_INDEX, String(Math.max(0, parseStock(current) + delta)))
  }

  const setMinStockValue = (rowId, raw) => {
    if (restrictedEdit) return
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
    if (restrictedEdit) return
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

  const itemOptions = consumiblesMode ? consumibleOptions : componenteOptions
  const formatItemOptionLabel = consumiblesMode
    ? formatConsumibleOptionLabel
    : formatComponenteOptionLabel
  const addItemNombre = consumiblesMode ? addNombreConsumible : addNombreComponente

  const commitOtherComponente = (rowId) => {
    const value = componenteOtherText.trim()
    setComponenteOtherRowId(null)
    setComponenteOtherText('')
    if (!value) return
    addItemNombre(value)
    updateRowField(rowId, COMPONENTE_FIELD_INDEX, value)
  }

  const renderComponenteControl = (rowId, current, editable) => {
    if (!editable) {
      return current || ''
    }

    const otherLabel = consumiblesMode ? 'Otro consumible...' : 'Otro componente...'
    const newItemLabel = consumiblesMode ? 'Nuevo consumible' : 'Nuevo componente'
    const fieldLabel = consumiblesMode ? 'Consumible' : 'Componente'

    if (componenteOtherRowId === rowId) {
      return (
        <input
          type="text"
          value={componenteOtherText}
          placeholder={newItemLabel}
          onChange={(e) => setComponenteOtherText(e.target.value)}
          onClick={(e) => e.stopPropagation()}
          onBlur={() => commitOtherComponente(rowId)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              commitOtherComponente(rowId)
            }
            if (e.key === 'Escape') {
              setComponenteOtherRowId(null)
              setComponenteOtherText('')
            }
          }}
          aria-label={newItemLabel}
          autoFocus
        />
      )
    }

    return (
      <select
        value={current}
        onChange={(e) => {
          if (e.target.value === OTHER_COMPONENTE_VALUE) {
            setComponenteOtherRowId(rowId)
            setComponenteOtherText('')
            return
          }
          updateRowField(rowId, COMPONENTE_FIELD_INDEX, e.target.value)
        }}
        onClick={(e) => e.stopPropagation()}
        aria-label={fieldLabel}
      >
        <option value="">Seleccionar</option>
        {itemOptions(current).map((item) => (
          <option key={item.value} value={item.value} title={item.comentario || undefined}>
            {formatItemOptionLabel(item)}
          </option>
        ))}
        <option value={OTHER_COMPONENTE_VALUE}>{otherLabel}</option>
      </select>
    )
  }

  const commitOtherFabricante = (rowId) => {
    const value = fabricanteOtherText.trim()
    setFabricanteOtherRowId(null)
    setFabricanteOtherText('')
    if (!value) return
    addFabricante(value)
    updateRowField(rowId, FABRICANTE_FIELD_INDEX, value)
  }

  const renderFabricanteControl = (rowId, current, editable) => {
    if (!editable) {
      return current || ''
    }

    if (fabricanteOtherRowId === rowId) {
      return (
        <input
          type="text"
          value={fabricanteOtherText}
          placeholder="Nueva marca"
          onChange={(e) => setFabricanteOtherText(e.target.value)}
          onClick={(e) => e.stopPropagation()}
          onBlur={() => commitOtherFabricante(rowId)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              commitOtherFabricante(rowId)
            }
            if (e.key === 'Escape') {
              setFabricanteOtherRowId(null)
              setFabricanteOtherText('')
            }
          }}
          aria-label="Nueva marca de fabricante"
          autoFocus
        />
      )
    }

    return (
      <select
        value={current}
        onChange={(e) => {
          if (e.target.value === OTHER_FABRICANTE_VALUE) {
            setFabricanteOtherRowId(rowId)
            setFabricanteOtherText('')
            return
          }
          updateRowField(rowId, FABRICANTE_FIELD_INDEX, e.target.value)
        }}
        onClick={(e) => e.stopPropagation()}
        aria-label="Fabricante"
      >
        <option value="">Seleccionar</option>
        {fabricanteOptions(current).map((marca) => (
          <option key={marca} value={marca}>
            {marca}
          </option>
        ))}
        <option value={OTHER_FABRICANTE_VALUE}>Otra marca...</option>
      </select>
    )
  }

  const renderFechaCaducidad = (rowId, value, editable) => {
    if (!editable) {
      return value || '—'
    }

    return (
      <div
        className="fecha-caducidad-picker"
        onClick={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <DatePicker
          selected={parseCaducidadDate(value)}
          onChange={(date) =>
            updateRowField(rowId, FECHA_CADUCIDAD_FIELD_INDEX, date ? format(date, DATE_FORMAT) : '')
          }
          onChangeRaw={(event) => {
            event.target.value = maskCaducidadDate(event.target.value)
          }}
          dateFormat={DATE_FORMAT}
          placeholderText="dd/mm/yy"
          locale="es"
          portalId="root"
          popperProps={{ strategy: 'fixed' }}
          showPopperArrow={false}
          calendarStartDay={1}
          ariaLabel="Fecha de caducidad"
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
      setFabricanteOtherRowId(null)
      setFabricanteOtherText('')
      setComponenteOtherRowId(null)
      setComponenteOtherText('')
      return
    }

    setActionMode('edit')
    setSelectedRowId(null)
    setFabricanteOtherRowId(null)
    setFabricanteOtherText('')
    setComponenteOtherRowId(null)
    setComponenteOtherText('')
  }

  const handleRemoveClick = async () => {
    if (!canRemovePiezas) return
    if (actionMode === 'remove') {
      if (selectedRowId === null) {
        setActionMode(null)
        return
      }

      const removedId = selectedRowId
      const removed = rows.find((row) => row.id === removedId)
      const nextRows = rows.filter((row) => row.id !== removedId)

      try {
        if (consumiblesMode) await deleteConsumible(removedId)
        else await deleteComponente(removedId)
      } catch {
        // Si el backend no responde, igual se quita en pantalla y al guardar.
      }

      persistRows(nextRows, false, storage, inventoryValue, consumiblesMode)
      setRows(nextRows)
      setActionMode(null)
      setSelectedRowId(null)
      void saveRowsApi(nextRows)
        .then((saved) => persistRows(normalizeRows(saved), true, storage, inventoryValue, consumiblesMode))
        .catch(() => {})
      if (removed) {
        void postNotificacion({
          tipo: NOTIF_TIPOS.PIEZA_BORRADA,
          titulo: labels.notifBorrada,
          datos: {
            id: removed.id,
            componente: getRowField(removed, COMPONENTE_FIELD_INDEX),
            fabricante: getRowField(removed, FABRICANTE_FIELD_INDEX),
            estado: removed.estado ?? '',
            np: getRowField(removed, NP_FIELD_INDEX),
            ns: getRowField(removed, NS_FIELD_INDEX),
          },
        })
      }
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

  const handleSavePanel = async () => {
    persistRows(rows, false, storage, inventoryValue, consumiblesMode)
    setActionMode(null)
    try {
      const saved = await saveRowsApi(rows)
      const nextRows = normalizeRows(saved)
      persistRows(nextRows, true, storage, inventoryValue, consumiblesMode)
      setRows(nextRows)
      setSaveLabel('Guardado')
    } catch {
      setSaveLabel('Sin DB')
    }
    window.setTimeout(() => setSaveLabel('Guardar'), 1500)
  }

  const handleAddPiece = () => {
    if (!canAddPiezas) return
    if (actionMode === 'add') {
      const added = rows.find((row) => row.id === selectedRowId)
      if (added) {
        void postNotificacion({
          tipo: NOTIF_TIPOS.PIEZA_NUEVA,
          titulo: labels.notifNueva,
          datos: {
            id: added.id,
            componente: getRowField(added, COMPONENTE_FIELD_INDEX),
            fabricante: getRowField(added, FABRICANTE_FIELD_INDEX),
            estado: added.estado ?? '',
            stock: getRowField(added, STOCK_FIELD_INDEX),
            np: getRowField(added, NP_FIELD_INDEX),
          },
        })
      }
      setActionMode(null)
      setSelectedRowId(null)
      return
    }

    const nextId = rows.reduce((max, row) => Math.max(max, row.id), 0) + 1
    const nextRows = [
      ...rows,
      {
        id: nextId,
        estado: defaultEstado,
        descripcion: '',
        minStock: 0,
        reportes: [],
        aeronaveInstalada: '',
        fields: Array.from({ length: FIELD_COUNT }, () => ''),
      },
    ]
    const targetPage = Math.max(1, Math.ceil(nextRows.length / rowsPerPage))

    skipFilterPageResetRef.current = true
    setFilterText('')
    setFilterEstados([])
    setFilterMarcas([])
    setRows(nextRows)
    setActivePage(targetPage)
    setActionMode('add')
    setSelectedRowId(nextId)
  }

  useEffect(() => {
    setAeronavesOptions(loadAeronavesOptions())
  }, [selectedRowId])

  useEffect(() => {
    let cancelled = false
    const fetchRows = inventoryValue
      ? () => fetchStock(consumiblesMode ? 'consumibles' : 'piezas')
      : consumiblesMode
        ? fetchConsumibles
        : fetchComponentes

    const loadFromApi = async () => {
      try {
        if (hasUnsyncedLocal(storage)) {
          try {
            const saved = await saveRowsApi(rowsRef.current)
            if (cancelled) return
            const nextRows = normalizeRows(saved)
            persistRows(nextRows, true, storage, inventoryValue, consumiblesMode)
            setRows(nextRows)
            return
          } catch {
            return
          }
        }

        const data = await fetchRows()
        if (cancelled) return
        const apiRows = normalizeRows(data)
        const localRows = rowsRef.current

        if (apiRows.length === 0 && localRows.length > 0) {
          try {
            const saved = inventoryValue
              ? await saveRowsApi(localRows)
              : await saveCatalogRows(localRows)
            if (cancelled) return
            const nextRows = normalizeRows(saved)
            persistRows(nextRows, true, storage, inventoryValue, consumiblesMode)
            setRows(nextRows)
          } catch {
            // Backend apagado: conservar filas locales.
          }
          return
        }

        const nextRows = apiRows
        persistRows(nextRows, true, storage, inventoryValue, consumiblesMode)
        setRows(nextRows)
      } catch {
        // Si el backend no está activo se usa el cache local.
      }
    }

    loadFromApi()
    return () => {
      cancelled = true
    }
  }, [consumiblesMode, inventoryValue, storage])

  useEffect(() => {
    if (activePage > totalPages) {
      setActivePage(totalPages)
    }
  }, [activePage, totalPages])

  useEffect(() => {
    return () => {
      const snapshot = rowsRef.current
      persistRows(snapshot, false, storage, inventoryValue, consumiblesMode)
      void saveRowsApi(snapshot)
        .then((saved) => persistRows(normalizeRows(saved), true, storage, inventoryValue, consumiblesMode))
        .catch(() => {})
    }
  }, [consumiblesMode, inventoryValue, storage])

  useEffect(() => {
    if (skipFilterPageResetRef.current) {
      skipFilterPageResetRef.current = false
      return
    }

    setActivePage(1)
  }, [normalizedFilter, filterEstados, filterMarcas])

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
    <div className={`main1-page${consumiblesMode ? ' consumibles-page' : ''}${inventoryValue ? ' stock-page' : ''}`}>
      <header>
        {inventoryValue ? (
          <h1 className="header-page-title">Stock</h1>
        ) : consumiblesMode ? (
          <h1 className="header-page-title">Consumibles</h1>
        ) : null}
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
                {inventoryValue && onBack ? (
                  <li
                    onClick={() => {
                      setMenuOpen(false)
                      onBack()
                    }}
                  >
                    Compras
                  </li>
                ) : null}
                {inventoryValue && onOpenOrdenes ? (
                  <li
                    onClick={() => {
                      setMenuOpen(false)
                      onOpenOrdenes()
                    }}
                  >
                    Órdenes
                  </li>
                ) : null}
                {onOpenAeronaves ? (
                  <li
                    onClick={() => {
                      setMenuOpen(false)
                      onOpenAeronaves()
                    }}
                  >
                    Aeronaves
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
                <span>Hoy México</span>
                <strong>{formatFechaHoy(mexicoNow)}</strong>
              </div>
              {inventoryValue ? (
                <div className="inventario-total-box">
                  <span>Valor inventario</span>
                  <strong>{formatCostoAmount(totalInventario)}</strong>
                </div>
              ) : null}
            </div>
            <div className="admin-actions">
            {inventoryValue && onBack ? (
              <button type="button" className="admin-action-box" onClick={onBack}>
                Compras
              </button>
            ) : null}
            {inventoryValue ? (
            <div
              ref={filterRef}
              className={`admin-action-box filter-box${filterOpen ? ' expanded' : ''}${
                hasActiveFilters ? ' has-filters' : ''
              }`}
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
              {filterOpen ? (
                <div className="filter-tags-panel">
                  <p>Estado</p>
                  <div className="filter-tags">
                    {estados.map((estado) => (
                      <button
                        key={estado}
                        type="button"
                        className={`filter-tag${estadoClass(estado)}${
                          filterEstados.includes(estado) ? ' selected' : ''
                        }`}
                        onClick={() => toggleFilterEstado(estado)}
                      >
                        {estado}
                      </button>
                    ))}
                  </div>
                  <p>Marca</p>
                  <div className="filter-tags filter-tags-marcas">
                    {marcaFilterTags.map((marca) => (
                      <button
                        key={marca}
                        type="button"
                        className={`filter-tag${filterMarcas.includes(marca) ? ' selected' : ''}`}
                        onClick={() => toggleFilterMarca(marca)}
                      >
                        {marca}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
            ) : null}
            {!inventoryValue && onBack ? (
              <button type="button" className="admin-action-box" onClick={onBack}>
                {consumiblesMode ? 'Piezas' : 'Compras'}
              </button>
            ) : null}
            {!consumiblesMode && onOpenConsumibles ? (
              <button type="button" className="admin-action-box" onClick={onOpenConsumibles}>
                Consumibles
              </button>
            ) : null}
            {!inventoryValue ? (
            <div
              ref={filterRef}
              className={`admin-action-box filter-box${filterOpen ? ' expanded' : ''}${
                hasActiveFilters ? ' has-filters' : ''
              }`}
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
              {filterOpen ? (
                <div className="filter-tags-panel">
                  <p>Estado</p>
                  <div className="filter-tags">
                    {estados.map((estado) => (
                      <button
                        key={estado}
                        type="button"
                        className={`filter-tag${estadoClass(estado)}${
                          filterEstados.includes(estado) ? ' selected' : ''
                        }`}
                        onClick={() => toggleFilterEstado(estado)}
                      >
                        {estado}
                      </button>
                    ))}
                  </div>
                  <p>Marca</p>
                  <div className="filter-tags filter-tags-marcas">
                    {marcaFilterTags.map((marca) => (
                      <button
                        key={marca}
                        type="button"
                        className={`filter-tag${filterMarcas.includes(marca) ? ' selected' : ''}`}
                        onClick={() => toggleFilterMarca(marca)}
                      >
                        {marca}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
            ) : null}
            {canAddPiezas && (
                <button
                  type="button"
                  className={`admin-action-box${actionMode === 'add' ? ' active' : ''}`}
                  onClick={handleAddPiece}
                >
                  {actionMode === 'add' ? 'Confirmar' : labels.add}
                </button>
            )}
            {canRemovePiezas && (
                <button
                  type="button"
                  className={`admin-action-box${actionMode === 'remove' ? ' active' : ''}`}
                  onClick={handleRemoveClick}
                >
                  {actionMode === 'remove' && selectedRowId !== null ? 'Confirmar' : labels.remove}
                </button>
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
                    : labels.edit}
              </button>
            )}
            {hidePanel && !readOnly && (
              <button type="button" className="admin-action-box" onClick={handleSavePanel}>
                {saveLabel}
              </button>
            )}
            {onStockCatalogChange ? (
              <>
                <button
                  type="button"
                  className={`admin-action-box${stockCatalog === 'Piezas' ? ' active' : ''}`}
                  onClick={() => onStockCatalogChange('Piezas')}
                >
                  Piezas
                </button>
                <button
                  type="button"
                  className={`admin-action-box${stockCatalog === 'Consumibles' ? ' active' : ''}`}
                  onClick={() => onStockCatalogChange('Consumibles')}
                >
                  Consumibles
                </button>
              </>
            ) : null}
            </div>
          </div>
          <div className={`dashboard-body${panelMinimized || hidePanel ? ' panel-minimized' : ''}${inventoryValue ? ' show-valor' : ''}`}>
            <div className="dashboard-grid">
            <div className="dashboard-grid-scroll">
              <div className="dashboard-grid-header">
                {gridHeaders.map((label) => (
                  <div
                    key={label}
                    className={`dashboard-cell header${label === 'ID' ? ' number' : ''}${
                      label === 'Imagen' ? ' imagen-col' : ''
                    }`}
                  >
                    {label}
                  </div>
                ))}
              </div>
              {paginatedRows.map((row) => {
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
                    <div className="dashboard-cell">
                      {renderComponenteControl(
                        row.id,
                        getRowField(row, COMPONENTE_FIELD_INDEX),
                        isFieldEditable(row.id, 'componente')
                      )}
                    </div>
                    <div className="dashboard-cell">
                      {renderFabricanteControl(
                        row.id,
                        getRowField(row, FABRICANTE_FIELD_INDEX),
                        isFieldEditable(row.id, 'fabricante')
                      )}
                    </div>
                    {/* Columna Estado */}
                    <div className={`dashboard-cell estado-col${estadoClass(row.estado)}`}>
                      {isFieldEditable(row.id, 'estado') ? (
                        <select
                          value={estadoSelectValue(row.estado)}
                          onChange={(e) => updateRowEstado(row.id, e.target.value)}
                          onClick={(e) => e.stopPropagation()}
                          aria-label="Estado"
                        >
                          {estados.map((estado) => (
                            <option key={estado} value={estado}>
                              {estado}
                            </option>
                          ))}
                        </select>
                      ) : (
                        row.estado ?? ''
                      )}
                    </div>
                    {!consumiblesMode && (
                      <>
                    <div className="dashboard-cell">
                      {isFieldEditable(row.id, 'horas') ? (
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
                        {isFieldEditable(row.id, 'responsable') ? (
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
                      </>
                    )}
                    {consumiblesMode && inventoryValue ? (
                      <div className="dashboard-cell">
                        {renderCostoControl(
                          row.id,
                          getRowField(row, COSTO_FIELD_INDEX),
                          isCostoEditable(row.id)
                        )}
                      </div>
                    ) : null}
                    <div className={`dashboard-cell stock-col${getStockAlertClass(row)}`}>
                      {renderStockControl(
                        row.id,
                        getRowField(row, STOCK_FIELD_INDEX),
                        isStockEditable(row.id)
                      )}
                    </div>
                    <div className="dashboard-cell">
                      {consumiblesMode && inventoryValue ? (
                        renderFechaCaducidad(
                          row.id,
                          getRowField(row, FECHA_CADUCIDAD_FIELD_INDEX),
                          isFechaCaducidadEditable(row.id)
                        )
                      ) : isFieldEditable(row.id, 'np') ? (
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
                      {isFieldEditable(row.id, 'ns') ? (
                        <input
                          type="text"
                          value={getRowField(row, NS_FIELD_INDEX)}
                          onChange={(e) => updateRowField(row.id, NS_FIELD_INDEX, e.target.value)}
                          onClick={(e) => e.stopPropagation()}
                          aria-label={consumiblesMode ? 'Serie' : 'N/S'}
                        />
                      ) : (
                        getRowField(row, NS_FIELD_INDEX)
                      )}
                    </div>
                    <div className="dashboard-cell imagen-col">
                      {isFieldEditable(row.id, 'imagen') ? (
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
            <aside
              className={`dashboard-panel${panelMinimized ? ' minimized' : ''}`}
              style={
                panelMinimized
                  ? undefined
                  : { width: panelWidth, flex: `0 0 ${panelWidth}px`, maxWidth: panelWidth }
              }
            >
            {!panelMinimized ? (
              <div
                className="dashboard-panel-resizer"
                onMouseDown={handlePanelResizeStart}
                role="separator"
                aria-orientation="vertical"
                aria-label="Redimensionar panel de edición"
                title="Arrastra para expandir o reducir"
              />
            ) : null}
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
                aria-label={panelMinimized ? 'Expandir panel de edición' : 'Contraer panel de edición'}
                title={panelMinimized ? 'Expandir panel' : 'Contraer panel'}
              >
                {panelMinimized ? '»' : '«'}
              </button>
            </div>
            {!panelMinimized && (
              selectedRow ? (
              <>
                <h2 className="dashboard-panel-title">Pieza {selectedRow.id}</h2>
                <div className="dashboard-panel-fields">
                  <div className="dashboard-panel-item">
                    <span>Componente</span>
                    {isFieldEditable(selectedRow.id, 'componente') ? (
                      renderComponenteControl(
                        selectedRow.id,
                        getRowField(selectedRow, COMPONENTE_FIELD_INDEX),
                        true
                      )
                    ) : (
                      <strong>{getRowField(selectedRow, COMPONENTE_FIELD_INDEX) || '—'}</strong>
                    )}
                  </div>
                  <div className="dashboard-panel-item">
                    <span>Fabricante</span>
                    {isFieldEditable(selectedRow.id, 'fabricante') ? (
                      renderFabricanteControl(
                        selectedRow.id,
                        getRowField(selectedRow, FABRICANTE_FIELD_INDEX),
                        true
                      )
                    ) : (
                      <strong>{getRowField(selectedRow, FABRICANTE_FIELD_INDEX) || '—'}</strong>
                    )}
                  </div>
                  <div className="dashboard-panel-item">
                    <span>Estado</span>
                    <strong className={`dashboard-panel-estado${estadoClass(selectedRow.estado)}`}>
                      {selectedRow.estado || '—'}
                    </strong>
                  </div>
                  <div className="dashboard-panel-item">
                    <span>Tiempo acumulado</span>
                    {isFieldEditable(selectedRow.id, 'horas') ? (
                      <input
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        value={getRowField(selectedRow, HORAS_FIELD_INDEX)}
                        onChange={(e) => setHorasValue(selectedRow.id, e.target.value)}
                        aria-label="Tiempo acumulado"
                      />
                    ) : (
                      <strong>{getRowField(selectedRow, HORAS_FIELD_INDEX) || '—'}</strong>
                    )}
                  </div>
                  <div className="dashboard-panel-item">
                    <span>Límite aprobado</span>
                    {isFieldEditable(selectedRow.id, 'limiteEstablecido') ? (
                      <input
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        value={getRowField(selectedRow, LIMITE_ESTABLECIDO_FIELD_INDEX)}
                        onChange={(e) => setLimiteEstablecidoValue(selectedRow.id, e.target.value)}
                        aria-label="Límite aprobado"
                      />
                    ) : (
                      <strong>{getRowField(selectedRow, LIMITE_ESTABLECIDO_FIELD_INDEX) || '—'}</strong>
                    )}
                  </div>
                  <div className="dashboard-panel-item">
                    <span>Responsable</span>
                    {isFieldEditable(selectedRow.id, 'responsable') ? (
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
                      isStockEditable(selectedRow.id)
                    )}
                  </div>
                  <div className="dashboard-panel-item">
                    <span>Fecha de caducidad</span>
                    {isFieldEditable(selectedRow.id, 'fechaCaducidad') ? (
                      renderFechaCaducidad(
                        selectedRow.id,
                        getRowField(selectedRow, FECHA_CADUCIDAD_FIELD_INDEX),
                        true
                      )
                    ) : (
                      <strong>{getRowField(selectedRow, FECHA_CADUCIDAD_FIELD_INDEX) || '—'}</strong>
                    )}
                  </div>
                  <div className="dashboard-panel-item dashboard-panel-item-readonly">
                    <span>Vida remanente</span>
                    <strong>{formatVidaRemanente(selectedRow)}</strong>
                  </div>
                  <div className="dashboard-panel-item">
                    <span>Min stock</span>
                    {renderMinStockControl(
                      selectedRow.id,
                      selectedRow.minStock,
                      canManageRows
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
                  <div className="dashboard-panel-item dashboard-panel-box">
                    <span>Inspecciones</span>
                    <strong>{countInspecciones(selectedRow)}</strong>
                    <em className="dashboard-panel-box-hint">
                      {countInspecciones(selectedRow) === 1
                        ? 'registro en antecedentes'
                        : 'registros en antecedentes'}
                    </em>
                  </div>
                  <div className="dashboard-panel-item dashboard-panel-box">
                    <span>Aeronave instalada</span>
                    {canEdit && !readOnly && !editCostoOnly ? (
                      <select
                        value={selectedRow.aeronaveInstalada ?? ''}
                        onChange={(e) =>
                          updateRowAeronave(selectedRow.id, e.target.value)
                        }
                        aria-label="Aeronave instalada por matrícula"
                      >
                        <option value="">Seleccionar matrícula</option>
                        {aeronavesOptions.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <strong>{selectedRow.aeronaveInstalada || '—'}</strong>
                    )}
                    {aeronavesOptions.length === 0 ? (
                      <em className="dashboard-panel-box-hint">
                        Registra aeronaves en el módulo Aeronaves
                      </em>
                    ) : null}
                  </div>
                </div>
                <div className="dashboard-panel-description">
                  <span>Descripción</span>
                  {restrictedEdit ? (
                    <p>{selectedRow.descripcion || '—'}</p>
                  ) : (
                    <textarea
                      value={selectedRow.descripcion ?? ''}
                      onChange={(e) => updateRowDescripcion(selectedRow.id, e.target.value)}
                      placeholder="Escribe una descripción de la pieza"
                      rows={4}
                      aria-label="Descripción de la pieza"
                    />
                  )}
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
                      {canUseAntecedentes && (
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
                                  Fabricante
                                  <b>{displayValue(reporte.fabricante)}</b>
                                </span>
                                <span>
                                  Estado
                                  <b className={estadoClass(reporte.estado).trim()}>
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
                                <span>
                                  Fecha de caducidad
                                  <b>{displayValue(reporte.fechaCaducidad)}</b>
                                </span>
                                <span>
                                  Limite Establecido
                                  <b>{displayValue(reporte.limiteEstablecido)}</b>
                                </span>
                                <span>
                                  Vida remanente
                                  <b>
                                    {displayValue(
                                      reporte.vidaRemanente ||
                                        computeVidaRemanente(reporte.limiteEstablecido, reporte.horas)
                                    )}
                                  </b>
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
                  {isFieldEditable(selectedRow.id, 'imagen') ? (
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
                  ) : (
                    <div className="dashboard-panel-image-box">
                      {isImageData(getRowField(selectedRow, IMAGE_FIELD_INDEX)) ? (
                        <img
                          src={getRowField(selectedRow, IMAGE_FIELD_INDEX)}
                          alt={`Pieza ${selectedRow.id}`}
                        />
                      ) : (
                        '—'
                      )}
                    </div>
                  )}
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
