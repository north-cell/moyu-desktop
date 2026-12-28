import { app, BrowserWindow, dialog, ipcMain, type IpcMainEvent, type IpcMainInvokeEvent } from 'electron'
import { imageFilter, type Assets } from './assets'
import type { ConfigStore } from './store'
import type { Windows } from './windows'
import type { AppConfig, AvatarUpload, DeepPartial } from '../shared/types'

function loginOptions() {
  if (!app.isPackaged) return { path: process.execPath, args: [app.getAppPath(), '--hidden'] }
  return { path: process.env.PORTABLE_EXECUTABLE_FILE || process.execPath, args: ['--hidden'] }
}

export function setAutoLaunch(enabled: boolean): void {
  if (process.platform !== 'win32') return
  app.setLoginItemSettings({ ...loginOptions(), openAtLogin: enabled })
}

export function registerIpc(store: ConfigStore, assets: Assets, windows: Windows, popup: () => void): void {
  const trusted = (event: IpcMainEvent | IpcMainInvokeEvent) =>
    windows.accepts(event.sender) && event.senderFrame === event.sender.mainFrame

  function handle<T extends unknown[], R>(channel: string, fn: (event: IpcMainInvokeEvent, ...args: T) => R) {
    ipcMain.handle(channel, (event, ...args: T) => {
      if (!trusted(event)) throw new Error('无权访问桌面应用数据。')
      return fn(event, ...args)
    })
  }

  function listen<T extends unknown[]>(channel: string, fn: (...args: T) => void) {
    ipcMain.on(channel, (event, ...args: T) => {
      if (trusted(event) && event.sender === windows.widget.webContents) fn(...args)
    })
  }

  const selectFile = async (event: IpcMainInvokeEvent, title: string) => {
    const parent = BrowserWindow.fromWebContents(event.sender)
    if (!parent) return undefined
    const { canceled, filePaths } = await dialog.showOpenDialog(parent, {
      title, properties: ['openFile', 'dontAddToRecent'], filters: [imageFilter],
    })
    return canceled ? undefined : filePaths[0]
  }
  const upload = async <T extends object>(operation: () => Promise<T | undefined>) => {
    try {
      const result = await operation()
      return result ? { ok: true as const, ...result } : { ok: false as const }
    } catch (error) {
      const err = error as NodeJS.ErrnoException
      return { ok: false as const, error: err.code ? '无法读取或保存图片，请重新选择。' : err.message }
    }
  }

  handle('config:get', () => store.current)
  handle('config:update', (_event, patch: DeepPartial<AppConfig>) => {
    if (!patch || typeof patch !== 'object') throw new Error('配置格式无效。')
    const previous = store.current.window.autoLaunch
    const requested = patch.window?.autoLaunch
    if (typeof requested === 'boolean' && requested !== previous) setAutoLaunch(requested)
    try {
      return store.updateFromRenderer(patch)
    } catch (error) {
      if (typeof requested === 'boolean' && requested !== previous) setAutoLaunch(previous)
      throw error
    }
  })

  handle('avatar:pick', event => upload(async () => {
    const path = await selectFile(event, '上传形象')
    return path ? { avatar: await assets.importAvatarPath(path) } : undefined
  }))
  handle('avatar:path', (_event, path: string) => upload(async () => ({ avatar: await assets.importAvatarPath(path) })))
  handle('avatar:buffer', (_event, payload: AvatarUpload) => upload(async () => ({ avatar: await assets.importAvatarBuffer(payload) })))
  handle('avatar:delete', (_event, id: string) => assets.deleteAvatar(id))
  handle('avatar:rename', (_event, id: string, name: string) => assets.renameAvatar(id, name))
  handle('background:pick', event => upload(async () => {
    const path = await selectFile(event, '上传背景图')
    return path ? { url: await assets.importBackground(path) } : undefined
  }))
  handle('background:clear', () => assets.clearBackground())

  handle('window:openSettings', () => windows.openSettings())
  handle('window:closeSettings', () => windows.closeSettings())
  handle('window:focusWidget', () => windows.focusWidget())
  handle('window:getWidgetPosition', () => windows.getWidgetPosition())
  handle('window:saveWidgetPosition', (event, x: number, y: number) => {
    if (event.sender === windows.widget.webContents) windows.saveWidgetPosition(x, y)
  })
  listen('window:setWidgetPosition', (x: number, y: number) => windows.moveWidget(x, y))
  handle('window:getWidgetBounds', () => windows.getWidgetBounds())
  handle('window:saveWidgetBounds', (event, x: number, y: number, scale: number) => {
    if (event.sender === windows.widget.webContents) windows.saveWidgetBounds(x, y, scale)
  })
  listen('window:setWidgetBounds', (x: number, y: number, scale: number) => windows.setWidgetBounds(x, y, scale))
  listen('window:showWidgetContextMenu', popup)
}
