import { useEffect, useState } from 'react'
import { Tape, Top } from './components/Chrome'
import { Loader } from './components/Loader'
import { useCatalog } from './data/catalog'
import { useUrl } from './lib/router'
import { Home } from './pages/Home'
import { Piece } from './pages/Piece'
import { Picks } from './pages/Picks'
import { Find, How, Saved } from './pages/Small'
import { Missing, Trouble } from './pages/Trouble'

export function App() {
  const { pathname } = useUrl(), { products, status } = useCatalog(), code = pathname.match(/^\/p\/(\d+)\/?$/)?.[1], p = code ? products.find((x) => x.code === code) : undefined
  const [stage, setStage] = useState(pathname !== '/')
  useEffect(() => { const f = () => setStage(true); addEventListener('stage-ready', f); return () => removeEventListener('stage-ready', f) }, [])
  const title = p?.name ?? { '/': '', '/picks': 'All picks', '/find': 'Find a code', '/saved': 'Saved', '/how': 'How we pick' }[pathname] ?? 'Not found'
  useEffect(() => { document.title = title ? `${title} | Hand Picked` : 'Hand Picked for a man like you' }, [title])
  const page = code ? (p ? <Piece piece={p} key={code} /> : status === 'error' ? <div className="page paper"><Trouble /></div> : status === 'ready' ? <Missing code={code} /> : <div className="page paper" />)
    : pathname === '/' ? <Home /> : pathname === '/picks' ? <Picks /> : pathname === '/find' ? <Find /> : pathname === '/saved' ? <Saved /> : pathname === '/how' ? <How /> : <Missing />
  return (
    <>
      <Top />
      <main id="main" tabIndex={-1}>{page}</main>
      <Tape />
      <div id="sweep" data-state="rest" aria-hidden><i className="sweep-silk lining" /><i className="sweep-wool wool" /></div>
      <Loader stage={stage} />
    </>
  )
}
