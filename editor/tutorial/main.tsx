import { t } from '../../src/i18n/index'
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
const title = board?.title ?? (practice ? t('실습 자료') : t('{0}편 · {1}', film.number, film.title))
document.title = t('{0} · 2028 통합과학 · Figure Studio', title)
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
