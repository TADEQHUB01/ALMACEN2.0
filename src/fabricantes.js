const STORAGE_KEY = 'almacen2-fabricantes'

export const DEFAULT_FABRICANTES = [
  'Aero Instruments',
  'Aerolite',
  'AeroShell (Shell)',
  'Air Ambulance Technology',
  'Air Comm Corporation',
  'Alpha Helmets',
  'Amerex',
  'Amfuel',
  'Apical Industries',
  'Artex',
  'ASU (Aviation Specialties Unlimited)',
  'BendixKing',
  'Blue Sky Network',
  'Bose',
  'Brackett Aircraft',
  'Breeze-Eastern',
  "Bruce's Custom Covers",
  'Chadwick-Helmuth',
  'Cobham',
  'Collins Aerospace (Rosemount / Goodrich)',
  'Concorde Battery',
  'Dart Aerospace',
  'David Clark',
  'Donaldson Aerospace',
  'Dynamic Solutions Systems (MicroVib)',
  'Elbit Systems',
  'ExxonMobil (Mobil)',
  'Garmin',
  'Genesys Aerosystems',
  'Gentex',
  'H3R Aviation',
  'Helitowcart',
  'Honeywell',
  'Kannad Aviation (Orolia)',
  'Kennon Products',
  'L3Harris',
  'Leonardo (AgustaWestland)',
  'Lightspeed Aviation',
  'Lisi Aerospace',
  'Magellan Aerospace',
  'Magnaghi Aeronautica',
  'MarathonNorco',
  'Moog',
  'MSA Gallet',
  'Oakley Standard Issue',
  'Onboard Systems',
  'Pall Corporation',
  'Parker Aerospace',
  'Phillips 66',
  'Pratt & Whitney Canada',
  'Randolph Engineering',
  'Robertson Fuel Systems',
  'Safran (Turbomeca)',
  'Saft',
  'Skurka Aerospace',
  'Spectrolab',
  'Spidertracks',
  'SPS Technologies',
  'Thales',
  'Trakka Systems',
  'Wexco',
  'Whelen Aerospace Technologies (WAT)',
  'Woodward',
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

const mergeFabricantes = (extras) => {
  const names = [...DEFAULT_FABRICANTES]
  extras.forEach((name) => {
    if (!names.includes(name)) names.push(name)
  })
  return sortNames(names)
}

let FABRICANTES = mergeFabricantes(loadExtras())

export const getFabricantes = () => FABRICANTES

export const addFabricante = (name) => {
  const value = String(name ?? '').trim()
  if (!value) return FABRICANTES
  if (FABRICANTES.includes(value)) return FABRICANTES

  const extras = [...loadExtras(), value]
  localStorage.setItem(STORAGE_KEY, JSON.stringify(extras))
  FABRICANTES = mergeFabricantes(extras)
  return FABRICANTES
}

export const fabricanteOptions = (current) => {
  const value = String(current ?? '').trim()
  const list = getFabricantes()
  if (value && !list.includes(value)) return [value, ...list]
  return list
}
