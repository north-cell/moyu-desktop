import { useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { calculateWorkMetrics } from '../../../shared/calculator'
import type { AppConfig, WorkMetrics } from '../../../shared/types'

const SECOND_MS = 1000
const MIN_INCOME_INTERVAL_MS = 17
const FRAME_WINDOW_MS = 32
const EARLY_WAKE_MS = 24
const WALL_CLOCK_DRIFT_MS = 500

function nextIncomeDelay(amount: number, rate: number, decimals: number) {
  if (rate <= 0) return Infinity
  const step = 10 ** -decimals
  if (step / rate < MIN_INCOME_INTERVAL_MS) return MIN_INCOME_INTERVAL_MS

  const displayed = Number(amount.toFixed(decimals))
  const threshold = displayed + step / 2
  // Sample just after the rounding threshold, even when it falls on a whole millisecond.
  return Math.max(1, Math.floor((threshold - amount) / rate) + 1)
}

export function nextWorkMetricsDelay(time: number, metrics: WorkMetrics) {
  const { countdownMs, todayEarned, earningsPerMs, monthEarned, monthEarningsPerMs } = metrics
  const nextSecond = countdownMs > 0 ? (countdownMs - 1) % SECOND_MS + 1 : SECOND_MS - time % SECOND_MS
  return Math.min(
    nextSecond,
    nextIncomeDelay(todayEarned, earningsPerMs, 3), // Desktop widget and preview
    nextIncomeDelay(todayEarned, earningsPerMs, 2), // Daily overview
    nextIncomeDelay(monthEarned, monthEarningsPerMs, 2),
  )
}

export function useWorkMetrics(config: AppConfig) {
  const [now, setNow] = useState(() => new Date())
  const [visible, setVisible] = useState(false)
  const origin = useRef(0)
  const metrics = useMemo(() => calculateWorkMetrics(now, config), [now, config])

  useEffect(() => {
    let windowVisible = false
    let wasVisible = false
    function updateVisibility() {
      const isVisible = windowVisible && !document.hidden
      if (isVisible === wasVisible) return
      wasVisible = isVisible
      if (isVisible) {
        const time = Date.now()
        origin.current = time - performance.now()
        setNow(new Date(time))
      }
      setVisible(isVisible)
    }
    const unsubscribe = window.api.onWindowVisibilityChanged(value => {
      windowVisible = value
      updateVisibility()
    })
    document.addEventListener('visibilitychange', updateVisibility)
    return () => {
      unsubscribe()
      document.removeEventListener('visibilitychange', updateVisibility)
    }
  }, [])

  useEffect(() => {
    if (!visible) return
    const time = now.getTime()
    const target = time + nextWorkMetricsDelay(time, metrics)
    let timeout: number | undefined
    let frame: number | undefined

    function checkFrame() {
      const elapsed = performance.now()
      const wallTime = Date.now()
      let current = origin.current + elapsed
      if (Math.abs(wallTime - current) > WALL_CLOCK_DRIFT_MS) {
        origin.current = wallTime - elapsed
        current = wallTime
      } else if (current < target) {
        queueFrame()
        return
      }
      // Commit before this frame is painted.
      flushSync(() => setNow(new Date(current)))
    }

    function queueFrame() {
      frame = window.requestAnimationFrame(checkFrame)
    }

    const delay = target - (origin.current + performance.now())
    if (delay > FRAME_WINDOW_MS) timeout = window.setTimeout(queueFrame, delay - EARLY_WAKE_MS)
    else queueFrame()

    return () => {
      if (timeout !== undefined) window.clearTimeout(timeout)
      if (frame !== undefined) window.cancelAnimationFrame(frame)
    }
  }, [visible, now, metrics])

  return { now, metrics }
}
