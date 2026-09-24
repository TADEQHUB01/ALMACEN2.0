const STORAGE_KEY = 'almacen2-nombres-ems'

export const CATEGORIA_MEDICAMENTOS = [
  'Analgésicos y sedación',
  'Anestésicos locales',
  'Cardiovasculares',
  'Respiratorios',
  'Antibióticos urgentes',
  'Emergencias metabólicas',
]

export const CATEGORIA_MATERIALES = [
  'Monitorización y soporte vital',
  'Vía aérea y respiración',
  'Inmovilización y traslado',
  'Material de curación y protección',
  'Acceso vascular y administración',
  'Otros esenciales',
]

export const MARCAS_EMS = [
  'Pfizer',
  'Bayer',
  'Roche',
  'Novartis',
  'Janssen',
  'Fresenius Kabi',
  'GlaxoSmithKline',
  'Boehringer Ingelheim',
  'Pisa Farmacéutica S.A. de C.V.',
]

const CATEGORIA_ORDER = [...CATEGORIA_MEDICAMENTOS, ...CATEGORIA_MATERIALES]

export const DefaultEMS = [
  // — Analgésicos y sedación
  {
    nombre: 'Paracetamol (acetaminofén)',
    categoria: 'Analgésicos y sedación',
    presentacion: 'Tabletas 500 mg',
    empaque: 'Blíster de 10',
    tipo: 'medicamento',
    marca: 'Pisa Farmacéutica S.A. de C.V.',
  },
  {
    nombre: 'Paracetamol (acetaminofén)',
    categoria: 'Analgésicos y sedación',
    presentacion: 'Solución oral 100 ml',
    empaque: 'Unidad',
    tipo: 'medicamento',
    marca: 'Pisa Farmacéutica S.A. de C.V.',
  },
  {
    nombre: 'Paracetamol (acetaminofén)',
    categoria: 'Analgésicos y sedación',
    presentacion: 'Supositorios 250 mg',
    empaque: 'Unidad',
    tipo: 'medicamento',
    marca: 'Pisa Farmacéutica S.A. de C.V.',
  },
  {
    nombre: 'Metamizol sódico (dipirona)',
    categoria: 'Analgésicos y sedación',
    presentacion: 'Ampollas 2 ml / 500 mg',
    empaque: 'Caja con 5',
    tipo: 'medicamento',
    marca: 'Pisa Farmacéutica S.A. de C.V.',
  },
  {
    nombre: 'Fentanilo',
    categoria: 'Analgésicos y sedación',
    presentacion: 'Ampollas 100 mcg / 2 ml',
    empaque: 'Unidad',
    tipo: 'medicamento',
    marca: 'Janssen',
  },
  {
    nombre: 'Midazolam',
    categoria: 'Analgésicos y sedación',
    presentacion: 'Ampollas 5 mg/ml',
    empaque: 'Unidad',
    tipo: 'medicamento',
    marca: 'Roche',
  },
  {
    nombre: 'Propofol',
    categoria: 'Analgésicos y sedación',
    presentacion: 'Viales 20 ml',
    empaque: 'Unidad',
    tipo: 'medicamento',
    marca: 'Fresenius Kabi',
  },

  // — Anestésicos locales
  {
    nombre: 'Lidocaína',
    categoria: 'Anestésicos locales',
    presentacion: 'Ampollas 2% 10 ml',
    empaque: 'Unidad',
    tipo: 'medicamento',
    marca: 'Pisa Farmacéutica S.A. de C.V.',
  },
  {
    nombre: 'Lidocaína',
    categoria: 'Anestésicos locales',
    presentacion: 'Parches transdérmicos 5%',
    empaque: 'Caja con 5',
    tipo: 'medicamento',
    marca: 'Pisa Farmacéutica S.A. de C.V.',
  },
  {
    nombre: 'Bupivacaína',
    categoria: 'Anestésicos locales',
    presentacion: 'Ampollas 0.5% 10 ml',
    empaque: 'Unidad',
    tipo: 'medicamento',
    marca: 'Fresenius Kabi',
  },

  // — Cardiovasculares
  {
    nombre: 'Epinefrina (adrenalina)',
    categoria: 'Cardiovasculares',
    presentacion: 'Ampollas 1 mg/ml',
    empaque: 'Unidad',
    tipo: 'medicamento',
    marca: 'Pisa Farmacéutica S.A. de C.V.',
  },
  {
    nombre: 'Atropina sulfato',
    categoria: 'Cardiovasculares',
    presentacion: 'Ampollas 1 mg/ml',
    empaque: 'Unidad',
    tipo: 'medicamento',
    marca: 'Pisa Farmacéutica S.A. de C.V.',
  },
  {
    nombre: 'Amiodarona',
    categoria: 'Cardiovasculares',
    presentacion: 'Ampollas 150 mg / 3 ml',
    empaque: 'Unidad',
    tipo: 'medicamento',
    marca: 'Pfizer',
  },
  {
    nombre: 'Efedrina',
    categoria: 'Cardiovasculares',
    presentacion: 'Ampollas 50 mg/ml',
    empaque: 'Unidad',
    tipo: 'medicamento',
    marca: 'Fresenius Kabi',
  },

  // — Respiratorios
  {
    nombre: 'Salbutamol',
    categoria: 'Respiratorios',
    presentacion: 'Inhalador 100 mcg/dosis',
    empaque: '200 dosis por unidad',
    tipo: 'medicamento',
    marca: 'GlaxoSmithKline',
  },
  {
    nombre: 'Ipratropio bromuro',
    categoria: 'Respiratorios',
    presentacion: 'Inhalador 20 mcg/dosis',
    empaque: '200 dosis por unidad',
    tipo: 'medicamento',
    marca: 'Boehringer Ingelheim',
  },
  {
    nombre: 'Oxígeno medicinal',
    categoria: 'Respiratorios',
    presentacion: 'Cilindro portátil 660 L',
    empaque: 'Unidad',
    tipo: 'medicamento',
    marca: '',
  },

  // — Antibióticos urgentes
  {
    nombre: 'Ceftriaxona',
    categoria: 'Antibióticos urgentes',
    presentacion: 'Viales 1 g polvo para reconstituir',
    empaque: 'Unidad',
    tipo: 'medicamento',
    marca: 'Roche',
  },
  {
    nombre: 'Amoxicilina + ácido clavulánico',
    categoria: 'Antibióticos urgentes',
    presentacion: 'Tabletas 875/125 mg',
    empaque: 'Caja con 14',
    tipo: 'medicamento',
    marca: 'GlaxoSmithKline',
  },
  {
    nombre: 'Amoxicilina + ácido clavulánico',
    categoria: 'Antibióticos urgentes',
    presentacion: 'Viales 1 g IV',
    empaque: 'Unidad',
    tipo: 'medicamento',
    marca: 'GlaxoSmithKline',
  },
  {
    nombre: 'Metronidazol',
    categoria: 'Antibióticos urgentes',
    presentacion: 'Ampollas 500 mg / 100 ml',
    empaque: 'Unidad',
    tipo: 'medicamento',
    marca: 'Pisa Farmacéutica S.A. de C.V.',
  },

  // — Emergencias metabólicas
  {
    nombre: 'Glucosa al 50%',
    categoria: 'Emergencias metabólicas',
    presentacion: 'Ampollas 50 ml',
    empaque: 'Unidad',
    tipo: 'medicamento',
    marca: 'Fresenius Kabi',
  },
  {
    nombre: 'Naloxona',
    categoria: 'Emergencias metabólicas',
    presentacion: 'Ampollas 0.4 mg/ml',
    empaque: 'Unidad',
    tipo: 'medicamento',
    marca: 'Pfizer',
  },
  {
    nombre: 'Hidrocortisona',
    categoria: 'Emergencias metabólicas',
    presentacion: 'Viales 100 mg polvo para reconstituir',
    empaque: 'Unidad',
    tipo: 'medicamento',
    marca: 'Pfizer',
  },
  {
    nombre: 'Dexametasona',
    categoria: 'Emergencias metabólicas',
    presentacion: 'Ampollas 4 mg/ml',
    empaque: 'Unidad',
    tipo: 'medicamento',
    marca: 'Pisa Farmacéutica S.A. de C.V.',
  },
]

export const DefaultMateriales = [
  // — Monitorización y soporte vital
  {
    nombre: 'Parches de electrodos',
    categoria: 'Monitorización y soporte vital',
    presentacion: 'Monitorización y desfibrilación',
    empaque: 'Unidad',
    tipo: 'material',
  },
  {
    nombre: 'Desfibrilador externo automático (DEA)',
    categoria: 'Monitorización y soporte vital',
    presentacion: 'DEA o monitor-desfibrilador manual',
    empaque: 'Unidad',
    tipo: 'material',
  },
  {
    nombre: 'Monitor multiparámetros portátil',
    categoria: 'Monitorización y soporte vital',
    presentacion: 'ECG, SpO₂, presión arterial',
    empaque: 'Unidad',
    tipo: 'material',
  },
  {
    nombre: 'Oxímetro de pulso portátil',
    categoria: 'Monitorización y soporte vital',
    presentacion: '',
    empaque: 'Unidad',
    tipo: 'material',
  },
  {
    nombre: 'Tensiómetro',
    categoria: 'Monitorización y soporte vital',
    presentacion: 'Manual',
    empaque: 'Unidad',
    tipo: 'material',
  },
  {
    nombre: 'Tensiómetro',
    categoria: 'Monitorización y soporte vital',
    presentacion: 'Digital',
    empaque: 'Unidad',
    tipo: 'material',
  },
  {
    nombre: 'Estetoscopio',
    categoria: 'Monitorización y soporte vital',
    presentacion: '',
    empaque: 'Unidad',
    tipo: 'material',
  },

  // — Vía aérea y respiración
  {
    nombre: 'Mascarilla de oxígeno',
    categoria: 'Vía aérea y respiración',
    presentacion: 'Simple',
    empaque: 'Unidad',
    tipo: 'material',
  },
  {
    nombre: 'Mascarilla de oxígeno',
    categoria: 'Vía aérea y respiración',
    presentacion: 'Con reservorio',
    empaque: 'Unidad',
    tipo: 'material',
  },
  {
    nombre: 'Cánula orofaríngea',
    categoria: 'Vía aérea y respiración',
    presentacion: 'Varios calibres',
    empaque: 'Unidad',
    tipo: 'material',
  },
  {
    nombre: 'Cánula nasofaríngea',
    categoria: 'Vía aérea y respiración',
    presentacion: 'Varios calibres',
    empaque: 'Unidad',
    tipo: 'material',
  },
  {
    nombre: 'Tubo endotraqueal',
    categoria: 'Vía aérea y respiración',
    presentacion: 'Varios calibres',
    empaque: 'Unidad',
    tipo: 'material',
  },
  {
    nombre: 'Laringoscopio',
    categoria: 'Vía aérea y respiración',
    presentacion: 'Hojas rectas y curvas',
    empaque: 'Unidad',
    tipo: 'material',
  },
  {
    nombre: 'Ambú',
    categoria: 'Vía aérea y respiración',
    presentacion: 'Resucitador manual con bolsa autoinflable',
    empaque: 'Unidad',
    tipo: 'material',
  },
  {
    nombre: 'Aspirador portátil para secreciones',
    categoria: 'Vía aérea y respiración',
    presentacion: '',
    empaque: 'Unidad',
    tipo: 'material',
  },

  // — Inmovilización y traslado
  {
    nombre: 'Collar cervical ajustable',
    categoria: 'Inmovilización y traslado',
    presentacion: '',
    empaque: 'Unidad',
    tipo: 'material',
  },
  {
    nombre: 'Tabla rígida espinal',
    categoria: 'Inmovilización y traslado',
    presentacion: '',
    empaque: 'Unidad',
    tipo: 'material',
  },
  {
    nombre: 'Camilla',
    categoria: 'Inmovilización y traslado',
    presentacion: 'Tipo scoop o plegable',
    empaque: 'Unidad',
    tipo: 'material',
  },
  {
    nombre: 'Férulas',
    categoria: 'Inmovilización y traslado',
    presentacion: 'Neumáticas o rígidas',
    empaque: 'Unidad',
    tipo: 'material',
  },
  {
    nombre: 'Silla de evacuación plegable',
    categoria: 'Inmovilización y traslado',
    presentacion: '',
    empaque: 'Unidad',
    tipo: 'material',
  },
  {
    nombre: 'Arneses y cinturones de sujeción',
    categoria: 'Inmovilización y traslado',
    presentacion: '',
    empaque: 'Unidad',
    tipo: 'material',
  },

  // — Material de curación y protección
  {
    nombre: 'Guantes',
    categoria: 'Material de curación y protección',
    presentacion: 'Estériles',
    empaque: 'Unidad',
    tipo: 'material',
  },
  {
    nombre: 'Guantes',
    categoria: 'Material de curación y protección',
    presentacion: 'No estériles',
    empaque: 'Unidad',
    tipo: 'material',
  },
  {
    nombre: 'Gasas estériles',
    categoria: 'Material de curación y protección',
    presentacion: '',
    empaque: 'Unidad',
    tipo: 'material',
  },
  {
    nombre: 'Vendas',
    categoria: 'Material de curación y protección',
    presentacion: '',
    empaque: 'Unidad',
    tipo: 'material',
  },
  {
    nombre: 'Apósitos adhesivos',
    categoria: 'Material de curación y protección',
    presentacion: '',
    empaque: 'Unidad',
    tipo: 'material',
  },
  {
    nombre: 'Esparadrapo y cinta médica',
    categoria: 'Material de curación y protección',
    presentacion: '',
    empaque: 'Unidad',
    tipo: 'material',
  },
  {
    nombre: 'Solución antiséptica',
    categoria: 'Material de curación y protección',
    presentacion: 'Clorhexidina',
    empaque: 'Unidad',
    tipo: 'material',
  },
  {
    nombre: 'Solución antiséptica',
    categoria: 'Material de curación y protección',
    presentacion: 'Alcohol',
    empaque: 'Unidad',
    tipo: 'material',
  },
  {
    nombre: 'Linterna médica',
    categoria: 'Material de curación y protección',
    presentacion: '',
    empaque: 'Unidad',
    tipo: 'material',
  },

  // — Acceso vascular (los empezaste tú; no venían en el listado oficial)
  {
    nombre: 'Agujas hipodérmicas',
    categoria: 'Acceso vascular y administración',
    presentacion: '',
    empaque: 'Unidad',
    tipo: 'material',
  },
  {
    nombre: 'Jeringas desechables',
    categoria: 'Acceso vascular y administración',
    presentacion: '',
    empaque: 'Unidad',
    tipo: 'material',
  },
  {
    nombre: 'Catéteres IV periféricos',
    categoria: 'Acceso vascular y administración',
    presentacion: '18G, 20G, 22G',
    empaque: 'Unidad',
    tipo: 'material',
  },
  {
    nombre: 'Set de venoclisis y equipos de infusión',
    categoria: 'Acceso vascular y administración',
    presentacion: '',
    empaque: 'Unidad',
    tipo: 'material',
  },
  {
    nombre: 'Torniquetes',
    categoria: 'Acceso vascular y administración',
    presentacion: '',
    empaque: 'Unidad',
    tipo: 'material',
  },

  // — Otros esenciales
  {
    nombre: 'Baterías y repuestos',
    categoria: 'Otros esenciales',
    presentacion: 'Para DEA y monitores',
    empaque: 'Unidad',
    tipo: 'material',
  },
  {
    nombre: 'Bolsas para desechos biológicos',
    categoria: 'Otros esenciales',
    presentacion: '',
    empaque: 'Unidad',
    tipo: 'material',
  },
  {
    nombre: 'Kit de glucómetro',
    categoria: 'Otros esenciales',
    presentacion: 'Con tiras reactivas',
    empaque: 'Unidad',
    tipo: 'material',
  },
  {
    nombre: 'Termómetro digital',
    categoria: 'Otros esenciales',
    presentacion: '',
    empaque: 'Unidad',
    tipo: 'material',
  },
]

const categoriaRank = (categoria) => {
  const index = CATEGORIA_ORDER.indexOf(categoria)
  return index === -1 ? CATEGORIA_ORDER.length : index
}

const sortEntries = (entries) =>
  [...entries].sort((a, b) => {
    const byCategoria = categoriaRank(a.categoria) - categoriaRank(b.categoria)
    if (byCategoria !== 0) return byCategoria
    const byNombre = a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' })
    if (byNombre !== 0) return byNombre
    return String(a.presentacion ?? '').localeCompare(String(b.presentacion ?? ''), 'es', {
      sensitivity: 'base',
    })
  })

const normalizeEntry = (entry) => {
  const nombre = String(entry?.nombre ?? '').trim()
  if (!nombre) return null
  return {
    nombre,
    categoria: String(entry?.categoria ?? '').trim(),
    presentacion: String(entry?.presentacion ?? '').trim(),
    empaque: String(entry?.empaque ?? '').trim(),
    tipo: String(entry?.tipo ?? '').trim() || 'material',
    marca: String(entry?.tipo ?? '') === 'medicamento' ? String(entry?.marca ?? '').trim() : '',
  }
}

const entryKey = ({ nombre, categoria, presentacion }) =>
  `${nombre}\0${categoria}\0${presentacion}`

const loadExtras = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.map(normalizeEntry).filter(Boolean)
  } catch {
    return []
  }
}

const mergeEMS = (extras) => {
  const byKey = new Map()
  ;[...DefaultEMS, ...DefaultMateriales].forEach((entry) => {
    const normalized = normalizeEntry(entry)
    if (normalized && !byKey.has(entryKey(normalized))) {
      byKey.set(entryKey(normalized), normalized)
    }
  })
  extras.forEach((entry) => {
    const normalized = normalizeEntry(entry)
    if (normalized && !byKey.has(entryKey(normalized))) {
      byKey.set(entryKey(normalized), normalized)
    }
  })
  return sortEntries([...byKey.values()])
}

let CATALOGO_EMS = mergeEMS(loadExtras())

export const getNombresEMS = () => CATALOGO_EMS

export const getMedicamentosEMS = () => CATALOGO_EMS.filter((item) => item.tipo === 'medicamento')

export const getMaterialesEMS = () => CATALOGO_EMS.filter((item) => item.tipo === 'material')

export const formatEMSOptionLabel = ({ nombre, presentacion, empaque }) => {
  const extra = [presentacion, empaque].filter(Boolean).join(' · ')
  return extra ? `${nombre} — ${extra}` : nombre
}

export const emsOptionGroups = (current, tipo) => {
  const value = String(current ?? '').trim()
  let list = getNombresEMS()
  if (tipo === 'medicamento' || tipo === 'material') {
    list = list.filter((item) => item.tipo === tipo)
  }

  if (value && !list.some((item) => item.nombre === value)) {
    list = [{ nombre: value, categoria: '', presentacion: '', empaque: '', tipo: tipo || '' }, ...list]
  }

  const grouped = new Map()
  for (const item of list) {
    const label = item.categoria || 'Sin categoría'
    if (!grouped.has(label)) grouped.set(label, [])
    grouped.get(label).push({
      value: item.nombre,
      nombre: item.nombre,
      comentario: formatEMSOptionLabel(item).replace(`${item.nombre} — `, ''),
    })
  }

  const ordered = []
  const seen = new Set()
  const order =
    tipo === 'material'
      ? CATEGORIA_MATERIALES
      : tipo === 'medicamento'
        ? CATEGORIA_MEDICAMENTOS
        : CATEGORIA_ORDER

  for (const categoria of order) {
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
