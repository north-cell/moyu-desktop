import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { afterEach, describe, expect, it } from 'vitest'
import { ConfigStore } from '../src/main/store'
import { BUILTIN_AVATARS } from '../src/shared/defaults'

const paths: string[] = []
function profile() {
  const directory = mkdtempSync(join(tmpdir(), 'moyu-config-'))
  paths.push(directory)
  return directory
}
afterEach(() => {
  for (const directory of paths.splice(0)) rmSync(directory, { recursive: true, force: true })
})

describe('本地配置', () => {
  it('首次生成，分支更新保留同级字段，保存后通知', () => {
    const directory = profile()
    const store = new ConfigStore(directory)
    expect(store.firstRun).toBe(true)
    expect(store.current.window.scale).toBe(1)
    const changes: string[] = []
    store.subscribe(config => {
      expect(JSON.parse(readFileSync(join(directory, 'config.json'), 'utf8'))).toEqual(config)
      changes.push(config.schedule.workEnd)
    })
    store.updateFromRenderer({ schedule: { workEnd: '20:00' } })
    store.updateFromRenderer({ window: { locked: true } })
    const restarted = new ConfigStore(directory)
    expect(restarted.firstRun).toBe(false)
    expect(restarted.current.schedule).toMatchObject({ workStart: '09:00', workEnd: '20:00' })
    expect(restarted.current.window.locked).toBe(true)
    expect(changes).toEqual(['20:00', '20:00'])
    expect(readdirSync(directory)).toEqual(['config.json'])
  })

  it('迁移旧版本并限制不完整或无效字段', () => {
    const directory = profile()
    writeFileSync(join(directory, 'config.json'), JSON.stringify({
      version: 0, schedule: { preset: 'custom', workdays: [0, 1, 1, -1, 7], workEnd: '25:00' },
      income: { payday: 40, amount: -8 }, appearance: { avatars: [], selectedAvatarId: 'missing', avatarScale: 8 },
    }))
    const config = new ConfigStore(directory).current
    expect(config.version).toBe(1)
    expect(config.schedule).toMatchObject({ preset: 'custom', workdays: [0, 1], workEnd: '18:00' })
    expect(config.appearance).toMatchObject({ avatars: BUILTIN_AVATARS, selectedAvatarId: BUILTIN_AVATARS[0].id, avatarScale: 1.3 })
    expect(config.income).toMatchObject({ payday: 31, amount: 0 })
    expect(config.window.scale).toBe(1)
  })

  it.each([[0.2, 0.6], [2.7, 2], [1.237, 1.24], [NaN, 1], [Infinity, 1], ['1.5', 1]])(
    '验证并持久化组件大小 %s', (scale, expected) => {
      const directory = profile()
      const store = new ConfigStore(directory)
      store.updateFromRenderer({ window: { scale: scale as number } })
      expect(new ConfigStore(directory).current.window.scale).toBe(expected)
    },
  )

  it.each([[0, 0], [-0.3, 0], [1.3, 1]])('验证并持久化背景不透明度 %s', (value, expected) => {
    const directory = profile()
    const store = new ConfigStore(directory)
    store.updateFromRenderer({ appearance: { backgroundOpacity: value } })
    expect(new ConfigStore(directory).current.appearance.backgroundOpacity).toBe(expected)
    if (expected === 0) {
      expect(store.updateFromRenderer({ appearance: { frostedGlass: true } }).appearance.backgroundOpacity).toBe(0)
    }
  })

  it('保留损坏配置备份，拒绝覆盖未来版本', () => {
    const directory = profile()
    const file = join(directory, 'config.json')
    writeFileSync(file, '{')
    new ConfigStore(directory)
    expect(readdirSync(directory).some(name => name.startsWith('config.invalid-'))).toBe(true)
    writeFileSync(file, '{"version":99}')
    expect(() => new ConfigStore(directory)).toThrow('更高版本')
    expect(readFileSync(file, 'utf8')).toBe('{"version":99}')
  })

  it('保护素材元数据和坐标，开启毛玻璃时调至 78%', () => {
    const store = new ConfigStore(profile())
    const config = store.updateFromRenderer({
      appearance: { avatars: [], backgroundImageFileName: 'arbitrary.png', frostedGlass: true },
      window: { x: 0, y: 0 },
    })
    expect(config.appearance.avatars).toEqual(BUILTIN_AVATARS)
    expect(config.appearance.backgroundImageFileName).toBeNull()
    expect(config.appearance.backgroundOpacity).toBe(0.78)
    expect(config.window).toMatchObject({ x: null, y: null })
    store.updateFromRenderer({ appearance: { backgroundOpacity: 0.6, frostedGlass: false } })
    expect(store.updateFromRenderer({ appearance: { frostedGlass: true } }).appearance.backgroundOpacity).toBe(0.6)
  })

  it('支持切换今日赚、本月赚与纪念日显示内容并过滤无效字段', () => {
    const store = new ConfigStore(profile())
    expect(store.current.appearance.displayFields).toEqual(['payday', 'friday', 'holiday', 'income', 'monthIncome'])
    const updated = store.updateFromRenderer({
      appearance: { displayFields: ['anniversary', 'monthIncome', 'income', 'invalid' as never] },
    })
    expect(updated.appearance.displayFields).toEqual(['income', 'monthIncome', 'anniversary'])
  })

  it('校验并持久化纪念日配置，非法值自动回退', () => {
    const directory = profile()
    const store = new ConfigStore(directory)
    const updated = store.updateFromRenderer({
      anniversary: { name: '  在一起的每一天很长很长  ', date: '2024-05-20', mode: 'yearly' },
    })
    expect(updated.anniversary).toEqual({ name: '在一起的每一天很长很', date: '2024-05-20', mode: 'yearly' })
    expect(new ConfigStore(directory).current.anniversary).toEqual(updated.anniversary)

    const fallback = store.updateFromRenderer({
      anniversary: { name: '   ', date: '2025-02-29', mode: 'bad' as never },
    })
    expect(fallback.anniversary.name).toBe('纪念日')
    expect(fallback.anniversary.mode).toBe('auto')
    expect(fallback.anniversary.date).not.toBe('2025-02-29')
  })
})
