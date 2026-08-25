const STORAGE_KEY = 'almacen2-nombres-consumibles'

const CATEGORIA_ORDER = [
  'Fluidos Hidraulicos',
  'Quimicos selladores',
  'Consumibles del Motor',
  'Ferretería Aeronáutica',
  'Consumibles de Rampa, Hangar y Seguridad',
]

export const DefaultConsumibles = [
  // — Fluidos Hidraulicos
  { nombre: `Aceite de Turbina`, categoria: `Fluidos Hidraulicos` },
  { nombre: `Grasa Lubricante`, categoria: `Fluidos Hidraulicos` },
  { nombre: `Grasa Lubricante`, categoria: `Fluidos Hidraulicos` },

  // — Quimicos selladores
  { nombre: `Sellador de polisulfuro`, categoria: `Quimicos selladores` },

  // — Consumibles del Motor
  { nombre: `Igniter plugs`, categoria: `Consumibles del Motor` },

  // — Ferretería Aeronáutica
  { nombre: `cotter pins`, categoria: `Ferretería Aeronáutica` },
  { nombre: `(Safety wire / Lockwire de acero inoxidable`, categoria: `Ferretería Aeronáutica` },
  { nombre: `Helicoils`, categoria: `Ferretería Aeronáutica` },

  // — Consumibles de Rampa, Hangar y Seguridad
  { nombre: `Tapones auditivos`, categoria: `Consumibles de Rampa, Hangar y Seguridad` },
  { nombre: `Guantes de Nitrilo`, categoria: `Consumibles de Rampa, Hangar y Seguridad` },
  { nombre: `Cascos de vuelo`, categoria: `Consumibles de Rampa, Hangar y Seguridad` },
]

const categoriaRank = (categoria) => {
  const index = CATEGORIA_ORDER.indexOf(categoria)
  return index === -1 ? CATEGORIA_ORDER.length : index
}

const sortEntries = (entries) =>
  [...entries].sort((a, b) => {
    const byCategoria = categoriaRank(a.categoria) - categoriaRank(b.categoria)
    if (byCategoria !== 0) return byCategoria
    return a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' })
  })

const normalizeEntry = (entry) => {
  if (typeof entry === 'string') {
    const nombre = entry.trim()
    return nombre ? { nombre, categoria: '' } : null
  }
  const nombre = String(entry?.nombre ?? '').trim()
  if (!nombre) return null
  return { nombre, categoria: String(entry?.categoria ?? '').trim() }
}

const entryKey = ({ nombre, categoria }) => `${nombre}\0${categoria}`

const loadExtras = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.map((name) => String(name ?? '').trim()).filter(Boolean)
  } catch {
    return []
  }
}

const mergeConsumibles = (extras) => {
  const byKey = new Map()
  DefaultConsumibles.forEach((entry) => {
    const normalized = normalizeEntry(entry)
    if (normalized && !byKey.has(entryKey(normalized))) {
      byKey.set(entryKey(normalized), normalized)
    }
  })
  extras.forEach((name) => {
    const normalized = { nombre: name, categoria: '' }
    if (!byKey.has(entryKey(normalized))) {
      byKey.set(entryKey(normalized), normalized)
    }
  })
  return sortEntries([...byKey.values()])
}

let CONSUMIBLES = mergeConsumibles(loadExtras())

export const getNombresConsumibles = () => CONSUMIBLES

export const addNombreConsumible = (name) => {
  const value = String(name ?? '').trim()
  if (!value) return CONSUMIBLES
  if (CONSUMIBLES.some((item) => item.nombre === value)) return CONSUMIBLES

  const extras = [...loadExtras(), value]
  localStorage.setItem(STORAGE_KEY, JSON.stringify(extras))
  CONSUMIBLES = mergeConsumibles(extras)
  return CONSUMIBLES
}

export const formatConsumibleOptionLabel = ({ nombre, comentario }) =>
  comentario ? `${nombre} — ${comentario}` : nombre

export const consumibleOptions = (current) => {
  const value = String(current ?? '').trim()
  const list = getNombresConsumibles()
  const entries = list.map(({ nombre, categoria }) => ({
    value: nombre,
    nombre,
    comentario: categoria,
  }))
  if (value && !entries.some((item) => item.value === value)) {
    return [{ value, nombre: value, comentario: '' }, ...entries]
  }
  return entries
}

export const consumibleOptionGroups = (current) => {
  const value = String(current ?? '').trim()
  let list = getNombresConsumibles()

  if (value && !list.some((item) => item.nombre === value)) {
    list = [{ nombre: value, categoria: '' }, ...list]
  }

  const grouped = new Map()
  for (const { nombre, categoria } of list) {
    const label = categoria || 'Sin categoría'
    if (!grouped.has(label)) grouped.set(label, [])
    grouped.get(label).push({ value: nombre, nombre, comentario: categoria })
  }

  const ordered = []
  const seen = new Set()

  for (const categoria of CATEGORIA_ORDER) {
    if (!grouped.has(categoria)) continue
    ordered.push({ categoria, items: grouped.get(categoria) })
    seen.add(categoria)
  }

  for (const [categoria, items] of grouped) {
    if (seen.has(categoria)) continue
    ordered.push({ categoria, items })
  }

  return ordered
}
