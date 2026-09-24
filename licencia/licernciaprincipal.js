export const LICENSE = {
  product: 'AviaMint',
  type: 'demo',
  expiresAt: '2026-10-01T23:59:59-06:00',
  label: '1 de octubre de 2026',
  banner: 'Versión demo. Se vence el 01/10/2026.',
}

export const LICENSE_EXPIRES_MS = Date.parse(LICENSE.expiresAt)

export const isLicenseExpired = (now = new Date()) => {
  const stamp = now instanceof Date ? now.getTime() : Date.parse(now)
  if (!Number.isFinite(stamp) || !Number.isFinite(LICENSE_EXPIRES_MS)) return true
  return stamp >= LICENSE_EXPIRES_MS
}
