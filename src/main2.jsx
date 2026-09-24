import Main1 from './main1.jsx'

export default function Main2({
  onLogout,
  onOpenEntradas,
  onOpenPerfil,
  perfilMenuLabel,
  username = '',
}) {
  return (
    <Main1
      username={username}
      onLogout={onLogout}
      onOpenEntradas={onOpenEntradas}
      onOpenPerfil={onOpenPerfil}
      perfilMenuLabel={perfilMenuLabel}
      canEdit
      canAdd
      canRemove={false}
    />
  )
}
