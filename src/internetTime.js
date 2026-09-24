import { useEffect, useState } from 'react'

const MEXICO_TZ = 'America/Mexico_City'
const REFRESH_MS = 60_000
const TICK_MS = 15_000
const TIME_SYNC_KEY = 'almacen2-time-sync'
export const TIME_SYNC_MAX_STALE_MS = 8 * 60 * 60 * 1000

const loadTimeSyncRecord = () => {
  try {
    const raw = localStorage.getItem(TIME_SYNC_KEY)
    const parsed = raw ? JSON.parse(raw) : null
    if (!parsed || typeof parsed !== 'object') return {}
    return parsed
  } catch {
    return {}
  }
}

const saveTimeSyncRecord = (record) => {
  localStorage.setItem(TIME_SYNC_KEY, JSON.stringify(record))
}

let originInternetMs = null
let originPerfMs = null
let syncPromise = null
const listeners = new Set()

const notify = () => {
  const date = getSyncedDate()
  listeners.forEach((listener) => listener(date))
}

const applySync = (internetMs) => {
  originInternetMs = internetMs
  originPerfMs = performance.now()
  saveTimeSyncRecord({
    lastInternetMs: internetMs,
    lastLocalMs: Date.now(),
  })
  notify()
}

export const isTimeSyncLocked = () => {
  const record = loadTimeSyncRecord()
  const nowLocal = Date.now()
  const synced = getSyncedDate()

  if (originInternetMs != null && synced) {
    if (synced.getTime() - originInternetMs > TIME_SYNC_MAX_STALE_MS) return true
  }

  if (Number.isFinite(record.lastLocalMs)) {
    if (nowLocal + 60_000 < record.lastLocalMs) return true
    if (nowLocal - record.lastLocalMs > TIME_SYNC_MAX_STALE_MS) return true
    return false
  }

  if (!Number.isFinite(record.firstLocalMs)) {
    saveTimeSyncRecord({ ...record, firstLocalMs: nowLocal })
    return false
  }

  return nowLocal - record.firstLocalMs > TIME_SYNC_MAX_STALE_MS
}

export const checkInternetTimeLock = async () => {
  await syncInternetTime()
  return isTimeSyncLocked()
}

export const getSyncedDate = () => {
  if (originInternetMs == null || originPerfMs == null) return null
  return new Date(originInternetMs + (performance.now() - originPerfMs))
}

const fetchWithTimeout = async (url, timeout = 4500) => {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), timeout)
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      cache: 'no-store',
    })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    return response
  } finally {
    window.clearTimeout(timer)
  }
}

const readUnixMs = async () => {
  const sources = [
    async () => {
      const text = await (await fetchWithTimeout('https://cloudflare.com/cdn-cgi/trace')).text()
      const match = text.match(/^ts=(\d+(?:\.\d+)?)/m)
      return match ? Number(match[1]) * 1000 : null
    },
    async () => {
      const data = await (await fetchWithTimeout('https://worldtimeapi.org/api/timezone/America/Mexico_City')).json()
      if (typeof data.unixtime === 'number') return data.unixtime * 1000
      const parsed = Date.parse(data.datetime)
      return Number.isFinite(parsed) ? parsed : null
    },
    async () => {
      const data = await (
        await fetchWithTimeout('https://timeapi.io/api/time/current/zone?timeZone=UTC')
      ).json()
      const parsed = Date.parse(`${data.dateTime}Z`)
      return Number.isFinite(parsed) ? parsed : null
    },
  ]

  for (const source of sources) {
    try {
      const value = await source()
      if (Number.isFinite(value) && value > 0) return value
    } catch {
      // prueba el siguiente origen
    }
  }

  return null
}

export const syncInternetTime = () => {
  if (syncPromise) return syncPromise

  syncPromise = readUnixMs()
    .then((ms) => {
      if (Number.isFinite(ms)) applySync(ms)
      return getSyncedDate()
    })
    .finally(() => {
      syncPromise = null
    })

  return syncPromise
}

export const ensureInternetDate = async () => {
  const current = getSyncedDate()
  if (current) return current
  const synced = await syncInternetTime()
  return synced || new Date()
}

const mexicoParts = (date) => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: MEXICO_TZ,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    hourCycle: 'h23',
  }).formatToParts(date)

  const mapped = Object.fromEntries(
    parts.filter((part) => part.type !== 'literal').map((part) => [part.type, part.value])
  )

  if (mapped.hour === '24') mapped.hour = '00'
  return mapped
}

export const formatFechaHoy = (date) => {
  if (!date) return '—'
  const parts = mexicoParts(date)
  return `${parts.day}/${parts.month}/${parts.year}`
}

export const formatFechaHoraMexico = (date) => {
  if (!date) return '—'
  const parts = mexicoParts(date)
  return `${parts.day}/${parts.month}/${parts.year} ${parts.hour}:${parts.minute}`
}

export const stampMexico = (date) => {
  const parts = mexicoParts(date)
  return {
    hora: `${parts.hour}:${parts.minute}`,
    fecha: `${parts.day}/${parts.month}/${String(parts.year).slice(-2)}`,
  }
}

export const formatMexicoStamp = (value) => {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return formatFechaHoraMexico(date)
}

export const useInternetMexicoTime = () => {
  const [now, setNow] = useState(() => getSyncedDate())

  useEffect(() => {
    const update = (date) => setNow(date)
    listeners.add(update)
    syncInternetTime()

    const refresh = window.setInterval(() => {
      syncInternetTime()
    }, REFRESH_MS)
    const tick = window.setInterval(() => {
      setNow(getSyncedDate())
    }, TICK_MS)

    return () => {
      listeners.delete(update)
      window.clearInterval(refresh)
      window.clearInterval(tick)
    }
  }, [])

  return now
}
