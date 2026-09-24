import admin1 from './admin1.jsx'
import admin2 from './admin2.jsx'
import user from './user.jsx'
import user1 from './user1.jsx'
import user3 from './user3.jsx'
import { ENABLE_EMS } from '../appConfig.js'

const RAW_USERS = ENABLE_EMS
  ? [admin1, admin2, user, user1, user3]
  : [admin1, admin2, user, user1]

const buildUser = (entry) => {
  const username = String(entry.username ?? '').trim().toLowerCase()
  const nombre = String(entry.nombre ?? '').trim()
  const apellido = String(entry.apellido ?? '').trim()
  const fullName = [nombre, apellido].filter(Boolean).join(' ').trim()
  return { username, nombre, apellido, fullName }
}

export const SYSTEM_USERS = RAW_USERS.map(buildUser)

export const getSystemUser = (username) =>
  SYSTEM_USERS.find((item) => item.username === String(username ?? '').trim().toLowerCase()) ?? null

export const getSystemUserByFullName = (fullName) => {
  const value = String(fullName ?? '').trim().toLowerCase()
  if (!value) return null
  return (
    SYSTEM_USERS.find((item) => item.fullName.toLowerCase() === value) ??
    SYSTEM_USERS.find((item) => item.username === value) ??
    null
  )
}

export const getSystemUserFullNames = () => SYSTEM_USERS.map((item) => item.fullName)

export const getDefaultProfileNames = (username) => {
  const account = getSystemUser(username)
  if (!account) return { nombre: '', apellido: '' }
  return { nombre: account.nombre, apellido: account.apellido }
}
