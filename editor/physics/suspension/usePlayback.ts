import { useEffect, useRef, useState } from 'react'
import { duration } from '../../../src/physics/suspension/types'

export type Playback = ReturnType<typeof usePlayback>

/** The clock belongs to the view. It never enters autosave or undo history. */
export function usePlayback(initial: number) {
  const [time, set] = useState(initial)
  const [playing, play] = useState(false)
  const [rate, setRate] = useState(1)
  const [loop, repeat] = useState(false)
  const cursor = useRef(initial)
  function seek(t: number) {
    play(false)
    set(cursor.current = Math.max(0, Math.min(duration, t)))
  }
  function toggle() {
    if (!playing && cursor.current >= duration) seek(0)
    play(!playing)
  }
  useEffect(() => {
    if (!playing) return
    let previous = performance.now()
    let handle = requestAnimationFrame(tick)
    function tick(now: number) {
      const value = cursor.current + Math.max(0, now - previous) * rate / 1000
      previous = now
      const reached = value >= duration
      set(cursor.current = reached ? (loop ? value % duration : duration) : value)
      if (reached && !loop) play(false)
      else handle = requestAnimationFrame(tick)
    }
    const pause = () => { if (document.hidden) play(false) }
    document.addEventListener('visibilitychange', pause)
    return () => {
      cancelAnimationFrame(handle)
      document.removeEventListener('visibilitychange', pause)
    }
  }, [playing, rate, loop])
  return { time, seek, toggle, playing, rate, setRate, loop, repeat }
}
