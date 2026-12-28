import { dateKey, daysBetween, isDateKey, parseDate } from './dates'
import type { CustomHoliday, Holiday, HolidayCountdown } from './types'

interface Calendar {
  holidays: Holiday[]
  work: Set<string>
  rest: Set<string>
}

function calendar(year: number, ranges: string[][], workdays: string[]): Calendar {
  const rest = new Set<string>()
  const holidays = ranges.map(([name, from, to = from]): Holiday => {
    const start = `${year}-${from}`
    const end = `${year}-${to}`
    const day = parseDate(start)
    while (dateKey(day) <= end) {
      rest.add(dateKey(day))
      day.setDate(day.getDate() + 1)
    }
    return { id: start, name, start, end, source: 'official' }
  })
  return { holidays, work: new Set(workdays.map(day => `${year}-${day}`)), rest }
}

const calendars: Record<number, Calendar> = {
  // 国办发明电〔2024〕12 号
  2025: calendar(2025, [
    ['元旦', '01-01'], ['春节', '01-28', '02-04'], ['清明', '04-04', '04-06'],
    ['劳动节', '05-01', '05-05'], ['端午', '05-31', '06-02'], ['国庆·中秋', '10-01', '10-08'],
  ], ['01-26', '02-08', '04-27', '09-28', '10-11']),
  // 国办发明电〔2025〕7 号
  2026: calendar(2026, [
    ['元旦', '01-01', '01-03'], ['春节', '02-15', '02-23'], ['清明', '04-04', '04-06'],
    ['劳动节', '05-01', '05-05'], ['端午', '06-19', '06-21'], ['中秋', '09-25', '09-27'],
    ['国庆', '10-01', '10-07'],
  ], ['01-04', '02-14', '02-28', '05-09', '09-20', '10-10']),
  // 国办发明电〔2026〕10 号
  2027: calendar(2027, [
    ['元旦', '01-01', '01-03'], ['春节', '02-05', '02-13'], ['清明', '04-03', '04-05'],
    ['劳动节', '05-01', '05-05'], ['端午', '06-09'], ['中秋', '09-15'], ['国庆', '10-01', '10-07'],
  ], ['01-31', '02-14', '05-08', '09-26', '10-09']),
}

export function officialWorkOverride(date: Date): boolean | undefined {
  const entry = calendars[date.getFullYear()]
  if (!entry) return undefined
  const key = dateKey(date)
  if (entry.work.has(key)) return true
  if (entry.rest.has(key)) return false
  return undefined
}

function holidaysForYear(year: number, custom: CustomHoliday[]): Holiday[] {
  const national = calendars[year]?.holidays ?? [
    ['元旦', '01-01'], ['劳动节', '05-01'], ['国庆', '10-01'],
  ].map(([name, day]): Holiday => {
    const date = `${year}-${day}`
    return { id: date, name, start: date, end: date, source: 'estimated' }
  })

  const userHolidays = custom.flatMap((item): Holiday[] => {
    if (year < Number(item.date.slice(0, 4))) return []
    const date = item.repeatYearly ? `${year}${item.date.slice(4)}` : item.date
    if (!date.startsWith(`${year}-`) || !isDateKey(date)) return []
    return [{ id: `${item.id}-${date}`, name: item.name, start: date, end: date, source: 'custom', customId: item.id }]
  })
  return [...national, ...userHolidays]
}

export function upcomingHolidays(now: Date, custom: CustomHoliday[], through?: Date): HolidayCountdown[] {
  const year = now.getFullYear()
  const today = dateKey(now)
  const end = through ? dateKey(through) : `${year + 1}-12-31`
  return [year, year + 1].flatMap(current => holidaysForYear(current, custom))
    .filter(holiday => holiday.end >= today && holiday.start <= end)
    .sort((a, b) => a.start.localeCompare(b.start))
    .map(holiday => ({
      ...holiday,
      days: Math.max(0, daysBetween(now, parseDate(holiday.start))),
      duration: daysBetween(parseDate(holiday.start), parseDate(holiday.end)) + 1,
    }))
}
