import { parse, isValid } from 'date-fns'
import { fetchComponentes } from './componentesApi.js'
import { fetchEntradas, saveEntradas } from './entradasApi.js'
import { samePiezaOrden } from './almacenStorage.js'
import { ensureInternetDate, stampMexico } from './internetTime.js'

const COMPRA_COMPONENTE_INDEX = 0
const COMPRA_MARCA_INDEX = 1
const COMPRA_FECHA_ARRIBO_INDEX = 8
const PIEZA_COMPONENTE_INDEX = 1
const PIEZA_FABRICANTE_INDEX = 8
const PIEZA_NS_INDEX = 4
const PIEZA_RESPONSABLE_INDEX = 6
const PIEZA_NP_INDEX = 7

const getCompraField = (compra, index) => compra?.fields?.[index] ?? ''

const getPiezaField = (pieza, index) => pieza?.fields?.[index] ?? ''

const findPiezaIdForCompra = (piezas, compra) => {
  const linked = piezas.find((row) => samePiezaOrden(compra, row.id))
  if (linked) return Number(linked.id)

  const componente = String(getCompraField(compra, COMPRA_COMPONENTE_INDEX))
    .trim()
    .toLowerCase()
  const marca = String(getCompraField(compra, COMPRA_MARCA_INDEX)).trim().toLowerCase()
  if (!componente) return null

  const match = piezas.find((row) => {
    const name = String(getPiezaField(row, PIEZA_COMPONENTE_INDEX)).trim().toLowerCase()
    const brand = String(getPiezaField(row, PIEZA_FABRICANTE_INDEX)).trim().toLowerCase()
    if (name !== componente) return false
    return !marca || brand === marca
  })
  return match ? Number(match.id) : null
}

const stampFromArribo = (value) => {
  const trimmed = String(value ?? '').trim()
  if (!trimmed) return null
  const parsed = parse(trimmed, 'dd/MM/yy', new Date())
  if (!isValid(parsed)) return null
  return stampMexico(parsed)
}

export async function registerIngresoFromCompra(compra) {
  const componente = String(getCompraField(compra, COMPRA_COMPONENTE_INDEX)).trim()
  if (!componente || compra?.estado !== 'comprado') return false

  let piezas = []
  try {
    const data = await fetchComponentes()
    piezas = Array.isArray(data) ? data : []
  } catch {
    return false
  }

  const piezaId = findPiezaIdForCompra(piezas, compra)
  if (piezaId == null) return false

  let entradas = []
  try {
    const data = await fetchEntradas()
    entradas = Array.isArray(data) ? data : []
  } catch {
    return false
  }

  const pieza = piezas.find((row) => Number(row.id) === piezaId) ?? null
  const arriboStamp = stampFromArribo(getCompraField(compra, COMPRA_FECHA_ARRIBO_INDEX))
  const now = (await ensureInternetDate()) || new Date()
  const { hora, fecha } = arriboStamp || stampMexico(now)
  const nextId = entradas.reduce((max, row) => Math.max(max, Number(row.id) || 0), 0) + 1

  const newRow = {
    id: nextId,
    piezaId,
    descripcion: `Compra ${compra.id} · Comprada`,
    fields: [
      componente,
      getPiezaField(pieza, PIEZA_RESPONSABLE_INDEX),
      getPiezaField(pieza, PIEZA_NP_INDEX),
      getPiezaField(pieza, PIEZA_NS_INDEX),
    ],
    horaIngreso: hora,
    fechaIngreso: fecha,
    horaSalida: '',
    fechaSalida: '',
    horaRegreso: '',
    fechaRegreso: '',
  }

  await saveEntradas([...entradas, newRow])
  return true
}
