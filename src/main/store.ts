import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { isDateKey, parseDate } from '../shared/dates'
import { BUILTIN_AVATARS, defaultConfig, DISPLAY_FIELDS, FILE_NAME_PATTERN, FONTS, PRESETS, VERSION, WIDGET_STYLES } from '../shared/defaults'
import type { AppConfig, AvatarItem, CustomHoliday, DeepPartial, DisplayFieldKey } from '../shared/types'
import { normalizeWidgetScale } from '../shared/widgetGeometry'

const fields = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
const boolean = (value: unknown, fallback: boolean) => typeof value === 'boolean' ? value : fallback
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
const bounded = (value: unknown, fallback: number, min: number, max: number) =>
  finite(value) ? Math.min(max, Math.max(min, value)) : fallback
const choose = <T extends string>(value: unknown, choices: T[], fallback: T): T =>
  choices.includes(value as T) ? value as T : fallback
const time = (value: unknown, fallback: string) =>
  typeof value === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value) ? value : fallback
const color = (value: unknown, fallback: string) =>
  typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value.toUpperCase() : fallback
const fileName = (value: unknown) => typeof value === 'string' && FILE_NAME_PATTERN.test(value) ? value : null

export function shortName(value: unknown, max: number): string {
  return typeof value === 'string' ? Array.from(value.trim()).slice(0, max).join('') : ''
}

export function customAssetUrl(folder: 'avatars' | 'backgrounds', name: string): string {
  return `moyu-asset://${folder}/${name}`
}

export function normalizeConfig(raw: unknown): AppConfig {
  const base = defaultConfig()
  const input = fields(raw)
  const schedule = fields(input.schedule)
  const income = fields(input.income)
  const anniversary = fields(input.anniversary)
  const appearance = fields(input.appearance)
  const window = fields(input.window)
  const avatars = [...BUILTIN_AVATARS]
  if (Array.isArray(appearance.avatars)) {
    const ids = new Set(avatars.map(avatar => avatar.id))
    for (const rawAvatar of appearance.avatars) {
      const item = fields(rawAvatar)
      const file = fileName(item.fileName)
      const name = shortName(item.name, 8)
      if (item.source !== 'custom' || !file || !name || typeof item.id !== 'string' || ids.has(item.id)) continue
      ids.add(item.id)
      avatars.push({
        id: item.id, fileName: file, name, source: 'custom',
        url: customAssetUrl('avatars', file), createdAt: finite(item.createdAt) ? item.createdAt : 0,
      })
    }
  }
  const customHolidays: CustomHoliday[] = []
  if (Array.isArray(input.customHolidays)) {
    const ids = new Set<string>()
    for (const rawHoliday of input.customHolidays) {
      const holiday = fields(rawHoliday)
      const name = shortName(holiday.name, 20)
      if (!name || typeof holiday.id !== 'string' || ids.has(holiday.id) || !isDateKey(holiday.date)) continue
      ids.add(holiday.id)
      customHolidays.push({ id: holiday.id, name, date: holiday.date, repeatYearly: holiday.repeatYearly === true })
    }
  }

  const backgroundFile = fileName(appearance.backgroundImageFileName)
  const allDisplayFields = Object.keys(DISPLAY_FIELDS) as DisplayFieldKey[]
  const rawDisplayFields = Array.isArray(appearance.displayFields) ? appearance.displayFields : null
  const displayFields = rawDisplayFields
    ? allDisplayFields.filter(key => rawDisplayFields.includes(key))
    : base.appearance.displayFields
  const anchor = schedule.alternateAnchorMonday
  return {
    version: VERSION,
    schedule: {
      preset: choose(schedule.preset, Object.keys(PRESETS) as AppConfig['schedule']['preset'][], base.schedule.preset),
      workdays: Array.isArray(schedule.workdays)
        ? [...new Set(schedule.workdays.filter((day): day is number => Number.isInteger(day) && day >= 0 && day <= 6))]
        : base.schedule.workdays,
      alternateAnchorMonday: isDateKey(anchor) && parseDate(anchor).getDay() === 1 ? anchor : base.schedule.alternateAnchorMonday,
      alternateAnchorIsBigWeek: boolean(schedule.alternateAnchorIsBigWeek, base.schedule.alternateAnchorIsBigWeek),
      respectCnHolidays: boolean(schedule.respectCnHolidays, base.schedule.respectCnHolidays),
      workStart: time(schedule.workStart, base.schedule.workStart),
      workEnd: time(schedule.workEnd, base.schedule.workEnd),
      lunchBreakEnabled: boolean(schedule.lunchBreakEnabled, base.schedule.lunchBreakEnabled),
      lunchStart: time(schedule.lunchStart, base.schedule.lunchStart),
      lunchEnd: time(schedule.lunchEnd, base.schedule.lunchEnd),
    },
    income: {
      payday: Math.round(bounded(income.payday, base.income.payday, 1, 31)),
      type: choose(income.type, ['monthly', 'daily', 'hourly', 'yearly'], base.income.type),
      amount: Math.round(bounded(income.amount, base.income.amount, 0, 999_999_999.99) * 100) / 100,
    },
    anniversary: {
      name: shortName(anniversary.name, 10) || base.anniversary.name,
      date: isDateKey(anniversary.date) ? anniversary.date : base.anniversary.date,
      mode: choose(anniversary.mode, ['auto', 'yearly'], base.anniversary.mode),
    },
    appearance: {
      widgetStyle: choose(appearance.widgetStyle, Object.keys(WIDGET_STYLES) as AppConfig['appearance']['widgetStyle'][], base.appearance.widgetStyle),
      displayFields,
      selectedAvatarId: avatars.find(item => item.id === appearance.selectedAvatarId)?.id ?? base.appearance.selectedAvatarId,
      avatars,
      avatarScale: Math.round(bounded(appearance.avatarScale, 1, 0.7, 1.3) * 20) / 20,
      avatarFlipX: boolean(appearance.avatarFlipX, false),
      backgroundType: choose(appearance.backgroundType, ['color', 'image'], 'color'),
      backgroundColor: color(appearance.backgroundColor, base.appearance.backgroundColor),
      backgroundImageUrl: backgroundFile ? customAssetUrl('backgrounds', backgroundFile) : null,
      backgroundImageFileName: backgroundFile,
      backgroundOverlayOpacity: bounded(appearance.backgroundOverlayOpacity, base.appearance.backgroundOverlayOpacity, 0, 0.7),
      backgroundOpacity: bounded(appearance.backgroundOpacity, 1, 0, 1),
      frostedGlass: boolean(appearance.frostedGlass, false),
      fontFamily: choose(appearance.fontFamily, FONTS.map(([, family]) => family), base.appearance.fontFamily),
      fontColor: color(appearance.fontColor, base.appearance.fontColor),
    },
    window: {
      x: finite(window.x) ? Math.round(window.x) : null,
      y: finite(window.y) ? Math.round(window.y) : null,
      scale: normalizeWidgetScale(window.scale),
      alwaysOnTop: boolean(window.alwaysOnTop, base.window.alwaysOnTop),
      locked: boolean(window.locked, base.window.locked),
      autoLaunch: boolean(window.autoLaunch, base.window.autoLaunch),
    },
    customHolidays,
  }
}

export class ConfigStore {
  current: AppConfig
  readonly firstRun: boolean
  private readonly path: string
  private readonly listeners = new Set<(config: AppConfig, previous: AppConfig) => void>()

  constructor(directory: string) {
    mkdirSync(directory, { recursive: true })
    this.path = join(directory, 'config.json')
    this.firstRun = !existsSync(this.path)
    let data: unknown
    if (!this.firstRun) {
      const text = readFileSync(this.path, 'utf8')
      try {
        data = JSON.parse(text)
      } catch {
        renameSync(this.path, join(directory, `config.invalid-${Date.now()}.json`))
      }
    }
    const version = fields(data).version
    if (finite(version) && version > VERSION) throw new Error('本地配置来自更高版本，请使用相应版本打开。')
    // Unversioned and v0 data migrate by filling defaults and rebuilding built-in metadata.
    this.current = normalizeConfig(data)
    if (JSON.stringify(data) !== JSON.stringify(this.current)) this.persist(this.current)
  }

  subscribe(callback: (config: AppConfig, previous: AppConfig) => void): void {
    this.listeners.add(callback)
  }

  update(patch: DeepPartial<AppConfig>): AppConfig {
    const previous = this.current
    const next = normalizeConfig({
      ...previous, ...patch,
      schedule: { ...previous.schedule, ...patch.schedule },
      income: { ...previous.income, ...patch.income },
      anniversary: { ...previous.anniversary, ...patch.anniversary },
      appearance: { ...previous.appearance, ...patch.appearance },
      window: { ...previous.window, ...patch.window },
    })
    if (JSON.stringify(next) === JSON.stringify(previous)) return previous
    this.persist(next)
    this.current = next
    for (const callback of this.listeners) callback(next, previous)
    return this.current
  }

  updateFromRenderer(patch: DeepPartial<AppConfig>): AppConfig {
    const appearance = { ...patch.appearance }
    delete appearance.avatars
    delete appearance.backgroundImageUrl
    delete appearance.backgroundImageFileName
    // Apply the initial glass tint whenever the switch is turned on.
    if (appearance.frostedGlass === true && !this.current.appearance.frostedGlass &&
      (appearance.backgroundOpacity ?? this.current.appearance.backgroundOpacity) === 1) {
      appearance.backgroundOpacity = 0.78
    }
    return this.update({
      schedule: patch.schedule, income: patch.income, anniversary: patch.anniversary, appearance, customHolidays: patch.customHolidays ?? this.current.customHolidays,
      window: { ...patch.window, x: this.current.window.x, y: this.current.window.y },
    })
  }

  addAvatar(avatar: AvatarItem): AppConfig {
    return this.update({ appearance: { avatars: [...this.current.appearance.avatars, avatar], selectedAvatarId: avatar.id } })
  }

  private persist(config: AppConfig): void {
    const temporary = `${this.path}.${randomUUID()}.tmp`
    try {
      writeFileSync(temporary, JSON.stringify(config, null, 2), { encoding: 'utf8', flag: 'wx', flush: true })
      renameSync(temporary, this.path)
    } finally {
      rmSync(temporary, { force: true })
    }
  }
}
