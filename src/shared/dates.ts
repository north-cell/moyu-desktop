const DAY_MS = 86_400_000

export function dateKey(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function parseDate(key: string): Date {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(year, month - 1, day)
}

export function isDateKey(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    dateKey(parseDate(value)) === value
}

export function addDays(date: Date, delta: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + delta)
}

export function daysBetween(from: Date, to: Date): number {
  const serial = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
  return (serial(to) - serial(from)) / DAY_MS
}

export function mondayOf(date: Date): Date {
  return addDays(date, -((date.getDay() + 6) % 7))
}
