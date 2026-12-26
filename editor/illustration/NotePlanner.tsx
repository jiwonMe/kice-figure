import { t } from '../../src/i18n/index'
import { CheckBox } from '@/components/ui/check'
import { useState } from 'react'
import { ArrowLeft, Check, ChevronRight, Settings2, Sparkles } from 'lucide-react'
import { isHyperwar } from '../../src/assistant/territories'
import { noteRequest, noteSuggestions } from '../../src/illustration/note-draft'
import { plateLabel, plateLabels, type Size } from '../../src/illustration/bitmap-edit'
import type { BitmapPlateMark as Plate, PlateNote } from '../../src/illustration/bitmap-types'
import { modelName } from '../ai/connection'
import { accountStatus, complete } from '../ai/transport'
import { ConnectionDialog } from '../ai/ConnectionDialog'
import type { Art } from './useArtSource'
import type { Ink } from './useInk'
import { imageCanvas } from './media'
import { toolGlyph } from './InkTools'
import './note-planner.css'

type Proposal = { base: Plate; items: PlateNote[]; included: boolean[]; skipped: number }
export function useNotePlanner(s: Ink, a: Art, page: Size) {
  const [request, type] = useState('')
  const [original, compare] = useState(false)
  const [draft, setDraft] = useState<Proposal>()
  const m = s.m
  const proposal = draft?.base === m ? draft : undefined
  const selected = proposal?.items.filter((_, i) => proposal.included[i]) ?? []
  function open() {
    compare(false)
    s.activate('select')
    s.select([])
    s.left('notes')
    a.warn('')
  }
  function back() {
    setDraft(undefined)
    a.warn('')
    s.panel('layers')
  }
  function toggle(i: number) {
    compare(false)
    if (proposal) setDraft({ ...proposal, included: proposal.included.map((v, j) => (j === i ? !v : v)) })
  }
  function accept() {
    if (!m || !proposal || !selected.length) return
    s.change(
      { ...m, notes: [...m.notes, ...selected] },
      selected.map((_, i) => m.notes.length + i),
    )
    back()
    s.activate('select')
    a.notify(t('주석 {0}개를 추가했습니다. 손잡이를 끌거나 글자를 더블클릭해 다듬으세요.', selected.length))
  }
  function generate() {
    const ai = a.connection.ai
    if (!m || !ai.configured || !request.trim() || proposal) return
    return a.run(t('그림에서 주석을 붙일 곳을 찾는 중'), async (signal) => {
      if (ai.channel === 'chatgpt') {
        const status = await accountStatus(undefined, signal)
        if (!status.imageNotes)
          throw Error(t('AI 주석을 지원하는 새 연결 프로그램이 필요합니다. 도판 AI 연결 설정에서 업데이트하세요.'))
      }
      const { canvas, ctx } = await imageCanvas(m.url, 1152)
      ctx.globalCompositeOperation = 'destination-over'
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      const url = canvas.toDataURL('image/jpeg', 0.92)
      const input = noteRequest(m, url, request)
      signal.throwIfAborted()
      const answer = await complete(ai, input, () => {}, signal)
      signal.throwIfAborted()
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height)
      const { notes, skipped } = noteSuggestions(m, page, answer.text, pixels, s.snap)
      if (!notes.length) {
        a.notify(
          skipped
            ? t('도판에 맞는 주석을 찾지 못했습니다. 기존 그림을 유지했습니다.')
            : t('추가로 표시할 지점이 없습니다. 대상을 더 구체적으로 적어 보세요.'),
        )
        return
      }
      setDraft({ base: m, items: notes, included: notes.map(() => true), skipped })
      s.section('canvas')
    })
  }
  return { original, compare, request, type, proposal, selected, open, back, toggle, generate, accept }
}
type Planner = ReturnType<typeof useNotePlanner>
const presets = [
  [t('기호 A·B·C'), t('주요 부분 세 곳을 왼쪽부터 A, B, C로 표시하고 지시선을 연결해 줘.')],
  [t('명칭 표시'), t('그림에서 명확히 식별되는 주요 부분 세 곳에 짧은 한글 명칭과 지시선을 달아 줘.')],
  [t('보조선'), t('그림에서 주요 대상의 위치와 높이를 비교할 수 있도록 기준이 되는 수평·수직 점선을 넣어 줘.')],
] as const
export function NotePlanner({ a, p }: { a: Art; p: Planner }) {
  const [settings, show] = useState(false)
  const ai = a.connection.ai
  const draft = p.proposal
  const model = ai.configured ? modelName(ai) : t('도판 AI 연결')
  const host = ai.channel === 'chatgpt' ? 'ChatGPT' : new URL(ai.base).hostname
  return (
    <div className="art-stack note-planner">
      <header className="art-heading">
        <button onClick={p.back} aria-label={t('주석 초안 닫기')} data-ui-hint="" aria-description={t('레이어로 돌아가기')}>
          <ArrowLeft />
        </button>
        <h3>
          <Sparkles />
          {t('AI 주석 초안')}
        </h3>
      </header>
      {draft ? (
        <>
          <b role="status">{t('주석 {0}개 제안', draft.items.length)}</b>
          <p>{t('넣을 항목을 선택하세요. 지시선이 정확한 지점을 향하는지 확인하세요.')}</p>
          <div className="note-suggestions">
            {draft.items.map((n, i) => {
              const Icon = toolGlyph(n.kind)
              return (
                <label key={i} data-keep={draft.included[i]}>
                  <CheckBox
                    aria-label={t('{0} 제안 {1}', plateLabel(n), (i + 1))}
                    checked={draft.included[i]}
                    onCheckedChange={() => p.toggle(i)}
                  />
                  <Icon />
                  <span>
                    {plateLabel(n)}
                    {'text' in n && n.text && <small>{plateLabels[n.kind]}</small>}
                  </span>
                </label>
              )
            })}
          </div>
          {!!draft.skipped && <small>{t('중복되거나 사용할 수 없는 주석 {0}개는 제외했습니다.', draft.skipped)}</small>}
          <button className="art-primary" disabled={!p.selected.length} onClick={p.accept}>
            <Check />
            {t('선택한 주석 {0}개 넣기', p.selected.length)}
          </button>
          <button className="art-subtle" onClick={p.back}>
            {t('초안 버리기')}
          </button>
          <small>{t('삽화에 넣은 뒤에도 위치와 문구를 바꿀 수 있습니다. 한 번에 실행 취소할 수 있습니다.')}</small>
        </>
      ) : (
        <>
          <button className="art-server" aria-label={t('주석용 도판 AI 연결 설정')} onClick={() => show(true)}>
            <Settings2 />
            <span>
              <b>{model}</b>
              <small>{ai.configured ? host : t('이미지를 읽을 수 있는 모델을 연결하세요')}</small>
            </span>
            <ChevronRight />
          </button>
          <label className="art-prompt">
            {t('표시할 내용')}
            <textarea
              aria-label={t('AI 주석 요청')}
              rows={5}
              maxLength={1500}
              placeholder={t('예) 수레의 왼쪽 바퀴와 오른쪽 바퀴에 A, B를 표시해 줘.')}
              value={p.request}
              onChange={(e) => p.type(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !e.nativeEvent.isComposing) {
                  e.preventDefault()
                  void p.generate()
                }
              }}
            />
          </label>
          <div className="art-pills">
            {a.style === 'territory' && (
              <>
                <button
                  onClick={() =>
                    p.type(
                      t('가장 넓은 두 육지 영역의 안쪽에 옅은 쪽은 (가), 진한 쪽은 (나)로 표시해 줘. 지시선을 쓰지 말고 해안과 경계선을 피해서 배치해 줘.'),
                    )
                  }
                >
                  {t('영역 (가)·(나)')}
                </button>
                {isHyperwar(a.prompt) && (
                  <button
                    onClick={() =>
                      p.type(
                        t('가상 지도야. 북서쪽 옅은 영역에는 핀란드 제국, 중앙의 진한 영역에는 한국 제국을 지시선 없이 표시해 줘.'),
                      )
                    }
                  >
                    {t('두 제국 이름')}
                  </button>
                )}
              </>
            )}
            {presets.map(([title, task]) => (
              <button key={title} onClick={() => p.type(task)}>
                {title}
              </button>
            ))}
          </div>
          <button
            className="art-primary art-generate"
            disabled={!!ai.loading || !!a.progress || (ai.configured && !p.request.trim())}
            onClick={() => (ai.configured ? void p.generate() : show(true))}
          >
            <Sparkles />
            {ai.configured ? t('주석 제안받기') : t('도판 AI 연결하기')}
          </button>
          <p>{t('그림은 그대로 두고 편집 가능한 지시선과 글자, 보조선을 제안합니다.')}</p>
          <small>
            {t('{0}에 축소한 그림과 요청, 표시 중인 주석 문구 전송 · 이미지 판독 1회', ai.configured ? host : t('도판 AI'))}
          </small>
        </>
      )}
      {settings && <ConnectionDialog value={ai} close={() => show(false)} saved={() => show(false)} />}
    </div>
  )
}
