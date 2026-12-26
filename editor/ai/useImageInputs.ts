import { t as tr } from '../../src/i18n/index'
import { imageDescriptor } from '../../src/assistant/visual'
import { useEffect, useRef, useState, useMemo, type ClipboardEvent, type DragEvent } from 'react'
import { attachmentLimit } from '../../src/assistant/protocol'
import { unique } from '../workspace/local-figures'

export type Attachment = {
  signature?: Uint8Array
  id: string
  name: string
  src: string
  width: number
  height: number
}
const types = ['png', 'jpeg', 'jpg', 'webp', 'avif', 'gif', 'heic', 'heif', 'bmp']
export const supported = types.map((t) => 'image/' + t).join(',')
const isImage = (file: File) =>
  file.type
    ? types.some((t) => file.type === 'image/' + t)
    : /\.(png|jpe?g|webp|avif|gif|heic|heif|bmp)$/i.test(file.name)
type Pending = { id: string; name: string; src?: undefined }
type Item = Attachment | Pending
const loaded = (v: Item): v is Attachment => !!v.src

// Decode on the user's device. Only the resized pixels on paper white are
// sent to the model, never a filesystem path, filename, URL or EXIF metadata.
async function convert(file: File, pending: Pending): Promise<Attachment> {
  if (!isImage(file)) throw Error(tr('PNG, JPEG 또는 WebP 같은 이미지 파일을 선택하세요.'))
  if (file.size > 20 * 1024 * 1024) throw Error(tr('이미지 한 장의 크기는 20MB 이하여야 합니다.'))
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const w = image.naturalWidth,
      h = image.naturalHeight
    if (!w || !h) throw Error()
    const canvas = document.createElement('canvas')
    let ratio = Math.min(1, 1800 / Math.max(w, h))
    for (let i = 0; i < 3; i++) {
      canvas.width = Math.max(1, Math.round(w * ratio))
      canvas.height = Math.max(1, Math.round(h * ratio))
      const g = canvas.getContext('2d')
      if (!g) throw Error()
      g.fillStyle = '#fff'
      g.fillRect(0, 0, canvas.width, canvas.height)
      g.imageSmoothingQuality = 'high'
      g.drawImage(image, 0, 0, canvas.width, canvas.height)
      let src = canvas.toDataURL('image/png')
      if (src.length > 2400000) src = canvas.toDataURL('image/jpeg', 0.92 - i * 0.06)
      if (src.length < 2400000 && src.startsWith('data:image/'))
        return {
          ...pending,
          signature: imageDescriptor(g.getImageData(0, 0, canvas.width, canvas.height)),
          src,
          width: canvas.width,
          height: canvas.height,
        }
      ratio *= 0.8
    }
    throw Error()
  } catch {
    throw Error(tr('이미지를 읽지 못했습니다. PNG 또는 JPEG로 바꿔 다시 첨부하세요.'))
  } finally {
    URL.revokeObjectURL(url)
  }
}
export function useImageInputs(busy: boolean) {
  const [items, set] = useState<Item[]>([])
  const [issue, warn] = useState('')
  const [over, highlight] = useState(false)
  const current = useRef<Item[]>([])
  const chain = useRef(Promise.resolve())
  const picker = useRef<HTMLInputElement>(null)
  function change(next: Item[]) {
    current.current = next
    set(next)
  }
  useEffect(
    () => () => {
      current.current = []
    },
    [],
  )
  function add(files: File[]) {
    if (!files.length) return
    if (busy) {
      warn(tr('진행 중인 작업이 끝나면 다음 요청에 이미지를 첨부할 수 있습니다.'))
      return
    }
    warn('')
    const free = attachmentLimit - current.current.length
    if (files.length > free)
      warn(tr('첨부 이미지는 최대 {0}장입니다. 초과한 이미지는 제외했습니다.', attachmentLimit))
    const batch = files
      .slice(0, free)
      .map((file) => ({ file, item: { id: unique(), name: file.name || tr('붙여넣은 이미지') } }))
    change([...current.current, ...batch.map((b) => b.item)])
    // Serial decoding bounds memory for a group of high-resolution photos.
    for (const { file, item } of batch) {
      chain.current = chain.current.then(async () => {
        if (!current.current.includes(item)) return
        try {
          const result = await convert(file, item)
          if (current.current.includes(item)) change(current.current.map((v) => (v === item ? result : v)))
        } catch (e) {
          if (!current.current.includes(item)) return
          change(current.current.filter((v) => v !== item))
          warn(item.name + ' · ' + (e instanceof Error ? e.message : tr('첨부할 수 없습니다.')))
        }
      })
    }
  }
  function remove(id: string) {
    change(current.current.filter((v) => v.id !== id))
    warn('')
  }
  function clear() {
    change([])
    warn('')
  }
  const drag = (e: DragEvent) => {
    if (!e.dataTransfer.types.includes('Files')) return
    e.preventDefault()
    e.stopPropagation()
    e.dataTransfer.dropEffect = busy ? 'none' : 'copy'
    highlight(!busy)
  }
  const handlers = {
    onPaste: (e: ClipboardEvent) => {
      const files = Array.from(e.clipboardData.files)
      if (!files.length) return
      e.preventDefault()
      e.stopPropagation()
      add(files)
    },
    onDragOver: drag,
    onDragEnter: drag,
    onDragLeave: (e: DragEvent) => {
      if (!(e.relatedTarget instanceof Node) || !e.currentTarget.contains(e.relatedTarget)) highlight(false)
    },
    onDrop: (e: DragEvent) => {
      highlight(false)
      if (!e.dataTransfer.types.includes('Files')) return
      e.preventDefault()
      e.stopPropagation()
      add(Array.from(e.dataTransfer.files))
    },
  }
  const images = useMemo(() => items.filter(loaded), [items])
  return {
    images,
    items,
    add,
    clear,
    remove,
    over,
    handlers,
    issue,
    picker,
    dismiss: () => warn(''),
    pending: images.length < items.length,
    full: items.length >= attachmentLimit,
  }
}
