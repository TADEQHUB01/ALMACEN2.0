import { inspectAndSanitizeImage } from './inspectImage.js'

const MAX_FACTURA_BYTES = 5 * 1024 * 1024
const PDF_SIGNATURE = [0x25, 0x50, 0x44, 0x46]
const JPEG_SIGNATURE = [0xff, 0xd8, 0xff]

const startsWithBytes = (bytes, signature) =>
  signature.every((value, index) => bytes[index] === value)

const getKindFromName = (name = '') => {
  const lower = name.toLowerCase()
  if (lower.endsWith('.pdf')) return 'pdf'
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'jpg'
  if (lower.endsWith('.xml')) return 'xml'
  return null
}

const getKindFromMime = (type = '') => {
  if (!type) return null
  const normalized = type.toLowerCase()
  if (normalized === 'application/pdf') return 'pdf'
  if (normalized === 'image/jpeg' || normalized === 'image/jpg' || normalized === 'image/pjpeg') {
    return 'jpg'
  }
  if (
    normalized === 'text/xml' ||
    normalized === 'application/xml' ||
    normalized === 'application/xhtml+xml'
  ) {
    return 'xml'
  }
  return null
}

const hasXmlParseError = (doc) => {
  if (!doc?.documentElement) return true
  if (doc.getElementsByTagName('parsererror').length > 0) return true
  return (
    doc.getElementsByTagNameNS(
      'http://www.mozilla.org/newlayout/xml/parsererror.xml',
      'parsererror'
    ).length > 0
  )
}

const toDataUrl = (mime, bytes) => {
  let binary = ''
  const chunkSize = 0x8000
  for (let index = 0; index < bytes.length; index += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunkSize))
  }
  return `data:${mime};base64,${btoa(binary)}`
}

const inspectPdf = (bytes) => {
  if (bytes.length < 8 || !startsWithBytes(bytes, PDF_SIGNATURE)) {
    throw new Error('La firma del archivo no es PDF')
  }

  const head = new TextDecoder('latin1').decode(bytes.slice(0, 16))
  if (!head.startsWith('%PDF-')) {
    throw new Error('PDF inválido')
  }

  return toDataUrl('application/pdf', bytes)
}

const inspectXml = (bytes) => {
  const text = new TextDecoder('utf-8').decode(bytes).replace(/^\uFEFF/, '').trim()

  if (!text.startsWith('<')) {
    throw new Error('El archivo no es XML')
  }

  if (
    /<!doctype\s+html/i.test(text) ||
    /<html[\s>]/i.test(text) ||
    /<script[\s>]/i.test(text)
  ) {
    throw new Error('El archivo no es un XML de factura')
  }

  if (/<!DOCTYPE/i.test(text) || /<!ENTITY/i.test(text)) {
    throw new Error('XML con declaraciones no permitidas')
  }

  const doc = new DOMParser().parseFromString(text, 'application/xml')
  if (hasXmlParseError(doc)) {
    throw new Error('XML corrupto o no válido')
  }

  return toDataUrl('application/xml', new TextEncoder().encode(text))
}

export const inspectAndSanitizeFactura = async (file) => {
  if (!(file instanceof File) || file.size <= 0) {
    throw new Error('Archivo inválido')
  }

  if (file.size > MAX_FACTURA_BYTES) {
    throw new Error('La factura supera 5 MB')
  }

  const nameKind = getKindFromName(file.name)
  const mimeKind = getKindFromMime(file.type)

  if (!nameKind) {
    throw new Error('Solo se permiten PDF, JPG o XML')
  }

  if (mimeKind && mimeKind !== nameKind) {
    throw new Error('La extensión y el tipo no coinciden')
  }

  if (nameKind === 'jpg') {
    const data = await inspectAndSanitizeImage(file)
    return { kind: 'jpg', name: file.name, data }
  }

  const bytes = new Uint8Array(await file.arrayBuffer())

  if (nameKind === 'pdf') {
    return { kind: 'pdf', name: file.name, data: inspectPdf(bytes) }
  }

  return { kind: 'xml', name: file.name, data: inspectXml(bytes) }
}
