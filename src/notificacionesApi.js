const API_PATHS = ['/api/notificaciones', 'http://127.0.0.1:5001/api/notificaciones']

export const NOTIF_TIPOS = {
  ORDENES_NUEVAS: 'ordenes_nuevas',
  ENTRADA: 'entrada',
  SALIDA: 'salida',
  PIEZA_NUEVA: 'pieza_nueva',
  PIEZA_BORRADA: 'pieza_borrada',
}

const postJson = async (payload) => {
  let lastError = new Error('No se pudo enviar la notificación')

  for (const url of API_PATHS) {
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await response.json().catch(() => null)
      if (!response.ok) {
        throw new Error(data?.error || 'No se pudo enviar la notificación')
      }
      return data
    } catch (error) {
      lastError = error instanceof Error ? error : lastError
    }
  }

  throw lastError
}

const BLOCKED_KEYS = new Set([
  'password',
  'pass',
  'passwd',
  'contra',
  'contrasena',
  'contraseña',
  'token',
  'secret',
  'imagen',
  'image',
  'img',
  'pdf',
  'xml',
  'factura',
  'fields',
  'reportes',
  'archivo',
  'file',
  'base64',
  'payload',
  'data',
  'ns',
])

const SAFE_KEYS = new Set([
  'id',
  'componente',
  'fabricante',
  'marca',
  'estado',
  'stock',
  'np',
  'responsable',
  'hora',
  'fecha',
  'movimiento',
  'cantidad',
  'pz',
  'aPedir',
  'ordenes',
])

const looksUnsafe = (value) => {
  const text = String(value ?? '')
  if (!text || text.length > 120) return true
  const lowered = text.toLowerCase()
  return (
    lowered.includes('data:image') ||
    lowered.includes('data:application/pdf') ||
    lowered.includes('data:application/xml') ||
    lowered.includes('%pdf') ||
    lowered.includes('<?xml') ||
    lowered.includes('password') ||
    lowered.includes('base64,')
  )
}

const sanitizeDatos = (raw) => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const clean = {}
  for (const [key, value] of Object.entries(raw)) {
    const name = String(key)
    const lowered = name.toLowerCase()
    if (BLOCKED_KEYS.has(lowered) || /^(imagen|image|img|pdf|xml|pass|factura|token|secret)/i.test(name)) {
      continue
    }
    if (name === 'ordenes' && Array.isArray(value)) {
      clean.ordenes = value.filter((item) => item && typeof item === 'object').map(sanitizeDatos).slice(0, 20)
      continue
    }
    if (!SAFE_KEYS.has(name)) continue
    if (typeof value === 'number' && Number.isFinite(value)) {
      clean[name] = value
      continue
    }
    if (looksUnsafe(value)) continue
    clean[name] = String(value).trim().slice(0, 80)
  }
  return clean
}

export const postNotificacion = async (payload) => {
  if (!payload || typeof payload !== 'object') return null
  try {
    return await postJson({
      tipo: payload.tipo,
      titulo: String(payload.titulo ?? '').slice(0, 80),
      datos: sanitizeDatos(payload.datos),
    })
  } catch {
    return null
  }
}
