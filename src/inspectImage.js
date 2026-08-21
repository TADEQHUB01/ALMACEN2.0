const MAX_IMAGE_BYTES = 5 * 1024 * 1024
const MAX_IMAGE_EDGE = 4096
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
const JPEG_SIGNATURE = [0xff, 0xd8, 0xff]
const DANGEROUS_HEADERS = ['<html', '<!doctype', '<svg', '<?xml', '<script', '%pdf', 'riff', 'gif8']

const startsWithBytes = (bytes, signature) =>
  signature.every((value, index) => bytes[index] === value)

const getKindFromName = (name = '') => {
  const lower = name.toLowerCase()
  if (lower.endsWith('.png')) return 'png'
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'jpeg'
  return null
}

const getKindFromMime = (type = '') => {
  const normalized = type.toLowerCase()
  if (normalized === 'image/png') return 'png'
  if (normalized === 'image/jpeg' || normalized === 'image/jpg' || normalized === 'image/pjpeg') {
    return 'jpeg'
  }
  return null
}

const getKindFromBytes = (bytes) => {
  if (bytes.length >= PNG_SIGNATURE.length && startsWithBytes(bytes, PNG_SIGNATURE)) {
    return 'png'
  }
  if (bytes.length >= JPEG_SIGNATURE.length && startsWithBytes(bytes, JPEG_SIGNATURE)) {
    return 'jpeg'
  }
  return null
}

const looksDangerous = (bytes) => {
  const head = new TextDecoder('latin1').decode(bytes.slice(0, 64)).toLowerCase()
  return DANGEROUS_HEADERS.some((token) => head.includes(token))
}

const isValidPngStructure = (bytes) => {
  if (bytes.length < 24) return false
  return new TextDecoder('latin1').decode(bytes.slice(12, 16)) === 'IHDR'
}

const decodeWithImageElement = (blob) =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob)
    const image = new Image()
    image.onload = () => {
      URL.revokeObjectURL(url)
      resolve(image)
    }
    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('No se pudo leer la imagen'))
    }
    image.src = url
  })

const loadDecodedImage = async (blob) => {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(blob)
    } catch {
      // Firefox a veces rechaza JPEGs que sí decodifica Image()
    }
  }

  return decodeWithImageElement(blob)
}

export const inspectAndSanitizeImage = async (file) => {
  if (!(file instanceof File) || file.size <= 0) {
    throw new Error('Archivo inválido')
  }

  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error('La imagen supera 5 MB')
  }

  const nameKind = getKindFromName(file.name)
  const mimeKind = getKindFromMime(file.type)

  if (!nameKind) {
    throw new Error('Solo se permiten PNG o JPG')
  }

  if (file.type && !mimeKind && file.type.toLowerCase() !== 'application/octet-stream') {
    throw new Error('Tipo de archivo no permitido')
  }

  if (mimeKind && mimeKind !== nameKind) {
    throw new Error('La extensión y el tipo no coinciden')
  }

  const bytes = new Uint8Array(await file.arrayBuffer())

  if (looksDangerous(bytes)) {
    throw new Error('El archivo contiene contenido no permitido')
  }

  const magicKind = getKindFromBytes(bytes)
  if (!magicKind) {
    throw new Error('La firma del archivo no es PNG o JPG')
  }

  if (magicKind !== nameKind) {
    throw new Error('El contenido no coincide con PNG o JPG')
  }

  if (magicKind === 'png' && !isValidPngStructure(bytes)) {
    throw new Error('PNG corrupto o no válido')
  }

  const mime = magicKind === 'png' ? 'image/png' : 'image/jpeg'
  const blob = new Blob([bytes], { type: mime })
  const image = await loadDecodedImage(blob)

  try {
    if (image.width < 1 || image.height < 1) {
      throw new Error('Imagen vacía')
    }

    if (image.width > MAX_IMAGE_EDGE || image.height > MAX_IMAGE_EDGE) {
      throw new Error('La imagen es demasiado grande')
    }

    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    const context = canvas.getContext('2d')

    if (!context) {
      throw new Error('No se pudo inspeccionar la imagen')
    }

    context.drawImage(image, 0, 0)

    const dataUrl = canvas.toDataURL(mime, 0.92)
    if (!dataUrl.startsWith(`data:${mime};base64,`)) {
      throw new Error('No se pudo sanitizar la imagen')
    }

    return dataUrl
  } finally {
    image.close?.()
  }
}
