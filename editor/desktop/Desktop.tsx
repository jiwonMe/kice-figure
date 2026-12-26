import { t, localeTag } from '../../src/i18n/index'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { Check, Copy, FileJson, FolderOpen, LoaderCircle, Plug, RefreshCw, Send } from 'lucide-react'
import type { ConnectionInfo, DesktopEvent, OpenFile } from '../../desktop/api'
import type { DocumentWorkspace } from '../workspace/useDocuments'
import { edit } from '../../desktop/mcp/editing'
import { layerIds } from '../canvas/selection'
import type { Frame } from '../workspace/useDocuments'
import { ConnectionDialog } from '../ai/ConnectionDialog'
import { useConnection } from '../ai/connection'
import { Button } from '../components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../components/ui/dialog'
import './desktop.css'

export function importFiles(desk: DocumentWorkspace, files: OpenFile[]) {
  return desk.upload(files.map(({ name, text, token }) => Object.assign(new File([text], name), { diskToken: token })))
}

export function Desktop({ desk }: { desk: DocumentWorkspace }) {
  const [visible, show] = useState<'mcp' | 'chatgpt'>()
  const ai = useConnection()
  const [sharing, share] = useState<string>()
  const live = useRef<{ tab: string; frame?: Frame; revision?: string } | undefined>(undefined)
  const writing = useRef(false)
  async function toggle() {
    const tab = desk.current?.id
    if (!tab) return
    const enable = !live.current
    live.current = enable ? { tab } : undefined
    share(enable ? tab : undefined)
    try { await window.figureStudio!.enableCanvas(enable) }
    catch (e) { live.current = undefined; share(undefined); throw e }
  }
  useEffect(() => {
    if (sharing && sharing !== desk.current?.id) {
      live.current = undefined
      share(undefined)
      void window.figureStudio!.enableCanvas(false)
    }
  }, [desk.current?.id, sharing])
  const canvas = useEffectEvent(async (event: Extract<DesktopEvent, {canvas: string}>) => {
    const reply = window.figureStudio!.canvasReply
    const session = live.current
    const tab = desk.current
    if (!session || !tab || tab.id !== session.tab || !tab.control.current || writing.current)
      return reply(event.canvas)
    const snapshot = () => tab.control.current?.snapshot().frame
    const frame = snapshot()!
    const valid = () => live.current === session && frame === snapshot()
    try {
      if (event.edit) {
        if (!session.revision || session.revision !== event.edit.revision || session.frame !== frame ||
          document.querySelector('[role="dialog"]')) return reply(event.canvas)
        writing.current = true
        const doc = edit(frame.doc, event.edit.change, frame.hidden)
        if (!await tab.control.current.canvasEdit(doc, valid)) return reply(event.canvas)
        for (let i = 0; i < 60 && valid(); i++) await new Promise(requestAnimationFrame)
        if (snapshot() === frame) return reply(event.canvas)
      }
      const next = snapshot()
      if (live.current !== session || !next) return reply(event.canvas)
      if (session.frame !== next) {
        session.frame = next
        session.revision = crypto.randomUUID()
      }
      reply(event.canvas, { revision: session.revision!, figure: next.doc, hidden: [...next.hidden], selected: layerIds(next) })
    } catch { reply(event.canvas) }
    finally { writing.current = false }
  })
  const receive = useEffectEvent((event: DesktopEvent) => {
    if ('canvas' in event) { void canvas(event); return }
    if ('presentation' in event) {
      if (visible === 'mcp') show(undefined)
      const { name, text } = event.file
      // Open an independent editable tab, with no token to overwrite the shared file.
      void desk.open(name.replace(/\.figure\.json$/, ''), Promise.resolve().then(() => JSON.parse(text))).then(
        () => requestAnimationFrame(() => window.figureStudio!.displayed(event.presentation, true)),
        () => window.figureStudio!.displayed(event.presentation, false),
      )
      return
    }
    if ('files' in event) {
      void importFiles(desk, event.files)
      return
    }
    const current = desk.current
    if (!current || document.querySelector('[role="dialog"]')) return
    const control = current.control.current
    switch (event.command) {
      case 'new': void desk.create(); break
      case 'open': control?.openJSON(); break
      case 'save': control?.saveFile(); break
      case 'saveAs': control?.exportJSON(); break
      case 'svg': control?.exportSVG(); break
      case 'close': void desk.close([current.id]); break
      case 'library': control?.library(); break
      case 'chatgpt':
      case 'mcp': show(event.command); break
    }
  })
  useEffect(() => {
    const unsubscribe = window.figureStudio!.subscribe(event => receive(event))
    const open = () => show('mcp')
    const connect = () => show('chatgpt')
    window.addEventListener('studio:mcp', open)
    window.addEventListener('studio:chatgpt', connect)
    return () => {
      unsubscribe()
      window.removeEventListener('studio:mcp', open)
      window.removeEventListener('studio:chatgpt', connect)
    }
  }, [])
  const close = () => show(undefined)
  if (visible === 'chatgpt' && !ai.loading)
    return <ConnectionDialog value={{ ...ai, channel: 'chatgpt' }} close={close} saved={close} />
  if (visible === 'mcp') return <McpDialog desk={desk} close={close} sharing={!!sharing} toggle={toggle} />
  return sharing ? <button className="mcp-live" onClick={() => void toggle()}>{t('MCP 편집 중 · 공유 종료')}</button> : null
}

function McpDialog({ desk, close, sharing, toggle }: {
  desk: DocumentWorkspace; close: () => void; sharing: boolean; toggle: () => Promise<void>
}) {
  const studio = window.figureStudio!
  const [info, update] = useState<ConnectionInfo>()
  const [mode, select] = useState<'json' | 'toml'>('json')
  const [busy, working] = useState('')
  const [message, notify] = useState('')
  const [error, warn] = useState('')
  async function run(action: string, task: () => Promise<void>) {
    working(action)
    notify('')
    warn('')
    try { await task() }
    catch (e) {
      const reason = e instanceof Error ? e.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '') : String(e)
      warn(action === 'copy' ? t('설정을 직접 선택해 복사하세요.') : reason)
    } finally { working('') }
  }
  const refresh = async () => update(await studio.connection())
  useEffect(() => { void run('load', refresh) }, [])
  return (
    <Dialog open onOpenChange={v => !v && close()}>
      <DialogContent className="mcp-dialog">
        <header>
          <DialogTitle>{t('로컬 MCP 서버')}</DialogTitle>
          <DialogDescription>
            {t('연결한 AI에서 기출을 검색하고 도판을 검증하거나 PNG와 SVG로 만들 수 있습니다.')}
          </DialogDescription>
        </header>
        <section>
          <div className="mcp-line">
            <h3>{t('클라이언트 설정')}</h3>
            <div className="mcp-modes" role="group" aria-label={t('설정 형식')}>
              <button aria-pressed={mode === 'json'} onClick={() => select('json')}>JSON</button>
              <button aria-pressed={mode === 'toml'} onClick={() => select('toml')}>Codex · TOML</button>
            </div>
          </div>
          <textarea aria-label={t('MCP 설정')} spellCheck={false} readOnly value={info?.[mode] ?? ''} />
          <div className="mcp-line">
            <Button variant="outline" size="sm" disabled={!!busy || !info} onClick={() => run('test', async () => {
              const count = await studio.check()
              notify(t('연결 성공 · 도구 {0}개를 확인했습니다.', count))
            })}>
              {busy === 'test' ? <LoaderCircle className="animate-spin" /> : <Plug />}{t('연결 테스트')}
            </Button>
            <Button size="sm" disabled={!!busy || !info} onClick={() => run('copy', async () => {
              await navigator.clipboard.writeText(info![mode])
              notify(t('설정을 복사했습니다. MCP 클라이언트에 붙여 넣으세요.'))
            })}><Copy />{t('설정 복사')}</Button>
          </div>
          <p>{t('앱을 설치할 위치로 옮긴 뒤 설정을 복사하세요. 클라이언트가 필요할 때 서버를 실행하며, 앱을 닫아도 사용할 수 있습니다.')}</p>
        </section>
        <section>
          <div className="mcp-line">
            <h3>{t('실시간 편집')}</h3>
            <Button size="sm" variant="secondary" disabled={!!busy || !desk.current} onClick={() => run('canvas', async () => {
              await toggle()
              if (!sharing) close()
            })}>{sharing ? t('공유 종료') : t('현재 탭 편집 허용')}</Button>
          </div>
          <p>{t('허용하면 연결한 AI가 숨긴 레이어를 포함한 현재 도판을 읽고 직접 수정합니다. 탭을 전환하면 공유가 끝납니다. 변경은 실행 취소할 수 있습니다.')}</p>
        </section>
        <section>
          <div className="mcp-line">
            <h3>{t('공유 폴더')}</h3>
            <Button variant="ghost" size="xs" disabled={!!busy} onClick={() => run('folder', studio.showFolder)}>
              <FolderOpen />{t('폴더 열기')}
            </Button>
            <Button variant="ghost" size="icon-xs" aria-label={t('공유 폴더 새로고침')} disabled={!!busy} onClick={() => run('load', refresh)}>
              <RefreshCw className={busy === 'load' ? 'animate-spin' : ''} />
            </Button>
          </div>
          <p>{t('AI가 만든 도판은 새 편집 탭에서 열립니다. 실시간 편집을 끄면 이 폴더의 Figure JSON만 공유합니다. 현재 도판을 보내면 숨긴 레이어도 공유됩니다.')}</p>
          <div className="mcp-files scroll">
            {info && !info.files.length && <span>{t('아직 공유한 도판이 없습니다.')}</span>}
            {info?.files.map(({ name, modified }) =>
              <button key={name} disabled={!!busy} title={name} onClick={() => run('read', async () => {
                await importFiles(desk, [await studio.read(name)])
                close()
              })}>
                <FileJson /><span>{name}</span>
                <time>{new Date(modified).toLocaleDateString(localeTag())}</time>{t('열기')}
              </button>,
            )}
          </div>
          <Button variant="secondary" size="sm" disabled={!!busy || !info} onClick={() => run('share', async () => {
            const control = desk.current!.control.current!
            await control.ready()
            const { frame, title } = desk.current!.control.current!.snapshot()
            await studio.share(title, JSON.stringify(frame.doc))
            await refresh()
            notify(t('현재 도판의 사본을 공유 폴더에 저장했습니다.'))
          })}><Send />{t('현재 도판 보내기')}</Button>
        </section>
        {error ? <p role="alert">{error}</p> : <p role="status">{message && <Check />}{message}</p>}
      </DialogContent>
    </Dialog>
  )
}
