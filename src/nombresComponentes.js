const STORAGE_KEY = 'almacen2-nombres-componentes'

export const DEFAULT_COMPONENTES = [
  `Aire Acondicionado`,
  `Boster de Combustible`,
  'pantallas de vuelo EFIS',
  `Computadora FMS' (CPT)`,
  `Sistema HTAWS`,
  `Sistema TCAS`,
  `Sistema EGPWS`,
  `Sistema ILS`,
  `Sistema LORAN`,
  `Sistema VOR`,
  `Sistema ILS`,
  `Sistema LORAN`,
  `Sistema VOR`,
  `Sistema ILS`,
  `Sistema LORAN`,
  `Tubo Pitot`,
  `Transmisor Localizador de Emergencia`,
  `Palas Main Rotor`,
  `Palas Tail Rotor`,
  `Palas Auxiliar Rotor`,
  `Puertos Estaticos`,
  `plato oscilante`,
  `Palas Rotor de Guadaña`,
  `Palas Rotor de Guadaña`,
  `Motor Principal`,
  `Motor Secundario`,
  `Motor Auxiliar`,
  `Motor de Guadaña`,
  `Motor de Guadaña`,
  `Anti collision Lights`,
  `Flotador de Emergencia `,
  `Faro de Busqueda`,
  `Luces de posicion`,
  `Luces de Taxi`,
]

const sortNames = (names) =>
  [...names].sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }))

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

const mergeNombres = (extras) => {
  const names = [...DEFAULT_COMPONENTES]
  extras.forEach((name) => {
    if (!names.includes(name)) names.push(name)
  })
  return sortNames(names)
}

let COMPONENTES = mergeNombres(loadExtras())

export const getNombresComponentes = () => COMPONENTES

export const addNombreComponente = (name) => {
  const value = String(name ?? '').trim()
  if (!value) return COMPONENTES
  if (COMPONENTES.includes(value)) return COMPONENTES

  const extras = [...loadExtras(), value]
  localStorage.setItem(STORAGE_KEY, JSON.stringify(extras))
  COMPONENTES = mergeNombres(extras)
  return COMPONENTES
}

const splitComponenteNombre = (fullName) => {
  const value = String(fullName ?? '').trim()
  const match = value.match(/^(.+?)\s*\(([^)]+)\)\s*$/)
  if (match) {
    return { value, nombre: match[1].trim(), comentario: match[2].trim() }
  }
  return { value, nombre: value, comentario: '' }
}

export const formatComponenteOptionLabel = ({ nombre, comentario }) =>
  comentario ? `${nombre} — ${comentario}` : nombre

export const componenteOptions = (current) => {
  const value = String(current ?? '').trim()
  const list = getNombresComponentes()
  const names = value && !list.includes(value) ? [value, ...list] : list
  return names.map(splitComponenteNombre)
}
