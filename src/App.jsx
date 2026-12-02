import { useEffect, useState } from 'react'
import Home from './pages/Home.jsx'
import Setup from './pages/Setup.jsx'
import Run from './pages/Run.jsx'
import Result from './pages/Result.jsx'
import { ToastHost } from './components/ui.jsx'

// 주소 뒤 #/... 로 화면을 나눈다. 새로고침해도 보던 화면으로 돌아온다.
function parse() {
  const h = window.location.hash.replace(/^#\/?/, '')
  const [page, id] = h.split('/')
  return { page: page || 'home', id }
}

export function go(path) {
  window.location.hash = path
}

export default function App() {
  const [route, setRoute] = useState(parse)
  useEffect(() => {
    const on = () => {
      setRoute(parse())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])

  let page = <Home />
  if (route.page === 'setup' && route.id) page = <Setup key={route.id} id={route.id} />
  if (route.page === 'run' && route.id) page = <Run key={route.id} id={route.id} />
  if (route.page === 'result' && route.id) page = <Result key={route.id} id={route.id} />
  return (
    <>
      {page}
      <ToastHost />
    </>
  )
}
