const parseResponse = async (response) => {
  const payload = await response.json().catch(() => null)
  if (!response.ok) {
    const message = payload?.error || 'No se pudo hablar con la base de datos'
    throw new Error(message)
  }
  return payload
}

const request = async (options) => {
  const paths = ['/api/entradas_salidas', 'http://127.0.0.1:5001/api/entradas_salidas']
  let lastError = new Error('No se pudo hablar con la base de datos')

  for (const base of paths) {
    try {
      const response = await fetch(base, options)
      return await parseResponse(response)
    } catch (error) {
      lastError = error instanceof Error ? error : lastError
    }
  }

  throw lastError
}

export const fetchEntradas = () => request({ method: 'GET' })

export const saveEntradas = (rows) =>
  request({
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(rows),
  })
