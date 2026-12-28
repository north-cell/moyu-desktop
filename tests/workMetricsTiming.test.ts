import { describe, expect, it } from 'vitest'
import { nextWorkMetricsDelay } from '../src/renderer/src/hooks/useWorkMetrics'
import { calculateWorkMetrics } from '../src/shared/calculator'
import { defaultConfig } from '../src/shared/defaults'
import type { AppConfig } from '../src/shared/types'

const start = new Date('2026-01-09T09:00:00').getTime()

function dailyPay(amount: number) {
  const config = defaultConfig(new Date(start))
  config.schedule.respectCnHolidays = false
  config.income = { ...config.income, type: 'daily', amount }
  return config
}

function incomeChanges(
  config: AppConfig, from: number, duration: number,
  field: 'todayEarned' | 'monthEarned', decimals: number, frameMs = 1,
) {
  const changes: { elapsed: number; displayed: number }[] = []
  let displayed = Number(calculateWorkMetrics(new Date(from), config)[field].toFixed(decimals))
  let time = from

  while (time - from <= duration) {
    const metrics = calculateWorkMetrics(new Date(time), config)
    const value = Number(metrics[field].toFixed(decimals))
    if (value !== displayed) {
      changes.push({ elapsed: time - from, displayed: value })
      displayed = value
    }
    const target = time - from + nextWorkMetricsDelay(time, metrics)
    time = from + Math.floor(Math.ceil(target / frameMs) * frameMs)
  }
  return changes
}

describe('今日收入刷新', () => {
  it.each([[3, 270], [2, 2700]])('保留 %i 位小数时，每 %i 毫秒增加一格', (decimals, interval) => {
    const config = dailyPay(120)
    const scale = 10 ** decimals
    const changes = incomeChanges(config, start, 10 * interval, 'todayEarned', decimals)
    expect(changes).toHaveLength(10)
    changes.forEach(({ elapsed, displayed }, index) => {
      expect(displayed).toBe((index + 1) / scale)
      expect(Math.abs(elapsed - (index + 0.5) * interval)).toBeLessThanOrEqual(1)
    })
  })

  it('本月累计收入按自身的小数相位更新', () => {
    const config = dailyPay(120.001)
    const { monthEarned, monthEarningsPerMs } = calculateWorkMetrics(new Date(start), config)
    const firstBoundary = (Number(monthEarned.toFixed(2)) + 0.005 - monthEarned) / monthEarningsPerMs
    const interval = 0.01 / monthEarningsPerMs
    const changes = incomeChanges(config, start, 5 * interval, 'monthEarned', 2)
    expect(changes).toHaveLength(5)
    changes.forEach(({ elapsed, displayed }, index) => {
      expect(Math.abs(elapsed - (firstBoundary + index * interval))).toBeLessThanOrEqual(1)
      expect(displayed).toBe(Number((monthEarned + (index + 1) * 0.01).toFixed(2)))
    })
  })

  it('月薪 3800 元、23 个工作日时，千分位连续逐格更新且只受显示帧取整影响', () => {
    const time = new Date('2026-12-28T19:24:00').getTime()
    const config = dailyPay(0)
    config.income = { ...config.income, type: 'monthly', amount: 3800 }
    Object.assign(config.schedule, { workStart: '10:00', workEnd: '21:00', lunchBreakEnabled: false })
    const metrics = calculateWorkMetrics(new Date(time), config)
    expect(metrics.workdaysInMonth).toBe(23)
    const period = 0.001 / metrics.earningsPerMs
    expect(period).toBeCloseTo(239.684, 3)

    const frame = 1000 / 60
    const changes = incomeChanges(config, time, 6000, 'todayEarned', 3, frame)
    expect(changes.length).toBeGreaterThan(20)
    changes.slice(1).forEach(({ elapsed, displayed }, index) => {
      const previous = changes[index]
      expect(displayed - previous.displayed).toBeCloseTo(0.001, 8)
      expect(Math.abs(elapsed - previous.elapsed - period)).toBeLessThan(frame)
    })
  })

  it.each([
    ['08:59:59.750', 'before_work', 250],
    ['12:15:00.250', 'lunch', 750],
    ['18:15:00.250', 'off_work', 750],
  ])('%s 时不增加薪资并对齐下一秒', (clock, status, delay) => {
    const config = dailyPay(120)
    config.schedule.lunchBreakEnabled = true
    const time = new Date(`2026-01-09T${clock}`).getTime()
    const metrics = calculateWorkMetrics(new Date(time), config)
    expect(metrics).toMatchObject({ status, earningsPerMs: 0, monthEarningsPerMs: 0 })
    expect(nextWorkMetricsDelay(time, metrics)).toBe(delay)
    const next = calculateWorkMetrics(new Date(time + delay - 1), config)
    expect(next.todayEarned).toBe(metrics.todayEarned)
    expect(next.monthEarned).toBe(metrics.monthEarned)
  })

  it('前月夜班跨入本月后只有今日收入增长', () => {
    const config = dailyPay(120)
    Object.assign(config.schedule, { workStart: '22:00', workEnd: '06:00' })
    const metrics = calculateWorkMetrics(new Date('2026-10-01T02:00:00'), config)
    expect(metrics.earningsPerMs).toBeGreaterThan(0)
    expect(metrics.monthEarningsPerMs).toBe(0)
    expect(metrics.monthEarned).toBe(0)
  })
})
