export const PIEZAS_STORAGE_KEY = 'almacen2-piezas'
export const COMPRAS_STORAGE_KEY = 'almacen2-compras'
export const PEDIR_STORAGE_KEY = 'almacen2-ordenes-pedir'

export const piezaOrdenKey = (piezaId) => `pieza-${Number(piezaId)}`

export const samePiezaOrden = (compra, piezaId) => {
  const id = Number(piezaId)
  if (!Number.isFinite(id)) return false
  if (Number(compra?.piezaId) === id) return true
  return String(compra?.ordenKey ?? '') === piezaOrdenKey(id)
}
