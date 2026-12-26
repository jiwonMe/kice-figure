import { t } from '../../src/i18n/index'
import { CheckBox } from '@/components/ui/check'
import {
  ArrowUpRight,
  ArrowLeftRight,
  MousePointer2,
  Hand,
  Circle,
  CircleDot,
  Square,
  Type,
  Minus,
  Focus,
  Eye,
  EyeOff,
  Lock,
  Unlock,
  PanelRightOpen,
  CornerUpRight,
} from 'lucide-react'
import type { Ink, Tool } from './useInk'
import { plateLabel } from '../../src/illustration/bitmap-edit'
import { sequences } from './useInk'

const options = [
  ['select', t('선택'), 'V', MousePointer2, t('주석을 끌어 이동 · Shift 또는 Ctrl/⌘로 여러 개 선택 · Alt로 복제')],
  ['hand', t('화면 이동'), 'H', Hand, t('드래그해 화면 이동 · 휠로 확대')],
  ['leader', t('지시선'), 'L', CornerUpRight, t('가리킬 곳에서 글자 자리까지 드래그 · 우클릭으로 마치기')],
  ['label', t('글자'), 'T', Type, t('글자를 넣을 곳을 클릭 · Shift + Enter로 줄 바꿈')],
  ['line', t('보조선'), 'G', Minus, t('두 점을 드래그해 점선 그리기 · Shift로 각도 고정')],
  ['arrow', t('화살표'), 'A', ArrowUpRight, t('화살표가 향할 쪽으로 드래그 · Shift로 각도 고정')],
  ['dimension', t('치수선'), 'D', ArrowLeftRight, t('두 지점을 드래그한 뒤 가운데 손잡이로 간격 조절')],
  ['point', t('점'), 'P', CircleDot, t('표시할 위치를 클릭 · Ctrl/⌘로 자동 맞춤 해제')],
  ['ellipse', t('원형 강조틀'), 'O', Circle, t('영역을 드래그 · Shift로 원 그리기')],
  ['box', t('사각 강조틀'), 'R', Square, t('영역을 드래그 · Shift로 정사각형 그리기')],
] as const
export const toolKey = (k: string) => options.find((q) => q[2].toLowerCase() === k)?.[0]
export const toolGlyph = (key: Tool) => options.find((q) => q[0] === key)![3]
export function InkToolbar({ s }: { s: Ink }) {
  const selected = options.find((o) => o[0] === s.tool)
  return (
    <>
      <div className="ink-toolbar" role="toolbar" aria-label={t('주석 도구')}>
        {options.map(([key, name, k, Icon, hint]) => (
          <button
            key={key}
            aria-label={t('{0} 도구', name)}
            aria-pressed={s.tool === key}
            data-ui-hint="" aria-description={name + ' (' + k + ') · ' + hint}
            onClick={() => s.activate(key)}
          >
            <Icon />
          </button>
        ))}
      </div>
      <div className="ink-context">
        <small>{selected?.[4]}</small>
        <button data-ui-hint="" aria-label={t('주석 속성')} onClick={() => s.section('right')}>
          <PanelRightOpen />
        </button>
      </div>
    </>
  )
}
export function InkList({ s }: { s: Ink }) {
  const m = s.m!
  return (
    <div className="art-stack ink-list">
      <header className="art-heading">
        <b>{t('주석')}</b>
        <small>{m.notes.length}</small>
        <button
          data-ui-hint="" aria-description={t('편집 가능한 주석 모두 선택')}
          onClick={() => s.select(m.notes.flatMap((n, i) => (!n.hidden && !n.locked ? [i] : [])))}
        >
          {t('전체 선택')}
        </button>
      </header>
      {!m.notes.length && <p>{t('아래 도구에서 지시선을 선택하고, 가리킬 곳에서 글자 위치까지 끌어 보세요.')}</p>}
      <div className="ink-items">
        {m.notes
          .map((n, i) => {
            const Icon = toolGlyph(n.kind),
              selected = s.ids.includes(i)
            const select = (add: boolean) => {
              s.select(add ? (selected ? s.ids.filter((q) => q !== i) : [...s.ids, i]) : [i])
              s.activate('select')
            }
            return (
              <div key={i} data-active={selected} data-muted={!!n.hidden}>
                <button
                  className="ink-entry"
                  onPointerDown={(e) => {
                    if (e.ctrlKey && e.button === 0) select(true)
                  }}
                  onContextMenu={(e) => {
                    if (e.ctrlKey) e.preventDefault()
                  }}
                  onClick={(e) => {
                    if (!e.ctrlKey || !e.detail) select(e.shiftKey || e.metaKey || e.ctrlKey)
                  }}
                  onDoubleClick={() => {
                    if (!n.locked && !n.hidden && 'text' in n) s.edit(i)
                  }}
                >
                  <Icon />
                  <span>{plateLabel(n)}</span>
                </button>
                <button
                  data-ui-hint="" aria-label={n.locked ? t('주석 잠금 해제') : t('주석 잠그기')}
                  aria-pressed={!!n.locked}
                  onClick={() => s.apply((v) => ({ ...v, locked: !n.locked }), [i])}
                >
                  {n.locked ? <Lock /> : <Unlock />}
                </button>
                <button
                  data-ui-hint="" aria-label={n.hidden ? t('주석 표시') : t('주석 숨기기')}
                  aria-pressed={!!n.hidden}
                  onClick={() => s.apply((v) => ({ ...v, hidden: !n.hidden }), [i])}
                >
                  {n.hidden ? <EyeOff /> : <Eye />}
                </button>
              </div>
            )
          })
          .reverse()}
      </div>
      <hr />
      <div className="art-heading">
        <b>{t('그림')}</b>
        <small>{t('비트맵')}</small>
      </div>
      <button
        className="ink-preview"
        aria-label={t('삽화 배경 선택')}
        onClick={() => {
          s.select([])
          s.activate('select')
        }}
      >
        <img src={m.url} alt="" />
        <span>
          {m.name || t('삽화 원본')}
          <small>
            {Math.round(m.width)} × {Math.round(m.height)}
          </small>
        </span>
      </button>
    </div>
  )
}
export function InkOptions({ s }: { s: Ink }) {
  return (
    <div className="art-stack ink-options">
      <b>{t('연속 기호')}</b>
      <div className="art-pills">
        {Object.keys(sequences).map((k) => (
          <button key={k} aria-pressed={s.sequence === k} onClick={() => s.series(k)}>
            {k === '가' ? t('(가)') : k}
          </button>
        ))}
      </div>
      <label className="art-switch">
        <CheckBox checked={s.repeat} onCheckedChange={s.keep} />
        {t('그린 뒤 도구 유지')}
      </label>
      <label className="art-switch" data-ui-hint={t('Ctrl/⌘를 누른 채 그리면 잠시 끕니다.')}>
        <CheckBox checked={s.snap} onCheckedChange={s.magnet} />
        <Focus />
        {t('가까운 윤곽에 맞춤')}
      </label>
    </div>
  )
}
