export const ESTADOS_CONSUMIBLES = ['Almacenaje', 'Uso', 'Sospechoso', 'Deshecho']

export const DEFAULT_ESTADO_CONSUMIBLE = 'Almacenaje'

export const getEstadoConsumibleClass = (estado) => {
  if (estado === 'Almacenaje') return ' estado-almacenaje'
  if (estado === 'Uso') return ' estado-uso'
  if (estado === 'Sospechoso') return ' estado-sospechoso'
  if (estado === 'Deshecho') return ' estado-deshecho'
  return ''
}

export const normalizeEstadoConsumible = (estado) => {
  const value = String(estado ?? '').trim()
  return ESTADOS_CONSUMIBLES.includes(value) ? value : DEFAULT_ESTADO_CONSUMIBLE
}
