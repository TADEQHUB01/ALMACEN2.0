import Main1 from './main1.jsx'
import './consumibles.css'
import {
  DEFAULT_ESTADO_CONSUMIBLE,
  ESTADOS_CONSUMIBLES,
  getEstadoConsumibleClass,
} from './estadosConsumibles.js'

const DATE_FORMAT = 'dd/MM/yy'

export const CONSUMIBLES_GRID_HEADERS = [
  'ID',
  'Consumible',
  'Fabricante',
  'Estado',
  'Stock',
  'Fecha de Cad',
  'Serie',
  'Imagen',
]

export default function Consumibles({
  onLogout,
  onBack,
  onOpenAeronaves,
  onOpenPerfil,
  perfilMenuLabel,
  username = '',
}) {
  return (
    <Main1
      username={username}
      consumiblesMode
      customGridHeaders={CONSUMIBLES_GRID_HEADERS}
      estadosCatalog={ESTADOS_CONSUMIBLES}
      defaultEstadoCatalog={DEFAULT_ESTADO_CONSUMIBLE}
      estadoClassResolver={getEstadoConsumibleClass}
      hidePanel
      onLogout={onLogout}
      onBack={onBack}
      onOpenAeronaves={onOpenAeronaves}
      onOpenPerfil={onOpenPerfil}
      perfilMenuLabel={perfilMenuLabel}
    />
  )
}
