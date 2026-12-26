import { t } from '../../src/i18n/index'
import { useEffect, useRef, useState } from 'react'
import { fitPlate, replaceArt, type Size } from '../../src/illustration/bitmap-edit'
import type { Tone } from '../../src/illustration/pixels'
import type { Ratio, Resolution } from '../../src/illustration/image-api'
import { illustrationPrompt, suggestedArtStyle, type ArtStyle } from '../../src/illustration/art-prompt'
import { prepareImage, readSample, processArt, type Bitmap } from './media'
import type { Session } from './IllustrationProvider'
import { metric } from '../workspace/analytics'
import { useArtConnection } from './art-connection'
import type { Ink } from './useInk'

export function useArtSource(s: Ink, page: Size, session: Session) {
  const connection = useArtConnection()
  const [prompt, type] = useState(session.prompt ?? '')
  const [selectedStyle, choose] = useState<ArtStyle>()
  const style = selectedStyle ?? suggestedArtStyle(prompt)
  const [selectedRatio, aspect] = useState<Ratio>()
  const [photoRatio, setPhotoRatio] = useState<Ratio>()
  const ratio = selectedRatio ?? (style === 'territory' ? (photoRatio ?? '4:3') : '3:2')
  const [resolution, quality] = useState<Resolution>('1K')
  const [arrows, keep] = useState(false)
  const [reference, ref] = useState(session.reference)
  useEffect(() => {
    setPhotoRatio(undefined)
    if (!reference || style !== 'territory' || selectedRatio) return
    const img = new Image()
    img.onload = () => {
      const k = img.naturalWidth / img.naturalHeight
      const variants: Ratio[] = ['1:1', '3:2', '2:3', '16:9', '4:3', '3:4']
      const score = (v: Ratio) => {
        const [w, h] = v.split(':').map(Number)
        return Math.abs(Math.log((k * h) / w))
      }
      setPhotoRatio(variants.sort((a, b) => score(a) - score(b))[0])
    }
    img.src = reference
    return () => {
      img.onload = null
    }
  }, [reference, style, selectedRatio])
  const [candidate, show] = useState<Bitmap>()
  const [progress, work] = useState<string>()
  const [elapsed, duration] = useState(0)
  const [alert, warn] = useState('')
  const [message, notify] = useState('')
  const control = useRef<AbortController | null>(null)
  const source = useRef<HTMLInputElement>(null)
  const target = useRef<'base' | 'ref'>('base')
  const open = (what: 'base' | 'ref' = 'base') => {
    target.current = what
    source.current?.click()
  }
  const h = s.m
  useEffect(() => {
    if (session.useSelection) void selection()
    return () => {
      control.current?.abort()
      control.current = null
    }
  }, [])
  useEffect(() => {
    if (!message) return
    const timer = window.setTimeout(() => notify(''), 4800)
    return () => window.clearTimeout(timer)
  }, [message])
  useEffect(() => {
    if (!progress) return
    duration(0)
    const start = Date.now()
    const timer = window.setInterval(() => duration(Math.floor((Date.now() - start) / 1000)), 1000)
    return () => window.clearInterval(timer)
  }, [!!progress])
  function cancel() {
    control.current?.abort()
    control.current = null
    work(undefined)
    notify(t('요청을 중지했습니다. 제공처에서 이미 처리 중이면 요금이 발생할 수 있습니다.'))
  }
  async function run(label: string, fn: (signal: AbortSignal) => Promise<void>) {
    if (control.current) return
    const ctrl = (control.current = new AbortController())
    work(label)
    duration(0)
    warn('')
    notify('')
    try {
      await fn(ctrl.signal)
    } catch (e) {
      if (!ctrl.signal.aborted) warn(e instanceof Error ? e.message : t('그림을 준비하지 못했습니다.'))
    } finally {
      if (control.current === ctrl) {
        control.current = null
        work(undefined)
      }
    }
  }
  function offer(art: Bitmap, generated = false) {
    if (h) {
      show(art)
      return
    }
    s.load(fitPlate(page, art, art.url, session.at))
    notify(
      generated
        ? style === 'territory'
          ? t('세력도 완성 · AI 주석 초안에서 두 지역의 이름이나 기호를 넣어 보세요.')
          : t('흑백 삽화 완성 · 대상을 눌러 지시선을 그려 보세요.')
        : t('그림을 넣었습니다. 아래 도구로 주석을 추가하세요.'),
    )
  }
  function accept(preserve: boolean) {
    if (!candidate || !h) return
    const next = replaceArt(h, candidate, candidate.url)
    if (!preserve) {
      next.notes = []
      delete next.annotations
    }
    s.load(next)
    show(undefined)
    notify(preserve ? t('배경을 교체했습니다. 지시선의 접점을 확인하세요.') : t('배경과 주석을 새로 시작합니다.'))
  }
  function file(f: File, what = target.current) {
    return run(t('이미지를 여는 중'), async (signal) => {
      const art = await prepareImage(f, what === 'ref' ? 'reference' : 'plate')
      signal.throwIfAborted()
      if (what === 'ref') {
        ref(art.url)
        s.left('generate')
      } else offer(art)
    })
  }
  function selection() {
    const frame = session.selection
    if (!frame) return
    return run(t('선택한 부분을 가져오는 중'), async (signal) => {
      const { selectionArtwork } = await import('../ai/proof')
      const url = await selectionArtwork(frame, signal)
      signal.throwIfAborted()
      if (!url) throw Error(t('선택한 요소가 종이 안에 있는지 확인해 주세요.'))
      ref(url)
    })
  }
  function annotate() {
    if (!reference) return
    return run(t('참고 이미지를 여는 중'), async (signal) => {
      const art = await prepareImage(reference)
      signal.throwIfAborted()
      offer(art)
    })
  }
  function sample(i: number) {
    return run(t('예시를 여는 중'), async (signal) => {
      const plate = await readSample(i, page, session.at)
      signal.throwIfAborted()
      s.load(plate)
    })
  }
  function process(mode: Tone | 'trim') {
    return run(t('그림을 정리하는 중'), async (signal) => {
      if (!h) return
      const next = await processArt(h, mode)
      signal.throwIfAborted()
      s.change(next)
      s.reset()
      s.mode('edit')
    })
  }
  function generate() {
    if (connection.busy) return
    if (!connection.active) {
      s.left('settings')
      return
    }
    return run(t('삽화 요청을 준비하는 중'), async (signal) => {
      const input = reference ? (await prepareImage(reference, 'reference')).url : undefined
      signal.throwIfAborted()
      const job = illustrationPrompt(prompt, style, !!input, arrows)
      work(input ? t('참고 그림을 바탕으로 다시 그리는 중') : t('평가원식 삽화를 그리는 중'))
      const { wire } = connection.current
      try {
        const raw = await connection.run({ prompt: job, reference: input, ratio, resolution }, signal)
        signal.throwIfAborted()
        work(t('인쇄용 흑백으로 정리하는 중'))
        const art = await prepareImage(raw, 'exam')
        signal.throwIfAborted()
        offer(art, true)
        metric('Illustration API', { wire, result: input ? 'edited' : 'created' })
      } catch (e) {
        metric('Illustration API', { wire, result: signal.aborted ? 'cancelled' : 'error' })
        throw e
      }
    })
  }
  return {
    connection,
    prompt,
    type,
    style,
    choose,
    ratio,
    aspect,
    resolution,
    quality,
    arrows,
    keep,
    reference,
    ref,
    selection: session.selection ? selection : undefined,
    annotate,
    candidate,
    show,
    accept,
    progress,
    elapsed,
    alert,
    warn,
    message,
    notify,
    source,
    open,
    file,
    cancel,
    sample,
    process,
    generate,
    run,
  }
}
export type Art = ReturnType<typeof useArtSource>
