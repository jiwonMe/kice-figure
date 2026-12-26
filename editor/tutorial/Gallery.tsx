import { t } from '../../src/i18n/index'
import { ArrowDown, ArrowRight, Play } from 'lucide-react'
import { assets, boards, type Film } from './course'
import { boardLink, filmLink } from './links'
import { Parts } from './shared'

export default function Gallery({ film }: { film?: Film }) {
  const list = film ? boards.filter(b => b.part === film.number) : boards
  return (
    <>
      <div className="gallery-head learn-heading">
        <div>
          <div className="eyebrow">{t('2028 수능 통합과학')}</div>
          <h1>{t('실습 자료')}</h1>
          <p>{t('도판을 고르면 조작 순서와 입력값을 볼 수 있습니다. 원문을 보며 새로 그리거나 완성본을 직접 편집해 보세요.')}</p>
        </div>
        <a href="#downloads" className="control pill">{t('자료 내려받기 ')}<ArrowDown /></a>
      </div>
      <div className="gallery-filters pair">
        <Parts selected={film} practice />
        <span>{t('도판 {0}개', list.length)}</span>
      </div>
      <div className="board-tray">
        {list.map((b, i) => (
          <article key={b.id}>
            <a href={boardLink(b.id)} className="gallery-tile">
              <div className={'board-preview tint-' + (i % 6)}>
                <img src={assets + 'thumbs/' + b.id + '.webp'} alt="" decoding="async" loading="lazy" />
              </div>
              <div className="pair"><span>{b.label}</span><small>{t('{0}단계', b.length)}</small></div>
              <h2>{b.title}<ArrowRight /></h2>
            </a>
            <a className="watch-at" href={filmLink(b.part, b.at)} aria-label={t('{0} 영상 보기', b.label)}>
              <Play size={12} fill="currentColor" />{t('{0}편 ', b.part)}<time>{b.time}</time>
            </a>
          </article>
        ))}
      </div>
    </>
  )
}
