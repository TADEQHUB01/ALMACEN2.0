const AERONAVES_STORAGE_KEY = 'almacen2-aeronaves'

const normalizeComponentes = (componentes) => {
  if (!Array.isArray(componentes) || componentes.length === 0) {
    return [{ id: 1, componente: '', np: '', ns: '', horas: '' }]
  }
  return componentes.map((row, index) => ({
    id: row.id ?? index + 1,
    componente: row.componente ?? '',
    np: row.np ?? '',
    ns: row.ns ?? '',
    horas: row.horas ?? '',
  }))
}

const normalizeEntry = (entry, fallbackId) => ({
  id: entry?.id ?? fallbackId,
  aeronave: entry?.aeronave ?? {},
  componentes: normalizeComponentes(entry?.componentes),
})

const migrateCatalog = (parsed) => {
  if (Array.isArray(parsed?.aeronaves)) {
    const aeronaves = parsed.aeronaves.map((entry, index) => normalizeEntry(entry, index + 1))
    const activeId = parsed.activeId ?? aeronaves[0]?.id ?? 1
    return { aeronaves, activeId }
  }

  if (parsed?.aeronave) {
    return {
      aeronaves: [normalizeEntry({ id: 1, aeronave: parsed.aeronave, componentes: parsed.componentes }, 1)],
      activeId: 1,
    }
  }

  return { aeronaves: [], activeId: 1 }
}

export const loadAeronavesCatalog = () => {
  try {
    const raw = localStorage.getItem(AERONAVES_STORAGE_KEY)
    if (!raw) return { aeronaves: [], activeId: 1 }
    return migrateCatalog(JSON.parse(raw))
  } catch {
    return { aeronaves: [], activeId: 1 }
  }
}

export const saveAeronavesCatalog = (catalog) => {
  localStorage.setItem(AERONAVES_STORAGE_KEY, JSON.stringify(catalog))
}

export const loadAeronavesOptions = () => {
  const { aeronaves } = loadAeronavesCatalog()
  const seen = new Set()

  return aeronaves
    .map((entry) => {
      const matricula = String(entry.aeronave?.matricula ?? '').trim()
      if (!matricula || seen.has(matricula)) return null
      seen.add(matricula)
      return { value: matricula, label: matricula }
    })
    .filter(Boolean)
}

export const getActiveAeronaveEntry = (catalog, emptyAeronave) => {
  const active =
    catalog.aeronaves.find((entry) => entry.id === catalog.activeId) ?? catalog.aeronaves[0]

  if (!active) {
    return {
      catalog,
      aeronave: { ...emptyAeronave },
      componentes: normalizeComponentes([]),
      activeId: catalog.activeId || 1,
    }
  }

  return {
    catalog,
    aeronave: { ...emptyAeronave, ...active.aeronave },
    componentes: normalizeComponentes(active.componentes),
    activeId: active.id,
  }
}

export const upsertActiveAeronave = (catalog, activeId, aeronave, componentes, emptyAeronave) => {
  const matricula = String(aeronave.matricula ?? '').trim()
  const entry = {
    id: activeId,
    aeronave: { ...emptyAeronave, ...aeronave },
    componentes: normalizeComponentes(componentes),
  }

  if (!matricula) {
    return catalog
  }

  const byMatricula = catalog.aeronaves.findIndex(
    (item) => String(item.aeronave?.matricula ?? '').trim() === matricula
  )

  if (byMatricula !== -1) {
    const existingId = catalog.aeronaves[byMatricula].id
    entry.id = existingId
    return {
      aeronaves: catalog.aeronaves.map((item) => (item.id === existingId ? entry : item)),
      activeId: existingId,
    }
  }

  const index = catalog.aeronaves.findIndex((item) => item.id === activeId)
  const aeronaves =
    index === -1
      ? [...catalog.aeronaves, entry]
      : catalog.aeronaves.map((item) => (item.id === activeId ? entry : item))

  return { aeronaves, activeId: entry.id }
}

export const createNextAeronaveId = (aeronaves) =>
  aeronaves.reduce((max, entry) => Math.max(max, entry.id), 0) + 1

const PIEZAS_STORAGE_KEY = 'almacen2-piezas'
const HORAS_FIELD_INDEX = 0
const COMPONENTE_FIELD_INDEX = 1
const NS_FIELD_INDEX = 4
const NP_FIELD_INDEX = 7

export const getComponentesInstaladosPorMatricula = (matricula) => {
  const value = String(matricula ?? '').trim()
  if (!value) return []

  try {
    const raw = localStorage.getItem(PIEZAS_STORAGE_KEY)
    if (!raw) return []

    const rows = JSON.parse(raw)
    if (!Array.isArray(rows)) return []

    return rows
      .filter((row) => String(row.aeronaveInstalada ?? '').trim() === value)
      .map((row) => ({
        piezaId: row.id,
        componente: String(row.fields?.[COMPONENTE_FIELD_INDEX] ?? '').trim(),
        np: String(row.fields?.[NP_FIELD_INDEX] ?? '').trim(),
        ns: String(row.fields?.[NS_FIELD_INDEX] ?? '').trim(),
        horas: String(row.fields?.[HORAS_FIELD_INDEX] ?? '').trim(),
        estado: String(row.estado ?? '').trim(),
      }))
      .filter((row) => row.componente)
  } catch {
    return []
  }
}
