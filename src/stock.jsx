import Main1 from './main1.jsx'

export default function Stock({ onLogout, onBack }) {
  return (
    <Main1
      onLogout={onLogout}
      onBack={onBack}
      hidePanel
      inventoryValue
      editCostoOnly
    />
  )
}
