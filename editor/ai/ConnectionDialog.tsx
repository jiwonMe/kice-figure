import { t } from '../../src/i18n/index'
import { SearchInput } from '@/components/ui/search-input'
import { CheckBox } from '@/components/ui/check'
import { SearchSelect } from '@/components/ui/search-select'
import { useEffect, useRef, useState } from 'react'
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  Copy,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  LoaderCircle,
  LogOut,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  UserRound,
  X,
} from 'lucide-react'
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '../components/ui/dialog'
import { apiBase, saveConnection, clearConnection, disconnectPlan, matches, type Connection } from './connection'
import { accountStatus, compatibleModels, connectAccount, localAction, planModels } from './transport'
import { type ModelChoice } from '../../src/assistant/protocol'
import logo from './chatgpt-logo-white.svg'
import './settings.css'

export const usageUrl = 'https://chatgpt.com/settings/usage'
export function UsageLink() {
  return (
    <a className="ai-usage-link" href={usageUrl} rel="noreferrer" target="_blank">
      {t('사용량 관리 ')}<ArrowUpRight />
    </a>
  )
}
const helper = 'kice-figure-chatgpt.mjs'
const command = 'node ' + helper

export function ConnectionDialog({
  value,
  close,
  saved,
}: {
  value: Connection
  close: () => void
  saved: () => void
}) {
  const desktop = !!window.figureStudio
  const [form, set] = useState<Connection>(() =>
    desktop && !value.configured && !value.access ? { ...value, channel: 'chatgpt' } : value,
  )
  const [key, enter] = useState<string>()
  const [reveal, see] = useState(false)
  const [remember, persist] = useState(value.access?.remember ?? true)
  const [choices, list] = useState<ModelChoice[]>([])
  const [info, show] = useState<Awaited<ReturnType<typeof accountStatus>>>()
  const [issue, fail] = useState('')
  const [notice, notify] = useState('')
  const [busy, work] = useState('')
  const [confirm, reset] = useState(false)
  const [copied, copy] = useState(false)
  const [offline, setOffline] = useState(false)
  const controller = useRef<AbortController | undefined>(undefined)
  const writing = busy === 'logout' || busy === 'save' || busy === 'remove'
  const active = info?.active
  const chat = form.channel === 'chatgpt'
  const setup = !chat || (!active?.welcome && (!desktop || !!active))
  const keep = key === undefined && matches(value.access, form.base)
  const setForm = (change: Partial<Connection>) => set((prev) => ({ ...prev, ...change }))
  function stop() {
    controller.current?.abort()
    controller.current = undefined
    work('')
  }
  function clearMessages() {
    fail('')
    notify('')
    reset(false)
  }
  async function run(name: string, fn: (signal: AbortSignal) => Promise<void>) {
    controller.current?.abort()
    const op = new AbortController()
    controller.current = op
    work(name)
    clearMessages()
    try {
      await fn(op.signal)
    } catch (e) {
      if (!op.signal.aborted)
        fail(
          e instanceof Error && e.name !== 'TimeoutError'
            ? e.message
            : t('연결을 확인할 수 없습니다. 잠시 후 다시 시도하세요.'),
        )
    } finally {
      if (controller.current === op) {
        work('')
        controller.current = undefined
      }
    }
  }
  async function showStatus(next: NonNullable<typeof info>, signal: AbortSignal) {
    if (signal.aborted) return
    show(next)
    setOffline(false)
    list([])
    if (!next.active) return
    const { id } = next.active
    const models = await planModels(id, signal)
    if (signal.aborted) return
    list(models)
    if (!models.length) throw Error(t('선택한 계정에 사용할 수 있는 모델이 없습니다.'))
    set((prev) => ({
      ...prev,
      account: id,
      planModel: models.some((m) => m.id === prev.planModel) ? prev.planModel : models[0].id,
    }))
  }
  function checkPlan() {
    return run('status', async (signal) => {
      let next
      try {
        next = await accountStatus(undefined, signal)
      } catch (e) {
        if (!signal.aborted) {
          setOffline(true)
          show(undefined)
        }
        throw e
      }
      await showStatus(next, signal)
    })
  }
  useEffect(() => {
    list([])
    clearMessages()
    if (chat) void checkPlan()
    return () => controller.current?.abort()
  }, [chat])
  const login = (id?: string) =>
    run('login', async (signal) => showStatus(await connectAccount(id, signal), signal))
  function loadModels() {
    void run('models', async (signal) => {
      const models = await compatibleModels(form, key, signal)
      if (signal.aborted) return
      if (!models.length) throw Error(t('목록이 비어 있습니다. 모델 이름을 직접 입력할 수 있습니다.'))
      list(models)
      set((current) => (current.model.trim() ? current : { ...current, model: models[0].id }))
      notify(t('{0}개 모델을 찾았습니다. 이미지 입력이 가능한 모델을 선택하세요.', models.length))
    })
  }
  function apply() {
    void run('save', async () => {
      const next = chat
        ? {
            ...form,
            access: value.access,
            base: value.base,
            model: value.model,
            wire: value.wire,
            stream: value.stream,
          }
        : form
      if (!chat && !key?.trim() && !keep && new URL(apiBase(form.base)).hostname === 'api.openai.com')
        throw Error(t('OpenAI API 키를 입력하거나 ChatGPT 계정을 선택하세요.'))
      await saveConnection(next, chat ? undefined : key, remember)
      saved()
    })
  }
  const spinner = <LoaderCircle className="ai-spin" />
  const commandBox = desktop ? (
    <button className="ai-secondary" onClick={() => void checkPlan()} disabled={!!busy}>
      {busy === 'status' ? spinner : <RefreshCw />}{t('다시 연결')}
    </button>
  ) : (
    <div className="ai-local-info">
      <p>{t('ChatGPT 플랜을 쓰려면 이 기기에서 연결 프로그램을 실행하세요. 로그인 정보는 이 기기에만 저장됩니다.')}</p>
      <a href={'/' + helper} download={helper}>
        <Download />
        {t('연결 프로그램 받기 ')}<span>{t('Node.js 22 이상')}</span>
      </a>
      <p>
        {t('다운로드한 폴더에서 아래 명령을 실행하고 터미널을 열어 두세요. 저장소에서는 ')}<code>npm run chatgpt</code>{t('를 사용할 수 있습니다.')}
      </p>
      <button
        className="ai-command"
        data-ui-hint="" aria-description={t('실행 명령 복사')}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(command)
            copy(true)
          } catch {
            fail(t('명령을 선택해 복사하세요.'))
          }
        }}
      >
        <code>{command}</code>
        {copied ? <Check /> : <Copy />}
      </button>
      <button className="ai-secondary" onClick={() => void checkPlan()} disabled={!!busy}>
        <RefreshCw />
        {t('연결 프로그램 확인')}
      </button>
    </div>
  )
  const planPane = (
    <>
      {!desktop && info && (!info.structured || !info.imageNotes) && (
        <div className="ai-local-info">
          <p>
            {t('{0} 연결 프로그램을 업데이트하세요. 기존 프로그램을 종료하고 새 파일을 실행하면 로그인은 유지됩니다.', info.structured
              ? t('삽화의 AI 주석 초안을 사용하려면')
              : info.imageQuery
                ? t('새 형식 검사와 AI 지침을 적용하려면')
                : t('첨부 이미지 검색과 새 AI 지침을 사용하려면'))}
          </p>
          <a href={'/' + helper} download={helper}>
            <Download />
            {t('최신 연결 프로그램 받기')}
          </a>
        </div>
      )}
      {active?.welcome ? (
        <div className="ai-welcome">
          <img src={logo} alt="" />
          <h3>{t('ChatGPT 플랜을 사용합니다')}</h3>
          <p>
            {t('도판을 만들고 이미지를 검토할 때마다 플랜의 사용량 또는 크레딧이 차감될 수 있습니다. 설정에서 언제든지 사용량을 확인하고 연결을 해제할 수 있습니다.')}
          </p>
          <UsageLink />
          <button
            className="ai-action"
            disabled={!!busy}
            onClick={() =>
              void run('welcome', async (signal) => {
                await localAction('welcome', { account: active.id }, signal)
                show({ ...info!, active: { ...active, welcome: false } })
              })
            }
          >
            {t('확인')}
          </button>
        </div>
      ) : (
        <>
          {active ? (
            <div className="ai-identity">
              <img src={logo} alt="" />
              <div>
                <b>{active.name}</b>
                <UsageLink />
              </div>
              <button
                className="ai-secondary"
                disabled={!!busy}
                onClick={() =>
                  void run('logout', async (signal) => {
                    const { revoked } = await localAction<{ revoked: boolean }>(
                      'logout',
                      { account: active.id },
                      signal,
                    )
                    await disconnectPlan(active.id)
                    setForm({ account: undefined, planModel: '' })
                    await showStatus(await accountStatus(undefined, signal), signal)
                    if (!revoked)
                      notify(t('이 기기에서 로그아웃했습니다. 원격 연결 해제는 ChatGPT 설정에서 확인하세요.'))
                  })
                }
              >
                <LogOut />
                {t('로그아웃')}
              </button>
            </div>
          ) : (
            <p className="ai-note">
              {t('{0} 계정과 워크스페이스의 사용 한도가 적용됩니다.', desktop ? t('기본 브라우저에서 로그인하면 이 앱에 연결됩니다.') : t('API 키 없이 사용 가능한 ChatGPT 플랜으로 연결합니다.'))}
            </p>
          )}
          {active && !choices.length && !busy && (
            <button className="ai-secondary" onClick={() => void checkPlan()}>
              <RefreshCw />{t('모델 목록 다시 불러오기')}
            </button>
          )}
          {active && choices.length > 0 && (
            <label>
              {t('모델')}
              <SearchSelect
                aria-label={t('ChatGPT 모델')}
                value={form.planModel}
                onValueChange={(next) => setForm({ planModel: next })}
              >
                {choices.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </SearchSelect>
            </label>
          )}
          {!offline &&
            info?.saved
              .filter((s) => s.id !== active?.id)
              .map((a, i) => (
                <button className="ai-secondary" key={a.id} onClick={() => void login(a.id)} disabled={!!busy}>
                  <UserRound />
                  {t('{0} · 계정 {1}로 계속', a.name, i + 1)}
                </button>
              ))}
          {busy === 'login' ? (
            <button className="ai-secondary" onClick={stop}>
              {spinner}{t('로그인 기다리는 중 · 취소')}
            </button>
          ) : (
            <>
              {offline && commandBox}
              {!offline && (
                <button
                  className="ai-chatgpt"
                  data-oai-siwc-button=""
                  onClick={() => void login()}
                  disabled={!!busy}
                >
                  {busy === 'status' ? spinner : <img alt="" src={logo} />}Continue with ChatGPT
                </button>
              )}
              {!desktop && !offline && (
                <details>
                  <summary>
                    <ChevronDown />
                    {t('연결 프로그램 안내')}
                  </summary>
                  {commandBox}
                </details>
              )}
            </>
          )}
          {active && <p className="ai-note">{t('다른 계정을 새로 연결하려면 Continue with ChatGPT를 선택하세요.')}</p>}
        </>
      )}
    </>
  )
  return (
    <Dialog
      open
      onOpenChange={(v) => {
        if (!v && !writing) close()
      }}
    >
      <DialogContent className="ai-config" onOpenAutoFocus={(e) => e.preventDefault()}>
        <DialogTitle>
          <SlidersHorizontal />
          {t('AI 연결 설정')}
        </DialogTitle>
        <DialogDescription className="sr-only">
          {t('{0}에서 사용할 계정이나 호환 서버, 이미지 모델을 지정합니다.', desktop ? t('이 앱') : t('이 브라우저'))}
        </DialogDescription>
        <div className="ai-config-scroll">
          <div className="ai-segment" role="group" aria-label={t('연결 방식')}>
            {(['api', 'chatgpt'] as const).map((c) => (
              <button
                key={c}
                disabled={writing}
                aria-pressed={form.channel === c}
                onClick={() => {
                  if (c !== form.channel) {
                    stop()
                    setForm({ channel: c })
                  }
                }}
              >
                {c === 'api' ? (
                  <>
                    <KeyRound />
                    {t('OpenAI 호환 API')}
                  </>
                ) : (
                  <>
                    <UserRound />
                    {t('ChatGPT 계정')}
                  </>
                )}
              </button>
            ))}
          </div>
          {chat ? (
            planPane
          ) : (
            <>
              <label>
                Base URL
                <input
                  aria-label="Base URL"
                  spellCheck={false}
                  autoComplete="off"
                  value={form.base}
                  placeholder="https://api.openai.com/v1"
                  onChange={(e) => {
                    if (busy === 'models') stop()
                    setForm({ base: e.target.value })
                    list([])
                    clearMessages()
                  }}
                />
              </label>
              <label>
                {t('API 키')}
                <span className="ai-key">
                  <input
                    aria-label={t('API 키')}
                    autoComplete="new-password"
                    spellCheck={false}
                    type={reveal ? 'text' : 'password'}
                    value={key ?? ''}
                    placeholder={keep ? t('저장된 키 사용 · 새 키로 바꾸려면 입력') : t('서버에서 요구하는 경우 입력')}
                    onChange={(e) => {
                      if (busy === 'models') stop()
                      list([])
                      enter(e.target.value || undefined)
                    }}
                  />
                  {keep ? (
                    <button data-ui-hint="" aria-label={t('저장한 키 지우기')} onClick={() => enter('')}>
                      <X />
                    </button>
                  ) : (
                    <button data-ui-hint="" aria-label={reveal ? t('키 숨기기') : t('입력한 키 보기')} onClick={() => see(!reveal)}>
                      {reveal ? <EyeOff /> : <Eye />}
                    </button>
                  )}
                </span>
              </label>
              {value.access && !matches(value.access, form.base) && (
                <p className="ai-note">
                  {t('서버가 바뀌어 이전 키는 전송하지 않습니다. 이대로 저장하면 이전 키가 삭제됩니다.')}
                </p>
              )}
              {key === '' && value.access && (
                <p className="ai-note">
                  {t('저장할 때 기존 키를 지웁니다. ')}
                  <button className="ai-link" onClick={() => enter(undefined)}>
                    {t('유지')}
                  </button>
                </p>
              )}
              {!keep && (
                <label className="ai-check">
                  <CheckBox checked={remember} onCheckedChange={persist} />{t('{0}에 키 저장', desktop ? t('이 앱') : t('이 브라우저'))}
                </label>
              )}
              <div className="ai-config-row">
                <label>
                  {t('API 방식')}
                  <SearchSelect
                    aria-label={t('API 방식')}
                    value={form.wire}
                    onValueChange={(next) => setForm({ wire: next as Connection['wire'] })}
                  >
                    <option value="chat">Chat Completions</option>
                    <option value="responses">Responses</option>
                  </SearchSelect>
                </label>
                <label className="ai-check">
                  <CheckBox checked={form.stream} onCheckedChange={(checked) => setForm({ stream: checked })} />
                  {t('스트리밍')}
                </label>
              </div>
              <label>
                {t('이미지 입력 모델')}
                <span className="ai-model">
                  <SearchInput
                    name={t('모델 이름')}
                    listLabel={t('사용 가능한 모델')}
                    value={form.model}
                    onValueChange={(model) => setForm({ model })}
                    loading={busy === 'models'}
                    suggestions={choices}
                    placeholder={t('모델 ID 직접 입력')}
                  />
                  <button className="ai-secondary" disabled={!!busy} onClick={loadModels}>
                    {busy === 'models' ? spinner : <RefreshCw />}{t('목록 불러오기')}
                  </button>
                </span>
              </label>
              <p className="ai-note">
                {t('키는 지정한 주소로만 전송됩니다. {0} 키를 암호화해 저장하고 사용할 때 복호화합니다. 공용 기기에서는 저장하지 마세요. 브라우저 요청(CORS)을 허용하는 서버가 필요합니다.', desktop ? t('앱은') : t('이 사이트는'))}
              </p>
            </>
          )}
          {issue && (
            <p className="ai-problem" role="alert">
              {issue}
            </p>
          )}
          {notice && (
            <p className="ai-note" role="status">
              {notice}
            </p>
          )}
          {setup && (
            <label>
              {t('응답 형식')}
              <SearchSelect
                aria-label={t('응답 형식')}
                value={form.output}
                onValueChange={(next) => setForm({ output: next as Connection['output'] })}
              >
                <option value="auto">{t('자동 · OpenAI 모델에 맞춤')}</option>
                <option value="structured">{t('구조화 출력 + JSON')}</option>
                <option value="json">{t('JSON 객체')}</option>
                <option value="text">{t('프롬프트만 사용')}</option>
              </SearchSelect>
              <span className="ai-note">
                {form.output === 'auto'
                  ? t('지원하는 OpenAI 모델은 JSON 형식을 지정하고, 호환 서버는 기본적으로 프롬프트만 사용합니다.')
                  : form.output === 'structured'
                    ? t('라벨 변경과 이미지 검색에 JSON 스키마를 사용하고, 나머지 요청은 JSON 객체로 받습니다.')
                    : form.output === 'json'
                      ? t('JSON 모드를 지원하는 서버에서 선택하세요. 도판의 필드와 값은 기기에서 따로 검사합니다.')
                      : t('응답 형식 옵션을 지원하지 않는 모델에 적합합니다.')}
              </span>
            </label>
          )}
          {setup && (
            <div className="ai-config-row ai-defaults">
              <label>
                {t('자동 이미지 검토')}
                <SearchSelect
                  aria-label={t('자동 이미지 검토')}
                  value={form.reviews}
                  onValueChange={(next) => setForm({ reviews: +next })}
                >
                  {[0, 1, 2, 3, 4].map((i) => (
                    <option key={i} value={i}>
                      {i ? t('최대 {0}회', i) : t('생성만')}
                    </option>
                  ))}
                </SearchSelect>
              </label>
              <label>
                {t('자동 참고 기출')}
                <SearchSelect
                  aria-label={t('자동 참고 기출')}
                  value={form.examples}
                  onValueChange={(next) => setForm({ examples: +next })}
                >
                  {[0, 1, 2, 3].map((i) => (
                    <option key={i} value={i}>
                      {i ? t('최대 {0}장', i) : t('사용 안 함')}
                    </option>
                  ))}
                </SearchSelect>
              </label>
            </div>
          )}
          {setup && form.examples > 0 && (
            <label>
              {t('이미지에서 기출 검색어 추출')}
              <SearchSelect
                aria-label={t('이미지 검색 시점')}
                value={form.lookup}
                onValueChange={(next) => setForm({ lookup: next as Connection['lookup'] })}
              >
                <option value="attach">{t('첨부 즉시 · 모델 추가 요청')}</option>
                <option value="submit">{t('생성 요청 시 · 모델 추가 요청')}</option>
                <option value="off">{t('사용 안 함 · 로컬 유사도 검색만')}</option>
              </SearchSelect>
            </label>
          )}
          {setup && form.examples > 0 && form.lookup !== 'off' && (
            <p className="ai-note">
              {t('자동 참고가 켜져 있으면 {0} 새 사진을 연결한 모델에 보내 검색어를 한 번 추출합니다. 추가 사용량이 발생합니다.', form.lookup === 'attach' ? t('이미지를 첨부할 때') : t('생성 요청을 보낼 때'))}
            </p>
          )}
          <div className="ai-config-privacy">
            <ShieldCheck />
            <p>
              {t('요청하면 입력 문장, 첨부 이미지, 현재 도판의 표시 이미지와 편집 데이터, 선택한 참고 자료가 {0}로 전송됩니다. 도판과 설정은 별도로 보관하며, 각 이미지 검토는 별도 요청입니다. 형식 오류가 발생하면 자동으로 재요청하지 않습니다. ', chat ? 'OpenAI' : t('지정한 서버'))}
              {chat && <>{t('{0}을 지워도 기기의 계정은 유지됩니다. ', desktop ? t('앱 설정') : t('브라우저 설정'))}</>}
              {chat && (
                <a href="https://openai.com/policies/privacy-policy/" target="_blank" rel="noreferrer">
                  {t('OpenAI 개인정보 처리방침')}
                </a>
              )}
            </p>
          </div>
        </div>
        <div className="ai-config-bottom">
          {(value.configured || value.access) && (
            <button
              className="ai-link"
              disabled={!!busy}
              onClick={() => {
                if (!confirm) return reset(true)
                void run('remove', async () => {
                  await clearConnection()
                  close()
                })
              }}
            >
              {confirm ? t('한 번 더 눌러 초기화') : desktop ? t('앱 연결 설정 초기화') : t('브라우저 설정 초기화')}
            </button>
          )}
          <span className="spacer" />
          <button className="ai-secondary" disabled={writing} onClick={close}>
            {desktop && !setup ? t('닫기') : t('취소')}
          </button>
          {(!desktop || setup) && (
            <button
              className="ai-action"
              onClick={apply}
              disabled={!!busy || (chat && (!active || !!active.welcome || !form.planModel || !choices.length))}
            >
              {busy === 'save' ? spinner : <Check />}{t('연결 설정 저장')}
            </button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
