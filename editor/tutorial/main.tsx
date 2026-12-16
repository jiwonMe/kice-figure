import { createRoot } from 'react-dom/client'
import { lazy, Suspense } from 'react'
import { boards, films } from './course'
import { Footer, Header, Pending } from './shared'
import '../home/home.css'
import './style.css'

const Video = lazy(() => import('./Video'))
const Practice = lazy(() => import('./Practice'))
const Gallery = lazy(() => import('./Gallery'))
const query = new URLSearchParams(location.search)
const practice = location.pathname.replace(/\/$/, '') === '/tutorial/practice'
const board = practice ? boards.find(b => b.id === query.get('board')) : undefined
const selected = films.find(f => f.number === (board?.part ?? Number(query.get('part'))))
const film = selected ?? films[0]
const title = board?.title ?? (practice ? '실습 자료' : film.number + '편 · ' + film.title)
document.title = title + ' · 2028 통합과학 · Figure Studio'
document.querySelector('link[rel=canonical]')?.setAttribute('href', 'https://www.kiceditor.com' + location.pathname)

createRoot(document.getElementById('root')!).render(
  <div className="learn">
    <Header practice={practice} part={selected?.number ?? (practice ? undefined : 1)} />
    <main>
      <Suspense fallback={<Pending />}>
        {board ? <Practice board={board} /> : practice ? <Gallery film={selected} />
          : <Video film={film} initialTime={Number(query.get('t'))} />}
      </Suspense>
    </main>
    <Footer />
  </div>
)
