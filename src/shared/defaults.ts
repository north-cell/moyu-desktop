import { dateKey, mondayOf } from './dates'
import type { AppConfig, AvatarItem, DisplayFieldKey, WidgetStyleId, WorkdayPreset } from './types'

export const VERSION = 1
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024
export const IMAGE_EXTENSIONS = ['gif', 'png', 'jpg', 'jpeg', 'webp']
export const FILE_NAME_PATTERN = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\.(?:gif|png|jpe?g|webp)$/i

export const BUILTIN_AVATARS: AvatarItem[] = [
  ['duck-nailong', '小鸭奶龙'],
  ['elephant-nailong', '小象奶龙'],
  ['strawberry-nailong', '草莓奶龙'],
  ['dino-nailong', '恐龙奶龙'],
].map(([id, name]) => ({ id, name, source: 'builtin', url: `./avatars/${id}.gif`, createdAt: 0 }))

export const WIDGET_MARGIN = 12
export const MIN_WIDGET_SCALE = 0.6
export const MAX_WIDGET_SCALE = 2
export const WIDGET_STYLES: Record<WidgetStyleId, { name: string; width: number; height: number }> = {
  classic: { name: '经典宽卡片', width: 420, height: 188 },
  compact: { name: '迷你紧凑版', width: 300, height: 112 },
  progress: { name: '带进度条版', width: 420, height: 224 },
}

export const PRESETS: Record<WorkdayPreset, string> = {
  double: '双休', single: '单休', alternate: '大小周', daily: '每天', custom: '自定义',
}
export const PRESET_DAYS = {
  daily: [1, 2, 3, 4, 5, 6, 0],
  double: [1, 2, 3, 4, 5],
  single: [1, 2, 3, 4, 5, 6],
}

export const DISPLAY_FIELDS: Record<DisplayFieldKey, string> = {
  payday: '发薪日', friday: '距离周五', holiday: '下一个节日', income: '今日赚', monthIncome: '本月赚', anniversary: '纪念日',
}
export const DEFAULT_DISPLAY_FIELDS: DisplayFieldKey[] = ['payday', 'friday', 'holiday', 'income', 'monthIncome']

export const BACKGROUND_COLORS = [
  ['纯白', '#FFFFFF'], ['暖黄', '#FFB800'], ['珊瑚红', '#FF4D4F'], ['深咖', '#4A3F35'],
  ['森绿', '#679458'], ['深海蓝', '#003371'], ['奶茶棕', '#C2A674'], ['米白', '#F7F3EB'],
  ['暗夜黑', '#231920'], ['酒红', '#B71C2B'], ['宝蓝', '#124891'], ['薄荷绿', '#A8E0B9'],
]
export const FONT_COLORS = [
  ['纯白', '#FFFFFF'], ['科技蓝', '#1677FF'], ['紫罗兰', '#9C46A6'], ['粉红', '#EF4294'],
  ['珊瑚红', '#FF4D4F'], ['活力橙', '#FA811D'], ['深灰', '#22252A'], ['草绿', '#62BF39'], ['天蓝', '#389BFC'],
]
export const FONTS = [
  ['系统默认（思源/微软雅黑）', '"Segoe UI", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif'],
  ['HarmonyOS Sans', '"HarmonyOS Sans SC", "Microsoft YaHei", sans-serif'],
  ['微软雅黑', '"Microsoft YaHei", sans-serif'],
  ['苹果苹方 / 柔和黑体', '"PingFang SC", "Segoe UI", "Microsoft YaHei", sans-serif'],
  ['楷体 / 手写风', '"KaiTi", "STKaiti", serif'],
  ['极客等宽', '"JetBrains Mono", "Cascadia Code", "Consolas", monospace'],
]

export function defaultConfig(now = new Date()): AppConfig {
  return {
    version: VERSION,
    schedule: {
      preset: 'double', workdays: [...PRESET_DAYS.double],
      alternateAnchorMonday: dateKey(mondayOf(now)), alternateAnchorIsBigWeek: true,
      respectCnHolidays: true, workStart: '09:00', workEnd: '18:00',
      lunchBreakEnabled: false, lunchStart: '12:00', lunchEnd: '13:30',
    },
    income: { payday: 10, type: 'monthly', amount: 3800 },
    anniversary: { name: '纪念日', date: dateKey(now), mode: 'auto' },
    appearance: {
      widgetStyle: 'classic', displayFields: [...DEFAULT_DISPLAY_FIELDS],
      selectedAvatarId: BUILTIN_AVATARS[0].id, avatars: [...BUILTIN_AVATARS],
      avatarScale: 1, avatarFlipX: false, backgroundType: 'color',
      backgroundColor: '#FFFFFF', backgroundImageUrl: null, backgroundImageFileName: null,
      backgroundOverlayOpacity: 0.25, backgroundOpacity: 1, frostedGlass: false,
      fontFamily: FONTS[0][1], fontColor: '#22252A',
    },
    window: { x: null, y: null, scale: 1, alwaysOnTop: true, locked: false, autoLaunch: false },
    customHolidays: [],
  }
}
