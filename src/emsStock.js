import {
  COMPRAS_STORAGE_KEY,
  EMS_STORAGE_KEY,
  emsOrdenKey,
} from './almacenStorage.js'
import { DefaultEMS } from './nombresEMS.js'

const emsMarca = (row) => {
  const saved = String(row?.marca ?? '').trim()
  if (saved) return saved
  if (row?.tipo === 'material') return 'N/A'
  const nombre = String(row?.nombre ?? '').trim()
  const presentacion = String(row?.presentacion ?? '').trim()
  const match =
    DefaultEMS.find((item) => item.nombre === nombre && item.presentacion === presentacion) ||
    DefaultEMS.find((item) => item.nombre === nombre)
  return String(match?.marca ?? '').trim() || 'N/A'
}

const COMPRAS_FIELD_COUNT = 9
const COMPRAS_COMPONENTE_INDEX = 0
const COMPRAS_MARCA_INDEX = 1
const COMPRAS_PZ_INDEX = 3

export const parseQty = (value) => {
  const parsed = Number.parseInt(String(value ?? '').trim(), 10)
  return Number.isFinite(parsed) ? Math.max(0, parsed) : 0
}

export const isEmsLow = (row) => {
  const minStock = parseQty(row?.minStock)
  if (minStock <= 0) return false
  return parseQty(row?.stock) <= minStock
}

export const emsFaltante = (row) => {
  if (!isEmsLow(row)) return 0
  return Math.max(parseQty(row.minStock) - parseQty(row.stock), 1)
}

export const loadEmsRows = () => {
  try {
    const raw = localStorage.getItem(EMS_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
  } catch {
    return []
  }
}

export const emsToOrden = (row) => {
  const stock = parseQty(row.stock)
  const minStock = parseQty(row.minStock)
  const bajo = isEmsLow(row)
  return {
    id: emsOrdenKey(row.id),
    emsId: Number(row.id),
    area: 'EMS',
    origen: 'ems',
    componente: [row.nombre, row.presentacion].filter(Boolean).join(' · '),
    fabricante: emsMarca(row),
    np: row.empaque || '',
    stock,
    minStock,
    aPedir: emsFaltante(row),
    bajo,
    estado: row.estado || '',
    descripcion: row.categoria || '',
  }
}

export const loadEmsOrdenes = () =>
  loadEmsRows()
    .filter((row) => String(row.nombre ?? '').trim())
    .map(emsToOrden)

const padCompraFields = (fields = []) =>
  Array.from({ length: COMPRAS_FIELD_COUNT }, (_, index) => fields[index] ?? '')

const loadCompras = () => {
  try {
    const raw = localStorage.getItem(COMPRAS_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.map((row) => ({ ...row, fields: padCompraFields(row.fields) })) : []
  } catch {
    return []
  }
}

export const syncEmsFaltantesToCompras = () => {
  const toBuy = loadEmsOrdenes().filter((row) => row.bajo && row.aPedir > 0)
  const compras = loadCompras()
  const pendingLike = (estado) => estado === 'pendeinte' || estado === 'urgente'
  let nextId = compras.reduce((max, row) => Math.max(max, Number(row.id) || 0), 0)
  const stampIso = new Date().toISOString()

  toBuy.forEach((orden) => {
    const estado = 'urgente'
    const ordenKey = emsOrdenKey(orden.emsId)
    const fields = padCompraFields()
    fields[COMPRAS_COMPONENTE_INDEX] = orden.componente
    fields[COMPRAS_MARCA_INDEX] = orden.fabricante
    fields[COMPRAS_PZ_INDEX] = String(orden.aPedir)

    const existing = compras.find((row) => String(row.ordenKey ?? '') === ordenKey && pendingLike(row.estado))
    if (existing) {
      existing.estado = estado
      existing.urgenteDesde = existing.urgenteDesde || stampIso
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
      piezaId: null,
      ordenKey,
      origen: 'ems',
      estado,
      urgenteDesde: stampIso,
      descripcion: `Falta EMS · ${orden.descripcion || ''}`.trim(),
      reportes: [],
      fields,
    })
  })

  localStorage.setItem(COMPRAS_STORAGE_KEY, JSON.stringify(compras))
  window.dispatchEvent(new Event('almacen2-compras-updated'))
  return toBuy.length
}
