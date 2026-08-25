import { useState } from 'react'
import Login from './Login.jsx'
import Main1 from './main1.jsx'
import Main2 from './main2.jsx'
import Main3 from './main3.jsx'
import Stock from './stock.jsx'
import Ordenes from './ordenes.jsx'
import Entradas from './entradas.jsx'
import Consumibles from './consumibles.jsx'
import Aeronaves from './Aeronaves.jsx'

function App() {
  const [page, setPage] = useState(null)

  if (!page) {
    return <Login onLogin={setPage} />
  }

  if (page === 'main1') {
    return (
      <Main1
        onLogout={() => setPage(null)}
        onOpenEntradas={() => setPage('entradas')}
        onOpenConsumibles={() => setPage('consumibles')}
        onOpenAeronaves={() => setPage('aeronaves')}
      />
    )
  }

  if (page === 'consumibles') {
    return (
      <Consumibles
        onLogout={() => setPage(null)}
        onBack={() => setPage('main1')}
        onOpenAeronaves={() => setPage('aeronaves')}
      />
    )
  }

  if (page === 'aeronaves') {
    return (
      <Aeronaves
        onLogout={() => setPage(null)}
        onBack={() => setPage('main1')}
      />
    )
  }

  if (page === 'main2') {
    return <Main2 onLogout={() => setPage(null)} onOpenEntradas={() => setPage('entradas')} />
  }

  if (page === 'main3') {
    return (
      <Main3
        onLogout={() => setPage(null)}
        onOpenStock={() => setPage('stock')}
        onOpenOrdenes={() => setPage('ordenes')}
      />
    )
  }

  if (page === 'stock') {
    return (
      <Stock
        onLogout={() => setPage(null)}
        onBack={() => setPage('main3')}
      />
    )
  }

  if (page === 'ordenes') {
    return (
      <Ordenes
        onLogout={() => setPage(null)}
        onBack={() => setPage('main3')}
        onOpenStock={() => setPage('stock')}
      />
    )
  }

  if (page === 'entradas') {
    return (
      <Entradas
        onLogout={() => setPage(null)}
        onBack={() => setPage('main1')}
      />
    )
  }

  return <Login onLogin={setPage} />
}

export default App
