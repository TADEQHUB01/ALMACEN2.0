import { getDefaultProfileNames } from './users/index.js'

const PROFILES_KEY = 'almacen2-perfiles'
const SESSION_KEY = 'almacen2-session'

export const PERMISOS_BY_USER = {
  admin1: 'Administrador — Piezas',
  admin2: 'Administrador — Compras',
  user: 'Consulta',
  user1: 'Consulta',
  user3: 'Aeroparamédico',
}

const normalizeUsername = (username) => String(username ?? '').trim().toLowerCase()

export const canAccessPerfil = (username) => Boolean(normalizeUsername(username))

export const canManageEmpleados = (username) => {
  const key = normalizeUsername(username)
  return key === 'admin1' || key === 'admin2'
}

export const canAccessEntradas = (username) => normalizeUsername(username) === 'admin2'

export const getPerfilMenuLabel = (username) =>
  canManageEmpleados(username) ? 'Perfil y empleados' : 'Perfil'

const defaultProfile = (username) => {
  const key = normalizeUsername(username)
  const defaults = getDefaultProfileNames(key)
  return {
  username: key,
  nombre: defaults.nombre,
  apellido: defaults.apellido,
  email: '',
  password: '',
  permisos: PERMISOS_BY_USER[key] ?? 'Usuario',
  creadoEn: new Date().toISOString(),
  ultimoLogin: '',
  ultimoLogout: '',
  avatar: '',
}
}

const readProfiles = () => {
  try {
    const raw = localStorage.getItem(PROFILES_KEY)
    const parsed = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

const writeProfiles = (profiles) => {
  localStorage.setItem(PROFILES_KEY, JSON.stringify(profiles))
}

export const loadSession = () => {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    if (!raw) return { username: '', returnPage: 'main1' }
    const parsed = JSON.parse(raw)
    return {
      username: String(parsed.username ?? '').trim(),
      returnPage: String(parsed.returnPage ?? 'main1').trim() || 'main1',
    }
  } catch {
    return { username: '', returnPage: 'main1' }
  }
}

export const saveSession = (session) => {
  localStorage.setItem(
    SESSION_KEY,
    JSON.stringify({
      username: String(session.username ?? '').trim(),
      returnPage: String(session.returnPage ?? 'main1').trim() || 'main1',
    })
  )
}

export const loadProfile = (username) => {
  const key = String(username ?? '').trim().toLowerCase()
  if (!key) return defaultProfile('')
  const profiles = readProfiles()
  const existing = profiles[key]
  if (!existing) return defaultProfile(key)
  const defaults = getDefaultProfileNames(key)
  return {
    ...defaultProfile(key),
    ...existing,
    username: key,
    nombre: existing.nombre || defaults.nombre,
    apellido: existing.apellido || defaults.apellido,
    permisos: PERMISOS_BY_USER[key] || existing.permisos || 'Usuario',
  }
}

export const saveProfile = (username, profile) => {
  const key = String(username ?? '').trim().toLowerCase()
  if (!key) return defaultProfile('')
  const profiles = readProfiles()
  const { estado: _estado, ...profileData } = profile ?? {}
  const next = {
    ...loadProfile(key),
    ...profileData,
    username: key,
    permisos: profileData.permisos || PERMISOS_BY_USER[key] || 'Usuario',
  }
  profiles[key] = next
  writeProfiles(profiles)
  return next
}

export const touchLogin = (username) => {
  const key = String(username ?? '').trim().toLowerCase()
  if (!key) return loadProfile('')
  const profiles = readProfiles()
  const current = profiles[key] ?? defaultProfile(key)
  const next = {
    ...current,
    username: key,
    permisos: current.permisos || PERMISOS_BY_USER[key] || 'Usuario',
    creadoEn: current.creadoEn || new Date().toISOString(),
    ultimoLogin: new Date().toISOString(),
  }
  profiles[key] = next
  writeProfiles(profiles)
  return next
}

export const touchLogout = (username) => {
  const key = String(username ?? '').trim().toLowerCase()
  if (!key) return loadProfile('')
  const profiles = readProfiles()
  const current = profiles[key] ?? defaultProfile(key)
  const next = {
    ...current,
    username: key,
    ultimoLogout: new Date().toISOString(),
  }
  profiles[key] = next
  writeProfiles(profiles)
  return next
}

export const resolveEstado = (profile, enSesion = false) => {
  if (enSesion) return 'En sesión'
  const loginAt = profile?.ultimoLogin ? new Date(profile.ultimoLogin).getTime() : 0
  const logoutAt = profile?.ultimoLogout ? new Date(profile.ultimoLogout).getTime() : 0
  if (!loginAt) return 'Sin acceso'
  if (!logoutAt || loginAt > logoutAt) return 'Activo'
  return 'Desconectado'
}

export const formatProfileDate = (iso) => {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('es-MX', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}
