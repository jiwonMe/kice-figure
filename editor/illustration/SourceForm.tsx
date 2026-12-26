import { t } from '../../src/i18n/index'
import { CheckBox } from '@/components/ui/check'
import { SearchSelect } from '@/components/ui/search-select'
import { imageFamily } from '../../src/illustration/model-catalog'
import {
  ImagePlus,
  Scan,
  ImageUp,
  RefreshCw,
  Settings2,
  Sparkles,
  ChevronRight,
  X,
  Files,
  Copy,
  ScissorsLineDashed,
} from 'lucide-react'
import { artStyles, type ArtStyle } from '../../src/illustration/art-prompt'
import { routerBase, openAIBase, nanoBanana, type Ratio, type Resolution } from '../../src/illustration/image-api'
import type { Ink } from './useInk'
import type { Art } from './useArtSource'
import { samples } from './media'

const suggestions = [
  [
    t('실험 장치'),
    'apparatus',
    t('물과 모래가 담긴 투명한 비커에 유리 막대를 비스듬히 넣은 모습. 바닥에 가라앉은 모래층과 물의 경계가 보인다.'),
  ],
  [
    t('해안 지형'),
    'nature',
    t('왼쪽에 바다 쪽으로 뻗은 바위 절벽과 자연적으로 뚫린 시 아치가 있고, 오른쪽 바다에는 긴 돌기둥이 하나 떨어져 있다.'),
  ],
  [
    t('세력도'),
    'territory',
    t('첨부한 가상 지도에서 두 세력의 영역을 밝고 진한 회색으로 구분해 줘. 해안선과 섬, 두 세력의 경계만 남겨 줘.'),
  ],
  [
    t('힘과 운동'),
    'action',
    t('수평면에 놓인 실험용 역학 수레의 옆모습. 두 바퀴가 바닥에 닿고, 짙은 회색 직육면체 추 한 개가 몸통 위에 있다. 오른쪽에 작은 고리가 있다.'),
  ],
] as const
export function SourceForm({ s, a }: { s: Ink; a: Art }) {
  const c = a.connection
  const host =
    c.current.base === routerBase
      ? 'OpenRouter'
      : c.current.base === openAIBase
        ? 'OpenAI'
        : new URL(c.current.base).hostname
  const name = c.current.model === nanoBanana ? 'Nano Banana 3' : c.current.model
  const extended = c.current.wire !== 'images'
  const chosen = c.models.find((q) => q.id === c.current.model)
  const specific = extended && (chosen?.family ?? imageFamily(c.current.model)) === 'banana'
  return (
    <div className="art-stack">
      <button
        className="art-server"
        disabled={c.loading}
        onClick={() => s.left('settings')}
        data-ui-hint="" aria-description={t('이미지 연결 설정')}
      >
        <Settings2 />
        <span>
          <b>{c.loading ? t('연결 확인 중') : c.active ? name : t('이미지 API 연결')}</b>
          <small>
            {host}
            {!c.active ? ' · ' + name : c.current.volatile ? t(' · 이 창에서만') : ''}
          </small>
        </span>
        <ChevronRight />
      </button>
      {c.active && c.discovering && <small role="status">{t('이미지 모델 확인 중…')}</small>}
      {c.active && c.models.length > 0 && (
        <label>
          {t('생성 모델')}
          <SearchSelect
            aria-label={t('생성 모델')}
            disabled={c.busy || !!a.progress}
            value={c.current.model}
            onValueChange={(next) => {
              void c.pick(next).catch((error) => a.warn(error.message))
            }}
          >
            {!chosen && <option value={c.current.model}>{t('{0} · 직접 입력', name)}</option>}
            {(
              [
                ['banana', 'Nano Banana'],
                ['gpt', 'GPT Image'],
                ['other', t('기타 이미지 모델')],
              ] as const
            ).map(([group, title]) => {
              const choices = c.models.filter((q) => q.family === group)
              if (!choices.length) return null
              return (
                <optgroup key={group} label={title}>
                  {choices.map((q) => (
                    <option key={q.id} title={q.id} value={q.id}>
                      {q.name === q.id ? q.id : q.name + ' · ' + q.id}
                    </option>
                  ))}
                </optgroup>
              )
            })}
          </SearchSelect>
        </label>
      )}
      <label className="art-prompt">
        {t('그림 설명')}
        <textarea
          aria-label={t('그림 설명')}
          rows={5}
          placeholder={t('예) 추를 한 개 올린 역학 수레의 옆모습. 바퀴 두 개가 수평면에 닿게 그려 줘.')}
          value={a.prompt}
          maxLength={5200}
          onChange={(e) => a.type(e.target.value)}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !e.nativeEvent.isComposing) {
              e.preventDefault()
              void a.generate()
            }
          }}
        />
      </label>
      <div className="art-pills">
        {suggestions.map(([label, style, text]) => (
          <button
            key={style}
            data-ui-hint="" aria-description={text}
            onClick={() => {
              a.choose(style)
              a.type(text)
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {a.style === 'territory' && (
        <small>
          {t('지도만 흑백으로 그리고 지명은 나중에 주석으로 넣습니다. 경계선을 직접 고치려면 도판 AI에서 지도를 만드세요.')}
        </small>
      )}
      {a.reference ? (
        <>
          <div className="art-ref">
            <img src={a.reference} alt={t('다시 그릴 참고 이미지')} />
            <span>
              <b>{t('참고 이미지')}</b>
              <small>{t('생성 시 함께 전송')}</small>
            </span>
            <button onClick={() => a.ref(undefined)} data-ui-hint="" aria-label={t('참고 이미지 빼기')}>
              <X />
            </button>
          </div>
          {!s.m && (
            <button
              className="art-subtle art-annotate-mobile"
              onClick={a.annotate}
              data-ui-hint="" aria-description={t('기기에 있는 이미지를 복사합니다. AI를 호출하지 않습니다.')}
            >
              <Copy />
              {t('참고 이미지에 바로 주석 달기')}
            </button>
          )}
        </>
      ) : (
        <div className="art-row">
          <button className="art-subtle" onClick={() => a.open('ref')}>
            <ImagePlus />
            {t('참고 이미지')}
          </button>
          {!s.m && a.selection && (
            <button className="art-subtle" onClick={a.selection} data-ui-hint="" aria-description={t('선택한 부분만 참고 이미지로 가져오기')}>
              <Scan />
              {t('선택 영역')}
            </button>
          )}
          {s.m && (
            <button className="art-subtle" onClick={() => a.ref(s.m!.url)}>
              <Copy />
              {t('현재 그림')}
            </button>
          )}
        </div>
      )}
      <label>
        {t('표현 방식')}
        <SearchSelect aria-label={t('표현 방식')} value={a.style} onValueChange={(next) => a.choose(next as ArtStyle)}>
          {Object.entries(artStyles).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </SearchSelect>
      </label>
      <div className="art-row">
        <label>
          {t('가로세로비')}
          <SearchSelect aria-label={t('가로세로비')} value={a.ratio} onValueChange={(next) => a.aspect(next as Ratio)}>
            {['3:2', '1:1', '2:3', '16:9', '4:3', '3:4'].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </SearchSelect>
        </label>
        {specific && (
          <label>
            {t('해상도')}
            <SearchSelect
              aria-label={t('해상도')}
              value={a.resolution}
              onValueChange={(next) => a.quality(next as Resolution)}
            >
              {['1K', '2K', '4K'].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </SearchSelect>
          </label>
        )}
      </div>
      <label className="art-switch">
        <CheckBox checked={a.arrows} onCheckedChange={a.keep} />
        {t('그림에 과학적 방향 화살표 포함')}
      </label>
      <p>{t('글자와 지시선은 비워 둡니다. 결과를 확인한 뒤 편집 가능한 주석으로 직접 추가하세요.')}</p>
      <button
        className="art-primary art-generate"
        disabled={c.busy || !!a.progress || !!(c.active && !a.prompt.trim() && !a.reference)}
        onClick={() => void a.generate()}
      >
        <Sparkles />
        {c.busy
          ? t('모델 확인 중…')
          : !c.active
            ? t('이미지 API 연결')
            : a.reference
              ? t('참고 그림으로 생성')
              : t('삽화 생성')}
        {c.active && <kbd aria-hidden="true">⌘ ↵</kbd>}
      </button>
      {c.active && (
        <small>
          {t('{0}에 {1} 전송 · 이미지 1장 과금 가능', host, a.reference ? t('설명과 그림') : t('설명'))}
        </small>
      )}
      <hr />
      <button className="art-subtle" onClick={() => a.open()}>
        <ImageUp />
        {s.m ? t('내 그림으로 교체') : t('내 이미지에 주석 달기')}
      </button>
    </div>
  )
}
export function EmptyArtwork({ a }: { a: Art }) {
  if (a.reference)
    return (
      <div className="art-reference-stage">
        <img src={a.reference} alt={t('참고 이미지 미리보기')} />
        <div>
          <b>{t('참고 이미지')}</b>
          <small>{t('이대로 주석을 넣거나, 그림 설명을 작성해 새 삽화를 생성하세요.')}</small>
          <button className="art-subtle" onClick={a.annotate}>
            <Copy />
            {t('복사본에 주석 달기')}
          </button>
        </div>
      </div>
    )
  return (
    <div className="art-empty">
      <button className="art-drop" onClick={() => a.open()}>
        <span>
          <ImageUp />
        </span>
        <b>{t('이미지에 주석 달기')}</b>
        <small>{t('파일을 올리거나 붙여넣기 · PNG, JPEG, WebP')}</small>
        <em>{t('이미지 선택')}</em>
      </button>
      <div className="art-examples">
        <div>
          <Files />
          <b>{t('편집 예제로 시작')}</b>
          <small>{t('API 없이 사용')}</small>
        </div>
        {samples.map((q, i) => (
          <button key={i} onClick={() => a.sample(i)}>
            <img className="art-example" alt="" src={'/library/illustration-' + i + '.png'} />
            {q.name}
            <ChevronRight />
          </button>
        ))}
      </div>
    </div>
  )
}
export function ImageActions({ a, s }: { a: Art; s: Ink }) {
  return (
    <div className="art-stack">
      <div className="art-heading">
        <b>{t('그림 정리')}</b>
        <small>{t('이 기기에서 처리')}</small>
      </div>
      <div className="art-grid">
        <button onClick={() => a.process('gray')}>{t('흑백 변환')}</button>
        <button onClick={() => a.process('ink')}>{t('선명하게')}</button>
        <button onClick={() => a.process('cutout')}>{t('바깥 배경 제거')}</button>
        <button onClick={() => a.process('trim')}>
          <ScissorsLineDashed />
          {t('여백 자르기')}
        </button>
      </div>
      <button
        className="art-subtle"
        onClick={() => {
          a.ref(s.m!.url)
          s.left('generate')
        }}
      >
        <RefreshCw />
        {t('현재 그림을 참고해 다시 그리기')}
      </button>
      <button className="art-subtle" onClick={() => a.open()}>
        <ImageUp />
        {t('그림만 교체')}
      </button>
    </div>
  )
}
