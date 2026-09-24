const crypto = require('crypto')

const SECRET = crypto
  .createHash('sha256')
  .update('autochalan-lic-master-2026-htade-taller')
  .digest()

const GLOBAL_EXPIRY_UTC = '2026-09-26T05:59:59.000Z'

function encryptLicense(payload) {
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', SECRET, iv)
  const encoded = Buffer.concat([cipher.update(JSON.stringify(payload), 'utf8'), cipher.final()])
  return Buffer.concat([iv, cipher.getAuthTag(), encoded]).toString('base64url')
}

function normalizeMachineCode(value) {
  return String(value || '')
    .replace(/[^A-Fa-f0-9]/g, '')
    .toUpperCase()
    .slice(0, 16)
}

function formatMachineCode(code) {
  return normalizeMachineCode(code)
    .replace(/(.{4})/g, '$1-')
    .replace(/-$/, '')
}

const args = process.argv.slice(2)
const tallerIndex = args.indexOf('--taller')
const taller = tallerIndex >= 0 ? args[tallerIndex + 1] || 'Autochalan' : 'Autochalan'

const equipoIndex = args.indexOf('--equipo')
const equiposIndex = args.indexOf('--equipos')

const machines = []
if (equiposIndex >= 0) {
  String(args[equiposIndex + 1] || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
    .forEach((item) => machines.push(item))
}
if (equipoIndex >= 0 && args[equipoIndex + 1]) {
  machines.push(args[equipoIndex + 1])
}

if (!machines.length) {
  console.error('')
  console.error('Falta el codigo de equipo.')
  console.error('Uso:')
  console.error('  node license-keygen.cjs --taller "Taller" --equipo A1B2-C3D4-E5F6-7890')
  console.error('  node license-keygen.cjs --taller "Taller" --equipos COD1,COD2,COD3')
  console.error('')
  process.exit(1)
}

if (Date.now() >= new Date(GLOBAL_EXPIRY_UTC).getTime()) {
  console.error('La generacion de claves esta cerrada porque la fecha global ya vencio.')
  process.exit(1)
}

console.log('')
console.log('Claves Autochalan (1 por PC; no reutilizar la misma en otro equipo)')
console.log(`Vencen TODAS el: ${GLOBAL_EXPIRY_UTC}`)
console.log('')

machines.forEach((raw, index) => {
  const machineCode = normalizeMachineCode(raw)
  if (machineCode.length !== 16) {
    console.error(`Equipo ${index + 1}: codigo invalido -> ${raw}`)
    console.error('Debe tener 16 caracteres hex (como A1B2-C3D4-E5F6-7890).')
    process.exit(1)
  }

  const key = encryptLicense({
    v: 1,
    product: 'autochalan',
    type: 'full',
    taller: String(taller),
    machineCode,
    keyId: crypto.randomBytes(8).toString('hex'),
    expiresAt: GLOBAL_EXPIRY_UTC,
    issuedAt: new Date().toISOString(),
  })

  console.log(`--- Equipo ${index + 1}: ${formatMachineCode(machineCode)} ---`)
  console.log(key)
  console.log('')
})
