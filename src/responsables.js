import { getSystemUserFullNames } from './users/index.js'

const STORAGE_KEY = 'almacen2-responsables'

export const DEFAULT_RESPONSABLES = getSystemUserFullNames()

const sortNames = (names) =>
  [...names].sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }))

const loadStored = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return [...DEFAULT_RESPONSABLES]
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return [...DEFAULT_RESPONSABLES]
    const names = parsed.map((name) => String(name ?? '').trim()).filter(Boolean)
    return names.length > 0 ? sortNames(names) : [...DEFAULT_RESPONSABLES]
  } catch {
    return [...DEFAULT_RESPONSABLES]
  }
}

let RESPONSABLES = loadStored()

const persist = (names) => {
  const next = sortNames(names)
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  RESPONSABLES = next
  window.dispatchEvent(new Event('almacen2-empleados-updated'))
  return next
}

export const getResponsables = () => RESPONSABLES

export const addResponsable = (name) => {
  const value = String(name ?? '').trim()
  if (!value) return RESPONSABLES
  if (RESPONSABLES.includes(value)) return RESPONSABLES
  return persist([...RESPONSABLES, value])
}

export const removeResponsable = (name) => {
  const value = String(name ?? '').trim()
  if (!value) return RESPONSABLES
  const next = RESPONSABLES.filter((item) => item !== value)
  if (next.length === 0) return persist([...DEFAULT_RESPONSABLES])
  return persist(next)
}

export const updateResponsableName = (oldName, newName) => {
  const from = String(oldName ?? '').trim()
  const to = String(newName ?? '').trim()
  if (!from || !to || from === to) return RESPONSABLES
  if (!RESPONSABLES.includes(from)) return RESPONSABLES
  const next = RESPONSABLES.map((item) => (item === from ? to : item))
  return persist(next)
}

export const responsableOptions = (current) => {
  const value = String(current ?? '').trim()
  const list = getResponsables()
  if (value && !list.includes(value)) return [value, ...list]
  return list
}
