import Main1 from './main1.jsx'

export default function Main2({ onLogout }) {
  return <Main1 onLogout={onLogout} canEdit={false} />
}
