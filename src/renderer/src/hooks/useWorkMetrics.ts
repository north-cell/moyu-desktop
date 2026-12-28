import { useEffect, useMemo, useState } from 'react'
import { calculateWorkMetrics } from '../../../shared/calculator'
import type { AppConfig } from '../../../shared/types'

export function useWorkMetrics(config: AppConfig) {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    let timer: number
    function tick() {
      const time = Date.now()
      setNow(new Date(time))
      timer = window.setTimeout(tick, 200 - time % 200)
    }
    function refresh() {
      window.clearTimeout(timer)
      if (!document.hidden) tick()
    }
    tick()
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])

  const metrics = useMemo(() => calculateWorkMetrics(now, config), [now, config])
  return { now, metrics }
}
