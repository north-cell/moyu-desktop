export type WorkdayPreset = 'daily' | 'double' | 'single' | 'alternate' | 'custom'
export type IncomeType = 'monthly' | 'daily' | 'hourly' | 'yearly'
export type WidgetStyleId = 'classic' | 'compact' | 'progress'
export type DisplayFieldKey = 'payday' | 'friday' | 'holiday' | 'income' | 'monthIncome' | 'anniversary'
export type AnniversaryMode = 'auto' | 'yearly'
export type WorkStatus = 'rest' | 'before_work' | 'working' | 'lunch' | 'off_work'

export interface WidgetBounds {
  x: number
  y: number
  width: number
  height: number
}

export interface AvatarItem {
  id: string
  name: string
  source: 'builtin' | 'custom'
  url: string
  fileName?: string
  createdAt: number
}

export interface CustomHoliday {
  id: string
  name: string
  date: string
  repeatYearly: boolean
}

export interface AnniversaryConfig {
  name: string
  date: string
  mode: AnniversaryMode
}

export interface AnniversaryMetrics extends AnniversaryConfig {
  days: number
  kind: 'past' | 'today' | 'future'
}

export interface AppConfig {
  version: number
  schedule: {
    preset: WorkdayPreset
    workdays: number[]
    alternateAnchorMonday: string
    alternateAnchorIsBigWeek: boolean
    respectCnHolidays: boolean
    workStart: string
    workEnd: string
    lunchBreakEnabled: boolean
    lunchStart: string
    lunchEnd: string
  }
  income: { payday: number; type: IncomeType; amount: number }
  anniversary: AnniversaryConfig
  appearance: {
    widgetStyle: WidgetStyleId
    displayFields: DisplayFieldKey[]
    selectedAvatarId: string
    avatars: AvatarItem[]
    avatarScale: number
    avatarFlipX: boolean
    backgroundType: 'color' | 'image'
    backgroundColor: string
    backgroundImageUrl: string | null
    backgroundImageFileName: string | null
    backgroundOverlayOpacity: number
    backgroundOpacity: number
    frostedGlass: boolean
    fontFamily: string
    fontColor: string
  }
  window: {
    x: number | null
    y: number | null
    scale: number
    alwaysOnTop: boolean
    locked: boolean
    autoLaunch: boolean
  }
  customHolidays: CustomHoliday[]
}

export type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends readonly unknown[] ? T[K] :
    T[K] extends object ? DeepPartial<T[K]> : T[K]
}

export interface Holiday {
  id: string
  name: string
  start: string
  end: string
  source: 'official' | 'estimated' | 'custom'
  customId?: string
}

export interface HolidayCountdown extends Holiday {
  days: number
  duration: number
}

export interface WorkMetrics {
  status: WorkStatus
  countdownMs: number
  effectiveElapsedMs: number
  effectiveTotalWorkMs: number
  progress: number
  workdaysInMonth: number
  dailyWage: number
  todayEarned: number
  earningsPerMs: number
  monthEarned: number
  monthEarningsPerMs: number
  daysToPayday: number
  daysToFriday: number
  nextRestDay: { date: Date; days: number } | null
  nextHoliday: HolidayCountdown
  anniversary: AnniversaryMetrics
}

export interface AvatarUpload {
  name: string
  mimeType: string
  bytes: Uint8Array
}

type UploadResult<T> =
  | ({ ok: true } & T)
  | { ok: false; error?: string }

export interface ElectronAPI {
  getConfig: () => Promise<AppConfig>
  updateConfig: (patch: DeepPartial<AppConfig>) => Promise<AppConfig>
  onConfigChanged: (cb: (config: AppConfig) => void) => () => void
  pickAndUploadAvatar: () => Promise<UploadResult<{ avatar: AvatarItem }>>
  uploadAvatarFromPath: (filePath: string) => Promise<UploadResult<{ avatar: AvatarItem }>>
  uploadAvatarFromBuffer: (payload: AvatarUpload) => Promise<UploadResult<{ avatar: AvatarItem }>>
  deleteAvatar: (avatarId: string) => Promise<AppConfig>
  renameAvatar: (avatarId: string, newName: string) => Promise<AppConfig>
  pickAndUploadBackground: () => Promise<UploadResult<{ url: string }>>
  clearBackgroundImage: () => Promise<AppConfig>
  openSettings: () => Promise<void>
  closeSettings: () => Promise<void>
  onWindowVisibilityChanged: (callback: (visible: boolean) => void) => () => void
  focusWidget: () => Promise<void>
  setWidgetPosition: (x: number, y: number) => void
  getWidgetPosition: () => Promise<{ x: number; y: number }>
  saveWidgetPosition: (x: number, y: number) => Promise<void>
  getWidgetBounds: () => Promise<WidgetBounds & { workArea: WidgetBounds }>
  setWidgetBounds: (x: number, y: number, scale: number) => void
  saveWidgetBounds: (x: number, y: number, scale: number) => Promise<void>
  onWidgetScalePreview: (callback: (scale: number | null) => void) => () => void
  showWidgetContextMenu: () => void
}
