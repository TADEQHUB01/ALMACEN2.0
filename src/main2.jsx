import Main1 from './main1.jsx'

export default function Main2({ onLogout, onOpenEntradas }) {
  return (
    <Main1
      onLogout={onLogout}
      onOpenEntradas={onOpenEntradas}
      canEdit
      restrictedEdit
      canAdd={false}
      canRemove={false}
    />
  )
}
