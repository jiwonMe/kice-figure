import { Slider } from '@/components/ui/slider'
import { CheckBox } from '@/components/ui/check'
import { hyperwarId } from '../../src/assistant/territories'
import { SearchSelect } from '@/components/ui/search-select'
import { useIllustrations } from '../illustration/IllustrationProvider'
import { ImageUp, Triangle, Sigma, MoveUpRight } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  ArrowUp,
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  CopyPlus,
  GalleryHorizontalEnd,
  History,
  Images,
  Layers,
  ListFilter,
  LoaderCircle,
  Maximize2,
  Minimize2,
  PanelRightClose,
  Pin,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trash2,
  X,
  WandSparkles,
  Mountain,
  ChartSpline,
  Orbit,
} from 'lucide-react'
import { caption as examCaption, type Entry } from '../assets/library-data'
import { modelName } from './connection'
import { UsageLink } from './ConnectionDialog'
import { LocalFix } from './LocalFix'
import { SearchTerms } from './SearchTerms'
import { searchReferences, type Source } from './sources'
import type { Assistant, Status } from './useAssistant'
import { SelectionReference, AttachmentButton, Attachments } from './Attachments'
import './assistant.css'

const caption = (row: Entry) => examCaption(row) + ' · ' + (row.id.match(/F0*(\d+)$/)?.[1] ?? '1') + '번 그림'
type Run = NonNullable<Assistant['job']>
const steps: Record<Status, string> = {
  search: '관련 기출을 찾고 있어요',
  snapshot: '도판을 이미지로 변환 중',
  compose: '변경안을 그리고 있어요',
  review: '이미지를 보고 다듬는 중',
  repair: '오류를 고치는 중',
  validate: '도형과 좌표를 검사하는 중',
  render: '도판을 다시 그리는 중',
  finished: '작업 완료',
  stopped: '작업 중지',
  error: '작업을 완료하지 못했습니다',
}
const label = (job: Run) => steps[job.step] + (job.step === 'review' ? ' · ' + job.review + '/' + job.reviews : '')
function Action({
  children,
  onClick,
  name,
  disabled = false,
}: {
  children: ReactNode
  onClick: () => void
  name: string
  disabled?: boolean
}) {
  return (
    <button className="ai-icon" data-ui-hint="" aria-label={name} onClick={onClick} disabled={disabled}>
      {children}
    </button>
  )
}
function prompt(ai: Assistant, text: string) {
  ai.type(text)
  const el = ai.textRef.current
  requestAnimationFrame(() => {
    el?.focus()
    el?.setSelectionRange(text.length, text.length)
  })
}
const samples = [
  {
    Icon: Layers,
    topic: '렌즈와 광선 비교',
    text: '초점 거리가 10 cm인 볼록 렌즈 왼쪽 25 cm에 물체를 놓고 (가)는 장치만, (나)는 상과 광선까지 그려 줘. 물체 거리는 하나의 슬라이더로 두 그림을 함께 바꿀 수 있게 해 줘.',
  },
  {
    Icon: Orbit,
    topic: '포물선 운동',
    text: '포물선 운동을 점선으로 그려 줘. 최고점과 착지점에 A, B를 쓰고, 처음 속도를 화살표로 표시해 줘.',
  },
  {
    Icon: Mountain,
    topic: '단층과 지층',
    text: '지층 세 개를 서로 다른 무늬로 채우고 오른쪽 지괴가 아래로 어긋난 정단층을 표시해 줘.',
  },
  {
    Icon: ChartSpline,
    topic: '시간과 농도',
    text: '시간에 따른 농도 그래프를 그려 줘. 반응물 A의 농도는 감소하고 생성물 B는 증가하다가 둘 다 일정해져.',
  },
]
const edits = [
  {
    Icon: Layers,
    topic: '간격 정리',
    text: '내용은 유지하고 겹치는 글자를 옮겨 줘. 가장자리에 여백을 두고 간격을 정리해 줘.',
  },
  {
    Icon: WandSparkles,
    topic: '기출 스타일',
    text: '수능 기출처럼 흑백으로 통일하고 주요 외곽선과 보조선의 두께를 구분해 줘.',
  },
  {
    Icon: ChartSpline,
    topic: '표시 추가',
    text: '핵심 위치 두 곳에 각각 A, B 라벨을 추가하고 필요하면 지시선을 그려 줘.',
  },
]
const mathSamples = [
  {
    Icon: Orbit,
    topic: '숫자 회전판',
    text: '1부터 8까지 적힌 회전판에 홀수 칸은 옅은 회색으로 칠해 줘. 바늘은 두 번째 칸을 가리키고 칸 수를 4~12칸으로 조절할 수 있게 해 줘.',
  },
  {
    Icon: Triangle,
    topic: '삼각형과 수선',
    text: '삼각형 ABC에서 A에서 BC에 내린 수선의 발 H를 표시하고 AH는 점선으로 그려 줘.',
  },
  {
    Icon: ChartSpline,
    topic: '함수와 넓이',
    text: '좌표평면에 y=4x−x²과 y=x/2를 그리고 두 곡선 사이의 영역을 연한 회색으로 칠해 줘.',
  },
  {
    Icon: MoveUpRight,
    topic: '벡터의 합',
    text: '두 벡터 OA와 OB의 합 OC를 나타내고 평행사변형의 보조선을 점선으로 그려 줘.',
  },
]
const mathEdits = [
  { Icon: MoveUpRight, topic: '라벨 정리', text: '작도 관계는 유지하고 겹치는 라벨을 빈 곳으로 옮겨 줘.' },
  { Icon: Sigma, topic: '기호 바꾸기', text: '선택한 지점의 라벨을 P로 바꿔 줘. 다른 기호와 겹치지 않게 해 줘.' },
  { Icon: Triangle, topic: '보조선 추가', text: '선택한 두 점 사이에 중점 M을 만들고 이름을 표시해 줘.' },
]
function Welcome({ ai, blank }: { ai: Assistant; blank: boolean }) {
  return (
    <div className="ai-intro">
      <div className="ai-glyph">
        <Sparkles />
      </div>
      <h3>
        {ai.mathMode
          ? blank
            ? '어떤 작도를 할까요?'
            : '작도에서 어디를 바꿀까요?'
          : blank
            ? '어떤 도판을 그릴까요?'
            : '어디를 바꿔 볼까요?'}
      </h3>
      <p>
        {blank
          ? '문항의 조건을 알려 주세요. 만든 요소는 캔버스에서 계속 편집할 수 있어요.'
          : '바꿀 내용을 적어 주세요. 레이어를 선택해 수정할 범위를 좁힐 수 있어요.'}
      </p>
      <div className="ai-examples">
        {(ai.mathMode ? (blank ? mathSamples : mathEdits) : blank ? samples : edits).map(
          ({ Icon, topic, text }) => (
            <button key={topic} onClick={() => prompt(ai, text)} data-ui-hint="" aria-description={text}>
              <Icon />
              <span>{topic}</span>
              <ArrowUpRight />
            </button>
          ),
        )}
      </div>
      {!ai.connection.configured && (
        <button className="ai-link" onClick={() => ai.setup(true)}>
          ChatGPT 또는 API 연결 <ChevronRight />
        </button>
      )}
    </div>
  )
}
function Thumb({ row }: { row: Entry }) {
  return (
    <img
      alt={caption(row)}
      loading="lazy"
      draggable={false}
      src={'/library/' + encodeURIComponent(row.id) + '.png'}
    />
  )
}
function SourceList({ ai, close }: { ai: Assistant; close: () => void }) {
  const [query, input] = useState('')
  const found = useMemo(
    () =>
      query.trim()
        ? Array.from(new Map(searchReferences(ai.rows)(query, 32).map((h) => [h.item.id, h.item])).values())
        : [...ai.items, ...ai.rows.filter((r) => r.editable && !ai.items.some((v) => v.id === r.id)).slice(0, 18)],
    [query, ai.rows, ai.items],
  )
  return (
    <div
      className="ai-drawer"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation()
          close()
        }
      }}
    >
      <div className="ai-heading">
        <Images />
        <strong>참고할 기출</strong>
        <span>{ai.pins.length} / 3</span>
        <Action name="기출 선택 닫기" onClick={close}>
          <X />
        </Action>
      </div>
      <div className="ai-search">
        <Search />
        <input
          autoFocus
          aria-label="참고 기출 검색"
          placeholder="과목, 개념, 연도, 문항 번호"
          value={query}
          onChange={(e) => input(e.target.value)}
        />
      </div>
      <div className="ai-options">
        <label>
          <CheckBox
            checked={ai.auto && ai.connection.examples > 0}
            disabled={!ai.connection.examples}
            onCheckedChange={ai.chooseAuto}
          />
          {ai.connection.examples ? '나머지는 자동으로 검색' : '설정에서 자동 검색 켜기'}
        </label>
        {!!ai.excluded.length && (
          <button className="ai-link" onClick={ai.restore}>
            제외 취소
          </button>
        )}
      </div>
      <div className="ai-found">
        {found.map((row) => {
          const pinned = ai.pins.includes(row.id)
          return (
            <button
              key={row.id}
              data-ui-hint="" aria-description={row.evidence || row.id}
              disabled={!pinned && ai.pins.length >= 3}
              aria-pressed={pinned}
              onClick={() => (pinned ? ai.remove(row.id) : ai.addPin(row.id))}
            >
              <Thumb row={row} />
              <span>
                {caption(row)}
                <small>
                  {row.editable ? '편집 가능 · ' : ''}
                  {row.sub || row.evidence || row.id}
                </small>
              </span>
              {pinned ? <Check /> : <Plus />}
            </button>
          )
        })}
        {!found.length && <p className="ai-note">다른 키워드로 찾아보세요.</p>}
      </div>
      <div className="ai-drawer-footer">
        <button className="ai-action" onClick={close}>
          선택 완료
        </button>
      </div>
    </div>
  )
}
function Sources({ items, ai, open }: { items: Source[]; ai?: Assistant; open?: () => void }) {
  if (!items.length) return null
  return (
    <div className="ai-source-list">
      {items.map((row) => {
        const pinned = ai?.pins.includes(row.id)
        const via = row.via?.startsWith('사진 ') || row.via === '이미지 검색' ? row.via : undefined
        const title = (row.via ? row.via + ' · ' : '') + caption(row) + (row.sub ? ' · ' + row.sub : '')
        return (
          <div key={row.id} data-ui-hint={title}>
            <Thumb row={row} />
            {via && <small className="ai-via">{via}</small>}
            {ai ? (
              <>
                <button className="ai-source-info" aria-label={'참고 기출 보기 ' + caption(row)} onClick={open}>
                  {pinned && <Pin />}
                  <span>{caption(row)}</span>
                </button>
                {row.duplicateImage && row.editable && (
                  <button
                    className="ai-icon ai-open-source"
                    data-ui-hint="" aria-description="편집 가능한 기출을 새 탭에서 열기"
                    aria-label="기출 편집본 새 탭에서 열기"
                    onClick={() => ai.openExample(row.id)}
                  >
                    <ArrowUpRight />
                  </button>
                )}
                <Action name={'참고에서 제외 ' + caption(row)} onClick={() => ai.remove(row.id)}>
                  <X />
                </Action>
              </>
            ) : (
              <span>{caption(row)}</span>
            )}
          </div>
        )
      })}
    </div>
  )
}
function Progress({ job, busy }: { job: Run; busy: boolean }) {
  const Indicator = busy
    ? LoaderCircle
    : job.step === 'error'
      ? CircleAlert
      : job.step === 'stopped'
        ? Square
        : Check
  return (
    <div className="ai-progress" data-step={job.step}>
      <div role="status">
        <Indicator className={busy ? 'ai-spin' : ''} />
        {label(job)}
      </div>
      <small>
        {[
          job.model,
          job.attempt ? '도판 요청 ' + job.attempt + '/' + (job.reviews + 1) + '회' : '',
          busy && job.characters
            ? job.characters.toLocaleString() + '자 수신'
            : job.tokens
              ? job.tokens.toLocaleString() + ' 토큰'
              : '',
        ]
          .filter(Boolean)
          .join(' · ')}
      </small>
      {busy && <div className="ai-scan" />}
    </div>
  )
}
function Result({ ai, job, fold }: { ai: Assistant; job: Run; fold: () => void }) {
  const selected = ai.current
  const strip = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const target = strip.current?.querySelector<HTMLElement>('button[aria-pressed="true"]')
    if (target && strip.current)
      strip.current.scrollLeft = target.offsetLeft - strip.current.clientWidth + target.offsetWidth + 10
  }, [ai.index])
  function inspect(i: number) {
    ai.select(i)
    ai.inspect(true)
    if (innerWidth < 760) fold()
  }
  return (
    <div className="ai-results">
      <div className="ai-said">{job.task}</div>
      <div className="ai-small">
        {job.subject && (
          <span className="ai-job-context" data-ui-hint={job.subject}>
            선택 참조 · {job.subject}
          </span>
        )}
        {job.only.length ? '선택 ' + job.only.length + '개만' : '전체 도판'}
        {job.items.length ? ' · 기출 ' + job.items.length + '개 참고' : ''}
      </div>
      {!!job.queries.length && (
        <div className="ai-job-words" data-ui-hint="이미지 검색어">
          <Search />
          {job.queries.join(' · ')}
        </div>
      )}
      {job.lookupIssue && <p className="ai-note">{job.lookupIssue}</p>}
      <Sources items={job.items} />
      {!!job.missing && <p className="ai-note">참고 기출 {job.missing}개를 불러오지 못해 제외했습니다.</p>}
      <Progress job={job} busy={ai.busy} />
      {job.issue && (
        <>
          <div className="ai-problem" role="alert">
            {job.issue}
            {job.rejected && <p>추가 호출 없이 멈췄습니다.{selected ? ' 마지막 정상 시안을 유지합니다.' : ''}</p>}
          </div>
          <div className="ai-row">
            {job.recovery && job.rejected ? (
              <LocalFix value={job.rejected} recovery={job.recovery} issue={job.issue} accept={ai.addLocal} />
            ) : job.errorKind === 'limit' && job.channel === 'chatgpt' ? (
              <UsageLink />
            ) : (
              <button className="ai-link" onClick={() => ai.setup(true)}>
                연결 설정
              </button>
            )}
            <button className="ai-secondary" onClick={() => ai.begin(job.task, true)}>
              <RefreshCw />
              {job.rejected ? 'AI 재요청 1회' : '다시 시도'}
            </button>
          </div>
        </>
      )}
      {selected && (
        <>
          <div ref={strip} className="ai-versions" role="group" aria-label="단계별 변경안">
            {job.versions.map((v, i) => (
              <button
                key={i}
                aria-pressed={i === ai.index}
                onClick={() => inspect(i)}
                data-ui-hint="" aria-description={v.summary}
                aria-label={'변경안 ' + (i + 1) + ' 미리보기'}
              >
                <img src={v.image} alt="" />
                <span>
                  {i + 1} · {v.review ? '검토 ' + v.review : '초안'}
                </span>
              </button>
            ))}
          </div>
          <div className="ai-description">
            <button className="ai-preview-link" onClick={() => inspect(ai.index)}>
              <Maximize2 />
              변경안 {ai.index + 1} 크게 보기
            </button>
            <p>{selected.summary || '도판을 수정했습니다.'}</p>
            {!!selected.work?.checks.length && (
              <details>
                <summary>조건 확인 {selected.work.checks.length}개<ChevronDown /></summary>
                {selected.work.checks.map((note,i)=><p key={i}>{note}</p>)}
              </details>
            )}
            {selected.base && (
              <small>{selected.base === hyperwarId ? '가상 지도 · 환핀대전' : '바탕 기출 · ' + selected.base}</small>
            )}
            {!!selected.changes.length && (
              <details>
                <summary>
                  수정 내역 {selected.changes.length}개<ChevronDown />
                </summary>
                {selected.changes.map(({ op, path }, i) => (
                  <div className="ai-diff" key={i}>
                    <b>{{ add: '추가', replace: '수정', remove: '삭제' }[op]}</b>
                    <code>{path}</code>
                  </div>
                ))}
              </details>
            )}
          </div>
          {selected.notes.length > 0 && (
            <details className="ai-warnings">
              <summary>
                <CircleAlert />
                배치 확인 {selected.notes.length}건<ChevronDown />
              </summary>
              {selected.notes.map((note, i) => (
                <p key={i}>{note}</p>
              ))}
            </details>
          )}
        </>
      )}
      {job.report && job.report !== selected?.summary && ai.index === Math.max(job.versions.length - 1, 0) && (
        <p className="ai-note">{job.report}</p>
      )}
      {!ai.busy && !selected && (
        <div className="ai-row">
          <button className="ai-link" onClick={() => ai.reset()}>
            처음으로
          </button>
          <button className="ai-secondary" onClick={() => ai.reset(true)}>
            요청 수정
          </button>
        </div>
      )}
    </div>
  )
}
function Decision({ ai }: { ai: Assistant }) {
  if (!ai.current || ai.busy) return null
  if (ai.confirm)
    return (
      <div className="ai-decision">
        <p>적용하지 않은 변경안 {ai.job?.versions.length}개를 버릴까요?</p>
        <div className="ai-row">
          <button className="ai-link" onClick={() => ai.ask(false)}>
            취소
          </button>
          <button className="ai-secondary" onClick={() => ai.reset()}>
            모두 버리기
          </button>
        </div>
      </div>
    )
  return (
    <div className="ai-decision">
      {ai.stale && <p role="status">원본이 바뀌었습니다. 변경안은 새 탭으로 열어 비교하세요.</p>}
      <div className="ai-row">
        <Action name="변경안 버리기" onClick={() => ai.ask(true)}>
          <Trash2 />
        </Action>
        <span className="spacer" />
        <button className="ai-secondary" onClick={() => void ai.toTab()}>
          <CopyPlus />새 탭으로
        </button>
        <button className="ai-action" disabled={ai.stale} onClick={ai.apply}>
          <Check />
          적용
        </button>
      </div>
    </div>
  )
}
function Composer({ ai, blank, choose }: { ai: Assistant; blank: boolean; choose: () => void }) {
  const { connection: c, busy, job, current } = ai
  const name = c.configured ? modelName(c) : 'AI 연결하기'
  const scope = current || busy ? job?.only.length : ai.only
  const count = current || busy ? job?.only.length : ai.selected.length
  const locked = !!scope && !count
  const composing = useRef(false)
  const resize = () => {
    const input = ai.textRef.current
    if (input) {
      input.style.height = 'auto'
      input.style.height = input.scrollHeight + 'px'
    }
  }
  useEffect(resize, [ai.prompt, ai.again])
  const send = () => {
    if (ai.request && !busy && !locked) ai.begin()
  }
  return (
    <div className="ai-compose">
      <Decision ai={ai} />
      <SearchTerms key={ai.files.images.map((f) => f.id).join(':')} ai={ai} />
      {!busy && <Sources ai={ai} items={ai.items} open={choose} />}
      {ai.reference && !busy && (
        <label className="ai-origin">
          <CheckBox checked={ai.original} onCheckedChange={ai.include} /> 띄워 둔
          원본 이미지도 보내기
        </label>
      )}
      <div className="ai-input" data-ongoing={busy}>
        <div className="ai-tags">
          <AttachmentButton ai={ai} />
          <button
            disabled={busy}
            aria-label="참고 기출 선택"
            data-ui-hint="" aria-description="참고 기출을 직접 선택하거나 자동 검색을 끕니다"
            onClick={choose}
          >
            <Images />
            {ai.pins.length ? '고정 ' + ai.pins.length : ai.auto && c.examples ? '기출 자동' : '기출 추가'}
          </button>
          {(!blank || !!scope) && (
            <button
              data-ui-hint="" aria-description={scope ? '수정 범위를 전체 도판으로 변경' : '선택한 레이어만 수정하도록 제한'}
              disabled={!!current || busy || (!scope && !count)}
              aria-pressed={!!scope}
              onClick={() => ai.limit(!scope)}
            >
              <ListFilter />
              {scope ? '선택 ' + count + '개만' : '전체 도판'}
            </button>
          )}
        </div>
        <SelectionReference ai={ai} />
        <Attachments ai={ai} />
        <textarea
          ref={ai.textRef}
          aria-label="도판 요청"
          maxLength={10000}
          rows={3}
          value={ai.prompt}
          onChange={(e) => ai.type(e.target.value)}
          placeholder={
            busy
              ? '다음 요청을 미리 적어 두세요…'
              : ai.files.items.length
                ? '설명을 적거나 바로 보내세요. ' +
                  (blank && !current ? '첨부한 그림을 도판으로 재현합니다.' : '이미지에 맞춰 수정합니다.')
                : current
                  ? '이 변경안에서 더 바꿀 점은…'
                  : blank
                    ? '그리고 싶은 도판을 설명하세요…'
                    : '바꾸고 싶은 부분을 설명하세요…'
          }
          onCompositionStart={() => (composing.current = true)}
          onCompositionEnd={() => (composing.current = false)}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing || composing.current || e.keyCode === 229) return
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              if (!e.repeat) send()
            }
            if (e.key === 'Escape') {
              e.preventDefault()
              e.currentTarget.blur()
            }
            if (e.code === 'KeyK' && (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey) {
              e.preventDefault()
              ai.hide()
            }
          }}
        />
        <div className="ai-row">
          <button className="ai-choose-model" data-ui-hint="" aria-description={name + ' · 연결 및 검토 설정'} onClick={() => ai.setup(true)}>
            <Sparkles />
            <span>{name}</span>
            <ChevronDown />
          </button>
          {busy ? (
            <button className="ai-send" onClick={ai.stop} aria-label="AI 생성 중지" data-ui-hint="" aria-description="중지">
              <Square fill="currentColor" />
            </button>
          ) : (
            <button
              className="ai-send"
              onClick={send}
              disabled={!ai.request || ai.files.pending || locked || ai.settings || !!c.loading}
              data-ui-hint="" aria-description={!ai.prompt.trim() && ai.files.images.length ? ai.imageTask : '요청 보내기 ↵'}
              aria-label="AI 요청 보내기"
            >
              <ArrowUp />
            </button>
          )}
        </div>
      </div>
      {c.channel === 'chatgpt' && c.configured && (
        <div className="ai-row ai-usage">
          ChatGPT 플랜 사용 중<UsageLink />
        </div>
      )}
      {locked ? (
        <p className="ai-hint">레이어를 선택하거나 전체 도판으로 바꾸세요.</p>
      ) : (
        <div
          className="ai-hint"
          data-ui-hint="도판과 선택한 자료를 모델로 보냅니다. 형식 오류가 나면 추가 요청 없이 멈춥니다."
        >
          {c.configured && c.reviews > 0 ? (
            <button
              className="ai-request-budget"
              disabled={busy}
              aria-label="이미지 검토 생략"
              aria-pressed={ai.once}
              data-ui-hint="" aria-description="이번 탭에서 도판 생성 1회만 요청하도록 전환합니다. 첨부 이미지 검색은 별도입니다."
              onClick={() => ai.single(!ai.once)}
            >
              {ai.once ? <Check /> : <RefreshCw />}
              {ai.once ? '검토 생략 · 생성 1회' : '생성 1회 + 검토 최대 ' + c.reviews + '회'}
            </button>
          ) : (
            <span>{c.configured ? '도판 생성 1회' : '이미지와 도판 정보를 전송합니다'}</span>
          )}
          <span>Shift ↵ 줄바꿈</span>
        </div>
      )}
    </div>
  )
}
export function AssistantPanel({ ai, blank, fold }: { ai: Assistant; blank: boolean; fold: () => void }) {
  const [drawer, pick] = useState<'library' | 'history'>()
  const illustrations = useIllustrations()
  const scroll = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (ai.again && !ai.busy && innerWidth >= 760) {
      const id = requestAnimationFrame(() => ai.textRef.current?.focus())
      return () => cancelAnimationFrame(id)
    }
  }, [ai.again])
  useEffect(() => {
    const el = scroll.current
    if (el && ai.job) el.scrollTop = el.scrollHeight
  }, [ai.job?.started, ai.job?.step, ai.job?.versions.length, ai.job?.issue])
  function close() {
    pick(undefined)
    requestAnimationFrame(() => ai.textRef.current?.focus())
  }
  return (
    <aside className="ai-panel" aria-label="도판 AI 패널" {...ai.files.handlers}>
      {ai.files.over && (
        <div className="ai-file-drop">
          <Images />
          이미지를 여기에 놓으세요<small>최대 4장 · 한 장당 20MB</small>
        </div>
      )}
      <div className="ai-heading">
        <Sparkles />
        <strong>도판 AI</strong>
        <button
          className="ai-art-launch"
          data-ui-hint=""
          aria-label="평가원 삽화 생성·주석"
          disabled={ai.busy}
          onClick={() =>
            illustrations.start({
              prompt: ai.prompt,
              reference: ai.files.images[0]?.src,
              selection: ai.artworkSource,
            })
          }
        >
          <ImageUp />
          삽화
        </button>
        <Action name="요청 기록" disabled={!ai.last.length} onClick={() => pick('history')}>
          <History />
        </Action>
        <Action name="AI 연결 설정" onClick={() => ai.setup(true)}>
          <SlidersHorizontal />
        </Action>
        <Action name="도판 AI 닫기" onClick={ai.hide}>
          <X />
        </Action>
      </div>
      <div className="ai-scroll" ref={scroll}>
        {ai.connection.volatile && (
          <div className="ai-receipt" role="status">
            이 브라우저의 설정 저장소에 접근할 수 없습니다. 이번 창에서만 연결됩니다.
          </div>
        )}
        {ai.receipt && (
          <div className="ai-receipt" role="status">
            {ai.receipt}
          </div>
        )}
        {ai.job ? <Result ai={ai} job={ai.job} fold={fold} /> : <Welcome ai={ai} blank={blank} />}
      </div>
      <Composer ai={ai} blank={blank} choose={() => pick('library')} />
      {drawer === 'library' && <SourceList ai={ai} close={close} />}
      {drawer === 'history' && (
        <div
          className="ai-drawer"
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.stopPropagation()
              close()
            }
          }}
        >
          <div className="ai-heading">
            <History />
            <strong>이 탭의 최근 요청</strong>
            <Action name="요청 기록 닫기" onClick={close}>
              <X />
            </Action>
          </div>
          <div className="ai-found">
            {ai.last.map((text) => (
              <button
                key={text}
                onClick={() => {
                  close()
                  prompt(ai, text)
                }}
              >
                <span>{text}</span>
                <ArrowUpRight />
              </button>
            ))}
          </div>
        </div>
      )}
    </aside>
  )
}

export function ProofStage({ ai, reopen }: { ai: Assistant; reopen: () => void }) {
  const [mode, view] = useState<'after' | 'split' | 'side'>('after')
  const [percent, swipe] = useState(50)
  const [zoom, magnify] = useState(false)
  const job = ai.job!
  const [compare, choose] = useState(job.images.length && !job.source.doc.marks?.length ? 0 : -1)
  const original = job.images[compare]
  const after = ai.current?.image,
    before = original?.src ?? job.before?.image
  const comparison = original ? '첨부 ' + (compare + 1) : '수정 전'
  const alt = original ? '첨부 이미지 ' + (compare + 1) : '수정 전 도판'
  const both = !!(after && before)
  const method = both ? mode : 'after'
  return (
    <section className="ai-proof" aria-label="AI 변경안 비교" data-active={ai.busy}>
      <div className="ai-compare-bar">
        <div className="ai-segment" aria-label="비교 방식" role="group">
          <button aria-pressed={method === 'after'} onClick={() => view('after')}>
            변경안
          </button>
          <button aria-pressed={method === 'split'} disabled={!both} onClick={() => view('split')}>
            겹쳐 비교
          </button>
          <button aria-pressed={method === 'side'} disabled={!both} onClick={() => view('side')}>
            나란히
          </button>
        </div>
        {job.images.length > 0 && (
          <label>
            비교 기준
            <SearchSelect
              aria-label="비교 기준"
              value={original ? compare : -1}
              onValueChange={(next) => {
                choose(+next)
                if (method === 'after') view('side')
              }}
            >
              <option value="-1">수정 전</option>
              {job.images.map((file, i) => (
                <option value={i} key={file.id}>
                  첨부 {i + 1}
                </option>
              ))}
            </SearchSelect>
          </label>
        )}
      </div>
      <div className="ai-viewport" data-zoom={zoom}>
        <div className="ai-proof-sheets" data-mode={method} onDoubleClick={() => magnify(!zoom)}>
          {method === 'side' && (
            <div>
              <span>{comparison}</span>
              <img src={before} alt={alt} />
            </div>
          )}
          <div>
            {method === 'side' && <span>변경안</span>}
            {(before || after) && <img src={after || before} draggable={false} alt={after ? 'AI 변경안' : alt} />}
            {method === 'split' && (
              <>
                <div className="ai-curtain" style={{ clipPath: 'inset(0 ' + (100 - percent) + '% 0 0)' }}>
                  <img draggable={false} src={before} alt={alt} />
                </div>
                <b style={{ left: percent + '%' }}>
                  <GalleryHorizontalEnd />
                </b>
                <div className="ai-legend">
                  <span>{comparison}</span>
                  <span>변경안</span>
                </div>
                <Slider
                  aria-label={comparison + ' 표시 비율'}
                  min={0}
                  max={100}
                  value={percent}
                  onValueChange={swipe}
                />
              </>
            )}
            {ai.busy && <div aria-hidden="true" className="ai-sweep" />}
          </div>
        </div>
      </div>
      <div className="ai-live">
        {ai.busy ? (
          <>
            <Sparkles />
            {label(job)}
          </>
        ) : (
          <>
            <Check />
            변경안 {ai.index + 1} / {job.versions.length}
          </>
        )}
      </div>
      <div className="ai-stage-controls">
        <button onClick={() => ai.inspect(false)}>
          <PanelRightClose />
          원본 편집
        </button>
        <Action name={zoom ? '화면에 맞추기' : '변경안 확대'} onClick={() => magnify(!zoom)}>
          {zoom ? <Minimize2 /> : <Maximize2 />}
        </Action>
        {ai.busy && (
          <Action name="생성 중지" onClick={ai.stop}>
            <Square fill="currentColor" />
          </Action>
        )}
        <button className="ai-open-panel" onClick={reopen}>
          <Sparkles />
          AI 패널 열기
        </button>
      </div>
    </section>
  )
}
