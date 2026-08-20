import { useState } from 'react'
import Login from './Login.jsx'
import Main1 from './main1.jsx'
import Main2 from './main2.jsx'

function App() {
  const [page, setPage] = useState(null)

  if (!page) {
    return <Login onLogin={setPage} />
  }

  if (page === 'main1') {
    return <Main1 onLogout={() => setPage(null)} />
  }

  if (page === 'main2') {
    return <Main2 onLogout={() => setPage(null)} />
  }

  return <Login onLogin={setPage} />
}

export default App
