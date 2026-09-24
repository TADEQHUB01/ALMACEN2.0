import { ensureInternetDate } from './internetTime.js'
import {
  LICENSE,
  LICENSE_EXPIRES_MS,
  isLicenseExpired,
} from '../licencia/licernciaprincipal.js'

export { LICENSE, LICENSE_EXPIRES_MS, isLicenseExpired }

export const checkLicenseNow = async () => {
  const now = (await ensureInternetDate()) || new Date()
  return {
    now,
    expired: isLicenseExpired(now),
    expiresAt: LICENSE.expiresAt,
    label: LICENSE.label,
    banner: LICENSE.banner,
  }
}
