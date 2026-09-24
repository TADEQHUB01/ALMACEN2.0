import { useState } from 'react'
import Main1 from './main1.jsx'
import './consumibles.css'
import {
  DEFAULT_ESTADO_CONSUMIBLE,
  ESTADOS_CONSUMIBLES,
  getEstadoConsumibleClass,
} from './estadosConsumibles.js'

export const STOCK_CONSUMIBLES_HEADERS = [
  'ID',
  'Consumible',
  'Fabricante',
  'Estado',
  'Valor',
  'Stock',
  'Fecha de Cad',
  'Serie',
  'Imagen',
]

export default function Stock({
  onLogout,
  onBack,
  onOpenEntradas,
  onOpenOrdenes,
  onOpenPerfil,
  perfilMenuLabel,
  username = '',
}) {
  const [apiKey, setApiKey] = useState('Piezas')
  const isConsumibles = apiKey === 'Consumibles'

  return (
    <Main1
      key={apiKey}
      username={username}
      onLogout={onLogout}
      onBack={onBack}
      onOpenEntradas={onOpenEntradas}
      onOpenOrdenes={onOpenOrdenes}
      onOpenPerfil={onOpenPerfil}
      perfilMenuLabel={perfilMenuLabel}
      hidePanel
      inventoryValue
      editCostoOnly
      consumiblesMode={isConsumibles}
      customGridHeaders={isConsumibles ? STOCK_CONSUMIBLES_HEADERS : null}
      estadosCatalog={isConsumibles ? ESTADOS_CONSUMIBLES : null}
      defaultEstadoCatalog={isConsumibles ? DEFAULT_ESTADO_CONSUMIBLE : null}
      estadoClassResolver={isConsumibles ? getEstadoConsumibleClass : null}
      stockCatalog={apiKey}
      onStockCatalogChange={setApiKey}
    />
  )
}
