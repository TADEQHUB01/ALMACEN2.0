const createCatalogApi = (paths) => {
  const parseResponse = async (response) => {
    const payload = await response.json().catch(() => null)
    if (!response.ok) {
      const message = payload?.error || 'No se pudo hablar con la base de datos'
      throw new Error(message)
    }
    return payload
  }

  const request = async (extra, options) => {
    let lastError = new Error('No se pudo hablar con la base de datos')

    for (const base of paths) {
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

  return {
    fetchRows: (extra = '') => request(extra, { method: 'GET' }),
    saveRows: (rows) =>
      request('', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(rows),
      }),
    deleteRow: (rowId) => request(String(rowId), { method: 'DELETE' }),
  }
}

const componentesApi = createCatalogApi([
  '/api/componentes',
  'http://127.0.0.1:5001/api/componentes',
])

const consumiblesApi = createCatalogApi([
  '/api/consumibles',
  'http://127.0.0.1:5001/api/consumibles',
])

export const fetchComponentes = () => componentesApi.fetchRows()
export const saveComponentes = (rows) => componentesApi.saveRows(rows)
export const deleteComponente = (rowId) => componentesApi.deleteRow(rowId)

export const fetchConsumibles = () => consumiblesApi.fetchRows()
export const saveConsumibles = (rows) => consumiblesApi.saveRows(rows)
export const deleteConsumible = (rowId) => consumiblesApi.deleteRow(rowId)

const stockApi = createCatalogApi(['/api/stock', 'http://127.0.0.1:5001/api/stock'])

export const fetchStock = (tipo) => {
  const kind = String(tipo ?? '').trim().toLowerCase()
  if (kind === 'consumibles' || kind === 'consumible') return stockApi.fetchRows('consumibles')
  if (kind === 'piezas' || kind === 'pieza') return stockApi.fetchRows('piezas')
  return stockApi.fetchRows()
}

export const saveStockPiezas = (rows) => stockApi.saveRows('piezas', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(rows),
})

export const saveStockConsumibles = (rows) => stockApi.saveRows('consumibles', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(rows),
})
