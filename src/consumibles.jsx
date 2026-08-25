import Main1 from './main1.jsx'
import './consumibles.css'

export const CONSUMIBLES_GRID_HEADERS = [
  'ID',
  'Consumible',
  'Fabricante',
  'Estado',
  'Stock',
  'N/P',
  'N/S',
  'Imagen',
]

export default function Consumibles({ onLogout, onBack }) {
  return (
    <Main1
      consumiblesMode
      customGridHeaders={CONSUMIBLES_GRID_HEADERS}
      hidePanel
      onLogout={onLogout}
      onBack={onBack}
    />
  )
}
