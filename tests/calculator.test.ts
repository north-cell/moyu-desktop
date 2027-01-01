import { describe, expect, it } from 'vitest'
import { calculateAnniversary, calculateWorkMetrics, dailyWage, daysToPayday, formatCountdown, isWorkday, nextRestDay, workdaysInMonth, workInterval } from '../src/shared/calculator'
import { defaultConfig } from '../src/shared/defaults'
import { upcomingHolidays } from '../src/shared/holidays'
import type { IncomeType, WorkdayPreset } from '../src/shared/types'

const at = (date: string, time = '00:00:00') => new Date(`${date}T${time}`)
const config = () => {
  const value = defaultConfig(at('2026-01-05'))
  value.schedule.respectCnHolidays = false
  value.income = { type: 'daily', amount: 180, payday: 31 }
  return value
}

describe('排班与调休', () => {
  it.each<[WorkdayPreset, boolean, boolean]>([
    ['daily', true, true], ['double', false, false], ['single', true, false],
    ['alternate', true, false], ['custom', false, true],
  ])('%s 的周六与周日', (preset, saturday, sunday) => {
    const schedule = { ...config().schedule, preset, workdays: [0] }
    expect(isWorkday(at('2026-01-10'), schedule)).toBe(saturday)
    expect(isWorkday(at('2026-01-11'), schedule)).toBe(sunday)
  })

  it('大小周在锚点前后交替', () => {
    const schedule = { ...config().schedule, preset: 'alternate' as const }
    expect(isWorkday(at('2026-01-03'), schedule)).toBe(false)
    expect(isWorkday(at('2026-01-17'), schedule)).toBe(false)
    expect(isWorkday(at('2026-01-24'), schedule)).toBe(true)
    expect(isWorkday(at('2026-01-10'), { ...schedule, alternateAnchorIsBigWeek: false })).toBe(false)
  })

  it.each([
    ['2025-10-06', false], ['2025-09-28', true], ['2026-02-23', false], ['2026-02-28', true],
    ['2027-01-01', false], ['2027-01-31', true], ['2027-02-13', false], ['2027-02-14', true],
  ] as const)('官方放假 / 补班 %s', (date, expected) => {
    expect(isWorkday(at(date), { ...config().schedule, respectCnHolidays: true })).toBe(expected)
  })

  it('每天排班尊重调休开关并报告未来两周无休', () => {
    const schedule = { ...config().schedule, preset: 'daily' as const }
    expect(nextRestDay(at('2026-12-28'), schedule)).toBeNull()
    expect(nextRestDay(at('2026-12-28'), { ...schedule, respectCnHolidays: true })?.days).toBe(4)
  })

  it('休息日当天归零', () => {
    expect(nextRestDay(at('2026-01-10'), config().schedule)?.days).toBe(0)
  })

  it.each([['2024-02-01', 29], ['2025-02-01', 28]])('自然月天数 %s', (date, count) => {
    expect(workdaysInMonth(at(date), { ...config().schedule, preset: 'daily' })).toBe(count)
  })
})

describe('工作时间和赚薪', () => {
  it.each([
    ['2026-01-09', '08:00:00', 'before_work', 0, 0, 3_600_000],
    ['2026-01-09', '09:00:00', 'working', 0, 0, 32_400_000],
    ['2026-01-09', '13:30:00', 'working', 0.5, 90, 16_200_000],
    ['2026-01-09', '18:00:00', 'off_work', 1, 180, 0],
    ['2026-01-10', '12:00:00', 'rest', 0, 0, 0],
  ] as const)('%s %s → %s', (date, time, status, progress, earned, countdown) => {
    expect(calculateWorkMetrics(at(date, time), config())).toMatchObject({
      status, progress, todayEarned: earned, countdownMs: countdown,
    })
  })

  it('午休期间固定进度和收入，倒计时继续', () => {
    const value = config()
    value.schedule.lunchBreakEnabled = true
    const start = calculateWorkMetrics(at('2026-01-09', '12:00:00'), value)
    const middle = calculateWorkMetrics(at('2026-01-09', '13:00:00'), value)
    const end = calculateWorkMetrics(at('2026-01-09', '13:30:00'), value)
    expect(start).toMatchObject({ status: 'lunch', effectiveTotalWorkMs: 27_000_000, progress: 0.4, todayEarned: 72 })
    expect(middle.todayEarned).toBe(72)
    expect(end).toMatchObject({ status: 'working', todayEarned: 72 })
    expect(start.countdownMs - middle.countdownMs).toBe(3_600_000)
  })

  it.each([['08:00', '10:00'], ['12:00', '12:00'], ['17:00', '20:00'], ['09:00', '18:00']])(
    '忽略无效午休 %s–%s', (lunchStart, lunchEnd) => {
      expect(workInterval(at('2026-01-09'), {
        ...config().schedule, lunchBreakEnabled: true, lunchStart, lunchEnd,
      }).total).toBe(32_400_000)
    },
  )

  it('前一工作日的夜班持续到次日，午夜午休也能计算', () => {
    const value = config()
    Object.assign(value.schedule, {
      workStart: '22:00', workEnd: '06:00', lunchBreakEnabled: true, lunchStart: '23:30', lunchEnd: '00:30',
    })
    expect(calculateWorkMetrics(at('2026-01-10', '00:15:00'), value)).toMatchObject({
      status: 'lunch', effectiveElapsedMs: 5_400_000, effectiveTotalWorkMs: 25_200_000,
    })
    const half = calculateWorkMetrics(at('2026-01-10', '02:30:00'), value)
    expect(half.todayEarned).toBe(90)
    expect(half.monthEarned).toBe(6 * 180 + 90)
    expect(calculateWorkMetrics(at('2026-01-10', '06:00:00'), value).status).toBe('rest')
    expect(calculateWorkMetrics(at('2026-01-12', '02:30:00'), value).status).toBe('before_work')
  })

  it('跨月夜班按开班日归属累计收入', () => {
    const value = config()
    Object.assign(value.schedule, { workStart: '22:00', workEnd: '06:00' })
    expect(calculateWorkMetrics(at('2026-01-01', '02:00:00'), value)).toMatchObject({
      status: 'working', todayEarned: 90, monthEarned: 0,
    })
  })

  it('上下班相同按跨天班次计算', () => {
    expect(workInterval(at('2026-01-09'), { ...config().schedule, workEnd: '09:00' }).total).toBe(86_400_000)
  })

  it.each<[IncomeType, number, number]>([
    ['monthly', 4200, 200], ['daily', 200, 200], ['yearly', 50_400, 200], ['hourly', 25, 200],
  ])('%s 折合日薪', (type, amount, expected) => {
    expect(dailyWage({ type, amount, payday: 10 }, 21, 8 * 3_600_000)).toBe(expected)
  })

  it('当月无工作日、零收入及非有限值', () => {
    const value = config()
    value.schedule.preset = 'custom'
    value.schedule.workdays = []
    value.income = { type: 'monthly', amount: 0, payday: 10 }
    expect(calculateWorkMetrics(at('2026-01-09'), value)).toMatchObject({
      workdaysInMonth: 0, dailyWage: 0, todayEarned: 0, monthEarned: 0,
    })
    expect(dailyWage({ ...value.income, amount: 5000 }, 0, 0)).toBe(5000)
    expect(dailyWage({ ...value.income, amount: Infinity }, 0, 0)).toBe(0)
  })

  it('实时收入保留亚秒精度且倒计时向上取整', () => {
    const metrics = calculateWorkMetrics(at('2026-01-09', '09:00:00.200'), config())
    expect(metrics.todayEarned).toBeCloseTo(0.001111, 6)
    expect(formatCountdown(metrics.countdownMs)).toBe('09:00:00')
    expect(formatCountdown(1)).toBe('00:00:01')
  })
})

describe('发薪日、周五与节假日', () => {
  it.each([['2024-02-28', 1], ['2024-02-29', 0], ['2025-02-28', 0], ['2025-12-31', 0]])(
    '31 日收缩到月末 %s', (date, days) => expect(daysToPayday(at(date), 31)).toBe(days),
  )

  it('本月过期后跨年，新年发薪日期保持自然日语义', () => {
    expect(daysToPayday(at('2026-12-28'), 10)).toBe(13)
    expect(calculateWorkMetrics(at('2026-12-28'), config()).daysToFriday).toBe(4)
    expect(calculateWorkMetrics(at('2027-01-01'), config()).daysToFriday).toBe(0)
  })

  it('假期进行中仍为最近节日，未知年份提供公历日期', () => {
    expect(upcomingHolidays(at('2025-10-06'), [])[0]).toMatchObject({
      name: '国庆·中秋', days: 0, duration: 8,
    })
    expect(upcomingHolidays(at('2027-12-31'), [])[0]).toMatchObject({ name: '元旦', days: 1, source: 'estimated' })
  })

  it('合并自定义单次节日、每年重复节日及闰日', () => {
    const custom = [
      { id: 'once', name: '纪念日', date: '2027-01-05', repeatYearly: false },
      { id: 'year', name: '周年', date: '2025-01-04', repeatYearly: true },
      { id: 'leap', name: '闰日', date: '2024-02-29', repeatYearly: true },
    ]
    expect(upcomingHolidays(at('2027-01-04'), custom).slice(0, 2).map(holiday => holiday.name)).toEqual(['周年', '纪念日'])
    expect(upcomingHolidays(at('2027-01-04'), custom, at('2027-12-31')).some(holiday => holiday.customId === 'leap')).toBe(false)
    expect(upcomingHolidays(at('2028-02-01'), custom)[0].customId).toBe('leap')
  })
})

describe('纪念日计算', () => {
  it('智能正/倒计时区分过去、当天与未来日期', () => {
    expect(calculateAnniversary(at('2027-01-01'), { name: '入职', date: '2026-01-01', mode: 'auto' }))
      .toMatchObject({ name: '入职', days: 365, kind: 'past' })
    expect(calculateAnniversary(at('2027-01-01'), { name: '纪念日', date: '2027-01-01', mode: 'auto' }))
      .toMatchObject({ days: 0, kind: 'today' })
    expect(calculateAnniversary(at('2027-01-01'), { name: '目标日', date: '2027-01-11', mode: 'auto' }))
      .toMatchObject({ days: 10, kind: 'future' })
  })

  it('每年周年倒数支持今年未到、当天、今年已过、未来起点与闰日收缩', () => {
    expect(calculateAnniversary(at('2027-01-01'), { name: '在一起', date: '2024-05-20', mode: 'yearly' }))
      .toMatchObject({ days: 139, kind: 'future' })
    expect(calculateAnniversary(at('2027-05-20'), { name: '在一起', date: '2024-05-20', mode: 'yearly' }))
      .toMatchObject({ days: 0, kind: 'today' })
    expect(calculateAnniversary(at('2027-06-01'), { name: '在一起', date: '2024-05-20', mode: 'yearly' }))
      .toMatchObject({ days: 354, kind: 'future' })
    expect(calculateAnniversary(at('2027-01-01'), { name: '未来周年', date: '2028-05-20', mode: 'yearly' }))
      .toMatchObject({ days: 505, kind: 'future' })
    expect(calculateAnniversary(at('2027-01-01'), { name: '闰日', date: '2024-02-29', mode: 'yearly' }))
      .toMatchObject({ days: 58, kind: 'future' })
    expect(calculateAnniversary(at('2028-01-01'), { name: '闰日', date: '2024-02-29', mode: 'yearly' }))
      .toMatchObject({ days: 59, kind: 'future' })
  })
})
