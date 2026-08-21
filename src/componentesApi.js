const API_URL = 'http://127.0.0.1:5001/api/componentes'

const parseResponse = async (response) => {
  const payload = await response.json().catch(() => null)
  if (!response.ok) {
    const message = payload?.error || 'No se pudo hablar con la base de datos'
    throw new Error(message)
  }
  return payload
}

export const fetchComponentes = async () => {
  const response = await fetch(API_URL)
  return parseResponse(response)
}

export const saveComponentes = async (rows) => {
  const response = await fetch(API_URL, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(rows),
  })
  return parseResponse(response)
}

export const deleteComponente = async (rowId) => {
  const response = await fetch(`${API_URL}/${rowId}`, { method: 'DELETE' })
  return parseResponse(response)
}
