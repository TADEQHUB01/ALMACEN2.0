const STORAGE_KEY = 'almacen2-nombres-componentes'

export const DEFAULT_COMPONENTES = [
  'Aceites de turbina y lubricantes',
  'Amarres de palas (Blade Tie-downs)',
  'Baterías principales',
  'Cajas de transmisión (Principal y de cola)',
  'Cascos de vuelo',
  'Configuración Interior Médico (HEMS)',
  'Corta cables (Wire Strike Protection System - WSPS)',
  'Cubiertas protectoras (Covers)',
  'Estructura y Fuselaje',
  'Extintores de cabina',
  'Faro de búsqueda (Searchlight)',
  'Filtros de barrera de entrada de aire (IBF)',
  'Flotadores de emergencia (Pop-out floats)',
  'Gafas de Visión Nocturna (NVG)',
  'Gafas de vuelo',
  'Ganchos de carga (Cargo hook)',
  'Grúa de rescate (Rescue hoist)',
  'Intercomunicadores y Diademas (Headsets)',
  'Limpiaparabrisas (Windshield Wipers)',
  'Luces de navegación y anticolisión',
  'Motor de arranque (Starter-Generator)',
  'Motores (Turboeje)',
  'Palas del rotor (Principal y de cola)',
  'Radar Meteorológico',
  'Ruedas para manejo en tierra (Ground handling wheels)',
  'Servo-actuadores hidráulicos',
  'Sistema de aire acondicionado',
  'Sistema de análisis de vibración (Rotor Track & Balance)',
  'Sistema de seguimiento satelital (Tracker)',
  'Sistemas de Aviónica (Glass Cockpit)',
  'Sistemas de comunicación por radio (VHF/UHF)',
  'Tanques de combustible resistentes a impactos',
  'Tornillos y pernos aeronáuticos',
  'Transmisor Localizador de Emergencia (ELT)',
  'Tren de aterrizaje',
  'Tubo Pitot',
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

export const componenteOptions = (current) => {
  const value = String(current ?? '').trim()
  const list = getNombresComponentes()
  if (value && !list.includes(value)) return [value, ...list]
  return list
}
