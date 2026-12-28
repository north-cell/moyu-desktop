import { describe, expect, it } from 'vitest'
import { nextWorkMetricsDelay } from '../src/renderer/src/hooks/useWorkMetrics'
import { calculateWorkMetrics } from '../src/shared/calculator'
import { defaultConfig } from '../src/shared/defaults'

const start = new Date('2026-01-09T09:00:00').getTime()

function dailyPay(amount: number) {
  const config = defaultConfig(new Date(start))
  config.income = { ...config.income, type: 'daily', amount }
  return config
}

describe('今日收入刷新', () => {
  it.each([[3, 270], [2, 2700]])('保留 %i 位小数时，每 %i 毫秒增加一格', (decimals, interval) => {
    const config = dailyPay(120)
    const scale = 10 ** decimals
    let time = start
    let displayed = 0

    for (let change = 0; change < 10; change++) {
      const threshold = start + (change + 0.5) * interval
      while (time <= threshold + 1) {
        const metrics = calculateWorkMetrics(new Date(time), config)
        const value = Number(metrics.todayEarned.toFixed(decimals))
        if (value !== displayed) {
          expect(value).toBe((change + 1) / scale)
          expect(Math.abs(time - threshold)).toBeLessThanOrEqual(1)
          displayed = value
          break
        }
        time += nextWorkMetricsDelay(time, metrics)
      }
      expect(displayed).toBe((change + 1) / scale)
    }
  })

  it('午休时暂停收入刷新，倒计时照常更新', () => {
    const config = dailyPay(120)
    config.schedule.lunchBreakEnabled = true
    const time = new Date('2026-01-09T12:15:00').getTime()
    const metrics = calculateWorkMetrics(new Date(time), config)
    expect(metrics.status).toBe('lunch')
    expect(nextWorkMetricsDelay(time, metrics)).toBe(200)
  })
})
