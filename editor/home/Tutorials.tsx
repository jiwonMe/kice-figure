import { t } from '../../src/i18n/index'
import { useEffect } from 'react'
import { ArrowRight, Play } from 'lucide-react'
import { films } from '../../tutorials/science28/catalog.json'
import { clock, filmLink, galleryLink } from '../tutorial/links'

export function Tutorials() {
  useEffect(() => {
    if (location.hash === '#tutorials') document.getElementById('tutorials')?.scrollIntoView({ behavior: 'instant' })
  }, [])
  return (
    <section className="home-tutorials" id="tutorials" aria-labelledby="tutorials-title">
      <div className="tutorial-intro">
        <div>
          <span>{t('2028 수능 통합과학')}</span>
          <h2 id="tutorials-title">{t('영상으로 따라 그려 보세요.')}</h2>
        </div>
        <a className="home-primary" href={galleryLink()}>{t('실습 자료 보기 ')}<ArrowRight size={17} /></a>
      </div>
      <div className="tutorial-tray">
        {films.map(f => (
          <article key={f.number}>
            <a href={filmLink(f.number)} className="tutorial-cover" aria-label={t('{0}편 {1} 영상 보기', f.number, t(f.title))}>
              <img src={'/tutorial-assets/covers/' + f.number + '-small.webp'}
                width={752} height={423} loading="lazy" decoding="async" alt="" />
              <span><Play size={15} fill="currentColor" />{clock(f.seconds)}</span>
            </a>
            <div className="tutorial-caption">
              <h3><a href={filmLink(f.number)}>{t('{0}편 · {1}', f.number, t(f.title))}</a></h3>
              <a href={galleryLink(f.number)} aria-label={t('{0}편 실습 자료 {1}개', f.number, f.count)}>
                {t('도판 {0}개 ', f.count)}<ArrowRight size={15} />
              </a>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
