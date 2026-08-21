const STORAGE_KEY = 'almacen2-responsables'

export const DEFAULT_RESPONSABLES = [
  'Juan Pérez',
  'María López',
  'Carlos Ramírez',
  'Ana Torres',
]

export const loadResponsables = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_RESPONSABLES))
      return DEFAULT_RESPONSABLES
    }
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_RESPONSABLES
    const names = parsed.map((name) => String(name ?? '').trim()).filter(Boolean).slice(0, 4)
    while (names.length < 4) names.push(DEFAULT_RESPONSABLES[names.length])
    return names
  } catch {
    return DEFAULT_RESPONSABLES
  }
}

export const RESPONSABLES = loadResponsables()

export const responsableOptions = (current) => {
  const value = String(current ?? '').trim()
  if (value && !RESPONSABLES.includes(value)) return [value, ...RESPONSABLES]
  return RESPONSABLES
}
