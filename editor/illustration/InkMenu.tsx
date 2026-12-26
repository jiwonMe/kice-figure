import { t } from '../../src/i18n/index'
import {
  ArrowDownToLine,
  ArrowUpToLine,
  CopyPlus,
  EyeOff,
  Lock,
  Pencil,
  Trash2,
  AlignHorizontalJustifyCenter,
  AlignVerticalJustifyCenter,
} from 'lucide-react'
import type { Ink } from './useInk'
import { bendNote } from '../../src/illustration/bitmap-edit'
import { useEffect, useRef } from 'react'
export function InkMenu({ s, at, close }: { s: Ink; at: { x: number; y: number }; close: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const leave = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) close()
    }
    window.addEventListener('pointerdown', leave, true)
    return () => window.removeEventListener('pointerdown', leave, true)
  }, [close])
  const m = s.m!,
    n = s.current
  const bend = n && ['arrow', 'leader', 'line'].includes(n.kind)
  function run(fn: () => void) {
    close()
    fn()
  }
  return (
    <div
      className="art-menu"
      role="menu"
      aria-label={t('주석 메뉴')}
      ref={ref}
      style={{
        left: Math.max(4, at.x),
        top: Math.max(4, at.y),
      }}
    >
      {n && 'text' in n && (
        <button onClick={() => run(() => s.edit(s.ids[0]))}>
          <Pencil />
          {t('글자 편집')}<kbd aria-hidden="true">↵</kbd>
        </button>
      )}
      {bend && (
        <>
          {(['straight', 'elbow', 'curve'] as const).map((kind, i) => (
            <button key={kind} onClick={() => run(() => s.apply((q) => bendNote(m, q, kind)))}>
              <svg viewBox="0 0 16 16">
                <path d={['M1 13L15 3', 'M1 13L8 3H15', 'M1 13Q4 2 15 3'][i]} fill="none" stroke="currentColor" />
              </svg>
              {[t('직선'), t('꺾은선'), t('곡선')][i]}
            </button>
          ))}
        </>
      )}
      {s.free.length > 1 && (
        <>
          <button onClick={() => run(() => s.align('x'))}>
            <AlignHorizontalJustifyCenter />
            {t('세로로 맞춤')}
          </button>
          <button onClick={() => run(() => s.align('y'))}>
            <AlignVerticalJustifyCenter />
            {t('가로로 맞춤')}
          </button>
        </>
      )}
      <hr />
      <button onClick={() => run(() => s.duplicate())}>
        <CopyPlus />
        {t('복제')}<kbd aria-hidden="true">⌘ D</kbd>
      </button>
      <button onClick={() => run(() => s.order(true))}>
        <ArrowUpToLine />{t('맨 앞으로')}
      </button>
      <button onClick={() => run(() => s.order(false))}>
        <ArrowDownToLine />{t('맨 뒤로')}
      </button>
      <button onClick={() => run(() => s.apply((q) => ({ ...q, hidden: true })))}>
        <EyeOff />
        {t('숨기기')}
      </button>
      <button onClick={() => run(() => s.apply((q) => ({ ...q, locked: true })))}>
        <Lock />
        {t('잠그기')}
      </button>
      <hr />
      <button className="art-danger" onClick={() => run(() => s.remove())}>
        <Trash2 />
        {t('삭제')}<kbd aria-hidden="true">⌫</kbd>
      </button>
    </div>
  )
}
