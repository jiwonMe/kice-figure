import { useState } from 'react'
import { LoaderCircle, ImagePlus, Paperclip, X, Maximize2 } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../components/ui/dialog'
import { supported } from './useImageInputs'
import type { Assistant } from './useAssistant'

export function AttachmentButton({ ai }: { ai: Assistant }) {
  const { files } = ai
  const upload = () => files.picker.current?.click()
  return (
    <>
      <button
        className="ai-add-image"
        aria-label="이미지 첨부"
        title={files.full ? '첨부는 최대 4장입니다' : '이미지 첨부 · 끌어놓기 또는 ⌘ / Ctrl V'}
        disabled={ai.busy || files.full}
        onClick={upload}
      >
        <Paperclip />
        {files.items.length ? files.items.length + '/4' : '이미지'}
      </button>
      <input
        hidden
        type="file"
        name="attachment"
        aria-label="첨부할 이미지 파일"
        multiple
        accept={supported}
        ref={files.picker}
        onChange={(e) => {
          files.add(Array.from(e.target.files ?? []))
          e.target.value = ''
          ai.textRef.current?.focus()
        }}
      />
    </>
  )
}
export function Attachments({ ai }: { ai: Assistant }) {
  const { files } = ai
  const [opened, preview] = useState<string>()
  const [large, zoom] = useState(false)
  const active = files.images.find((v) => v.id === opened)
  return (
    <>
      {files.issue && (
        <div className="ai-file-issue" role="alert">
          <span>{files.issue}</span>
          <button aria-label="첨부 안내 닫기" onClick={files.dismiss}>
            <X />
          </button>
        </div>
      )}
      {!!files.items.length && (
        <>
          <div className="ai-attachments" aria-label="첨부 이미지" role="group">
            {files.items.map((item, i) => (
              <div key={item.id}>
                {item.src ? (
                  <button
                    className="ai-attachment"
                    aria-label={'첨부 이미지 ' + (i + 1) + ' 확대'}
                    onClick={() => {
                      preview(item.id)
                      zoom(false)
                    }}
                    title={item.name}
                  >
                    <img draggable={false} alt={item.name} src={item.src} />
                    <span>{i + 1}</span>
                    <Maximize2 />
                  </button>
                ) : (
                  <LoaderCircle aria-label="이미지 준비 중" className="ai-spin" />
                )}
                {!ai.busy && (
                  <button
                    className="ai-detach"
                    aria-label={'첨부 이미지 ' + (i + 1) + ' 삭제'}
                    title="첨부 삭제"
                    onClick={() => files.remove(item.id)}
                  >
                    <X />
                  </button>
                )}
              </div>
            ))}
            {!files.full && !ai.busy && (
              <button
                className="ai-attach-more"
                title="이미지 더 첨부"
                aria-label="이미지 더 첨부"
                onClick={() => files.picker.current?.click()}
              >
                <ImagePlus />
              </button>
            )}
          </div>
          <p className="ai-file-note">
            {files.pending
              ? '이미지 준비 중…'
              : ai.busy
                ? '첨부 이미지를 참고하고 있습니다.'
                : ai.current
                  ? '다음 요청에도 첨부됩니다. 제외하려면 ×를 누르세요.'
                  : '첨부 이미지는 요청과 함께 모델로 전송됩니다.'}
          </p>
        </>
      )}
      {active && (
        <Dialog
          open
          onOpenChange={(v) => {
            if (!v) preview(undefined)
          }}
        >
          <DialogContent className="ai-photo" onOpenAutoFocus={(e) => e.preventDefault()}>
            <DialogTitle>{active.name}</DialogTitle>
            <DialogDescription>
              첨부 이미지 {files.images.indexOf(active) + 1} · {active.width} × {active.height} px
            </DialogDescription>
            <div className="ai-photo-scroll">
              <button
                data-zoom={large}
                aria-label={large ? '화면에 맞추기' : '첨부 이미지 확대 보기'}
                onClick={() => zoom(!large)}
              >
                <img src={active.src} draggable={false} alt={active.name} />
              </button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  )
}
