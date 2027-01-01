import { PRESET_DAYS } from './defaults'
import { addDays, daysBetween, mondayOf, parseDate } from './dates'
import { officialWorkOverride, upcomingHolidays } from './holidays'
import type { AnniversaryConfig, AnniversaryMetrics, AppConfig, WorkMetrics, WorkStatus } from './types'

type Schedule = AppConfig['schedule']
const HOUR = 3_600_000
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

export function isBigWeek(date: Date, schedule: Schedule): boolean {
  const anchor = mondayOf(parseDate(schedule.alternateAnchorMonday))
  const weeks = daysBetween(anchor, mondayOf(date)) / 7
  return weeks % 2 === 0 ? schedule.alternateAnchorIsBigWeek : !schedule.alternateAnchorIsBigWeek
}

export function scheduledDays(date: Date, schedule: Schedule): number[] {
  if (schedule.preset === 'custom') return schedule.workdays
  if (schedule.preset === 'alternate') return PRESET_DAYS[isBigWeek(date, schedule) ? 'single' : 'double']
  return PRESET_DAYS[schedule.preset]
}

export function isWorkday(date: Date, schedule: Schedule): boolean {
  const override = schedule.respectCnHolidays ? officialWorkOverride(date) : undefined
  return override ?? scheduledDays(date, schedule).includes(date.getDay())
}

function minutes(time: string): number {
  const [hour, minute] = time.split(':').map(Number)
  return hour * 60 + minute
}

function atTime(date: Date, minute: number): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, minute).getTime()
}

export function workInterval(date: Date, schedule: Schedule) {
  const from = minutes(schedule.workStart)
  const to = minutes(schedule.workEnd)
  const overnight = to <= from
  const start = atTime(date, from)
  const end = atTime(date, to + (overnight ? 1440 : 0))
  let lunch: { start: number; end: number } | null = null
  if (schedule.lunchBreakEnabled) {
    const lunchFrom = minutes(schedule.lunchStart)
    const lunchTo = minutes(schedule.lunchEnd)
    const startDayOffset = overnight && lunchFrom < from ? 1440 : 0
    const lunchStart = atTime(date, lunchFrom + startDayOffset)
    const lunchEnd = atTime(date, lunchTo + startDayOffset + (lunchTo < lunchFrom ? 1440 : 0))
    if (lunchStart >= start && lunchEnd <= end && lunchEnd > lunchStart && lunchEnd - lunchStart < end - start) {
      lunch = { start: lunchStart, end: lunchEnd }
    }
  }
  return { start, end, lunch, overnight, total: end - start - (lunch ? lunch.end - lunch.start : 0) }
}

export function daysToPayday(now: Date, payday: number): number {
  const target = (month: number) => {
    const last = new Date(now.getFullYear(), month + 1, 0)
    return new Date(last.getFullYear(), last.getMonth(), Math.min(payday, last.getDate()))
  }
  const days = daysBetween(now, target(now.getMonth()))
  return days >= 0 ? days : daysBetween(now, target(now.getMonth() + 1))
}

export function calculateAnniversary(now: Date, anniversary: AnniversaryConfig): AnniversaryMetrics {
  const target = parseDate(anniversary.date)
  const diff = daysBetween(target, now)
  if (anniversary.mode === 'yearly' && diff >= 0) {
    const month = target.getMonth()
    const day = target.getDate()
    const occurrence = (year: number) => {
      const last = new Date(year, month + 1, 0).getDate()
      return new Date(year, month, Math.min(day, last))
    }
    const thisYear = daysBetween(now, occurrence(now.getFullYear()))
    const days = thisYear >= 0 ? thisYear : daysBetween(now, occurrence(now.getFullYear() + 1))
    return { ...anniversary, days, kind: days === 0 ? 'today' : 'future' }
  }
  return {
    ...anniversary,
    days: Math.abs(diff),
    kind: diff === 0 ? 'today' : diff > 0 ? 'past' : 'future',
  }
}

export function nextRestDay(now: Date, schedule: Schedule): WorkMetrics['nextRestDay'] {
  for (let days = 0; days <= 14; days++) {
    const date = addDays(now, days)
    if (!isWorkday(date, schedule)) return { days, date }
  }
  return null
}

export function workdaysInMonth(date: Date, schedule: Schedule, through = Infinity): number {
  const last = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
  let total = 0
  for (let day = 1; day <= Math.min(through, last); day++) {
    if (isWorkday(new Date(date.getFullYear(), date.getMonth(), day), schedule)) total++
  }
  return total
}

export function dailyWage(income: AppConfig['income'], workdays: number, total: number): number {
  const amount = Math.max(0, Number.isFinite(income.amount) ? income.amount : 0)
  switch (income.type) {
    case 'monthly': return amount / Math.max(1, workdays)
    case 'yearly': return amount / 12 / Math.max(1, workdays)
    case 'hourly': return amount * total / HOUR
    case 'daily': return amount
  }
}

export function calculateWorkMetrics(now: Date, config: AppConfig): WorkMetrics {
  const { schedule, income } = config
  const time = now.getTime()
  const today = addDays(now, 0)
  let shiftDate = today
  let shift = workInterval(today, schedule)
  if (shift.overnight && time < shift.start) {
    const yesterday = addDays(today, -1)
    const previous = workInterval(yesterday, schedule)
    if (time < previous.end && isWorkday(yesterday, schedule)) {
      shiftDate = yesterday
      shift = previous
    }
  }

  const dayWorks = isWorkday(shiftDate, schedule)
  const { start, end, total, lunch } = shift
  const status: WorkStatus = !dayWorks ? 'rest' :
    time < start ? 'before_work' :
    time >= end ? 'off_work' :
    lunch && time >= lunch.start && time < lunch.end ? 'lunch' : 'working'
  const elapsed = dayWorks ? clamp(time - start, 0, end - start) : 0
  const elapsedLunch = lunch && dayWorks ? clamp(time - lunch.start, 0, lunch.end - lunch.start) : 0
  const effectiveElapsedMs = elapsed - elapsedLunch
  const progress = total > 0 ? clamp(effectiveElapsedMs / total, 0, 1) : Number(status === 'off_work')
  const monthDays = workdaysInMonth(today, schedule)
  const wage = dailyWage(income, monthDays, total)
  const sameMonth = shiftDate.getMonth() === today.getMonth()
  const shiftWage = sameMonth ? wage : dailyWage(income, workdaysInMonth(shiftDate, schedule), total)
  const todayEarned = shiftWage * progress
  const earningsPerMs = status === 'working' && total > 0 ? shiftWage / total : 0
  // An overnight shift belongs to its start date, including at the end of a month.
  const completedDays = workdaysInMonth(today, schedule, (sameMonth ? shiftDate : today).getDate() - 1)

  return {
    status,
    countdownMs: status === 'before_work' ? start - time :
      status === 'working' || status === 'lunch' ? end - time : 0,
    effectiveElapsedMs, effectiveTotalWorkMs: total, progress,
    workdaysInMonth: monthDays, dailyWage: wage, todayEarned,
    earningsPerMs,
    monthEarned: completedDays * wage + (sameMonth ? todayEarned : 0),
    monthEarningsPerMs: sameMonth ? earningsPerMs : 0,
    daysToPayday: daysToPayday(now, income.payday),
    daysToFriday: (5 - now.getDay() + 7) % 7,
    nextRestDay: nextRestDay(now, schedule),
    nextHoliday: upcomingHolidays(now, config.customHolidays)[0],
    anniversary: calculateAnniversary(now, config.anniversary),
  }
}

export function formatCountdown(ms: number): string {
  const seconds = Math.max(0, Math.ceil(ms / 1000))
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(value => String(value).padStart(2, '0')).join(':')
}
