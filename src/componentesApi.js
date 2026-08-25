const API_PATHS = ['/api/componentes', 'http://127.0.0.1:5001/api/componentes']

const parseResponse = async(response) => {
    const payload = await response.json().catch(() => null)
    if (!response.ok) {
        const message = payload ? .error || 'No se pudo hablar con la base de datos'
        throw new Error(message)
    }
    return payload
}

const request = async(extra, options) => {
    let lastError = new Error('No se pudo hablar con la base de datos')

    for (const base of API_PATHS) {
        const url = extra ? `${base.replace(/\/$/, '')}/${extra}` : base
        try {
            const response = await fetch(url, options)
            return await parseResponse(response)
        } catch (error) {
            lastError = error instanceof Error ? error : lastError
        }
    }

    throw lastError
}

export const fetchComponentes = async() => request('', { method: 'GET' })

export const saveComponentes = async(rows) =>
    request('', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(rows),
    })

export const deleteComponente = async(rowId) => request(String(rowId), { method: 'DELETE' })