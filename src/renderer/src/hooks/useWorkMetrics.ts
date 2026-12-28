import { useEffect, useMemo, useState } from 'react'
import { calculateWorkMetrics } from '../../../shared/calculator'
import type { AppConfig, WorkMetrics } from '../../../shared/types'

const METRICS_INTERVAL_MS = 200
const MIN_INCOME_INTERVAL_MS = 17

function nextIncomeDelay(amount: number, rate: number, decimals: number) {
  const step = 10 ** -decimals
  if (step / rate < MIN_INCOME_INTERVAL_MS) return MIN_INCOME_INTERVAL_MS

  const displayed = Number(amount.toFixed(decimals))
  const threshold = displayed + step / 2
  // Sample just after the rounding threshold, even when it falls on a whole millisecond.
  return Math.max(1, Math.floor((threshold - amount) / rate) + 1)
}

export function nextWorkMetricsDelay(time: number, { todayEarned, earningsPerMs }: WorkMetrics) {
  const nextRegularUpdate = METRICS_INTERVAL_MS - time % METRICS_INTERVAL_MS
  if (!(earningsPerMs > 0)) return nextRegularUpdate

  return Math.min(
    nextRegularUpdate,
    nextIncomeDelay(todayEarned, earningsPerMs, 3), // Desktop widget and preview
    nextIncomeDelay(todayEarned, earningsPerMs, 2), // Daily overview
  )
}

export function useWorkMetrics(config: AppConfig) {
  const [now, setNow] = useState(() => new Date())
  const metrics = useMemo(() => calculateWorkMetrics(now, config), [now, config])

  useEffect(() => {
    if (document.hidden) return
    const time = now.getTime()
    const delay = nextWorkMetricsDelay(time, metrics)
    const renderTime = Math.max(0, Date.now() - time)
    const timer = window.setTimeout(() => {
      if (!document.hidden) setNow(new Date())
    }, Math.max(0, delay - renderTime))
    return () => window.clearTimeout(timer)
  }, [now, metrics])

  useEffect(() => {
    function refresh() {
      if (!document.hidden) setNow(new Date())
    }
    document.addEventListener('visibilitychange', refresh)
    return () => document.removeEventListener('visibilitychange', refresh)
  }, [])

  return { now, metrics }
}
