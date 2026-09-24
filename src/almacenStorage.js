export const PIEZAS_STORAGE_KEY = 'almacen2-piezas'
export const COMPRAS_STORAGE_KEY = 'almacen2-compras'
export const PEDIR_STORAGE_KEY = 'almacen2-ordenes-pedir'
export const EMS_STORAGE_KEY = 'almacen2-ems-v2'

export const emsOrdenKey = (emsId) => `ems-${Number(emsId)}`

export const piezaOrdenKey = (piezaId) => `pieza-${Number(piezaId)}`

export const samePiezaOrden = (compra, piezaId) => {
  const id = Number(piezaId)
  if (!Number.isFinite(id)) return false
  if (Number(compra?.piezaId) === id) return true
  return String(compra?.ordenKey ?? '') === piezaOrdenKey(id)
}
