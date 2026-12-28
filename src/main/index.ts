import { app, dialog, session } from 'electron'
import { isAbsolute, join } from 'node:path'
import { Assets, registerAssetScheme } from './assets'
import { registerIpc, setAutoLaunch } from './ipc'
import { ConfigStore } from './store'
import { createMenus } from './tray'
import { Windows } from './windows'

registerAssetScheme()
app.setAppUserModelId('cn.moyu.desktop')
app.setName('打工人摸鱼')
const profile = app.commandLine.getSwitchValue('user-data-dir')
app.setPath('userData', isAbsolute(profile) ? profile : join(app.getPath('appData'), 'moyu-desktop'))

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.whenReady().then(() => {
    const userData = app.getPath('userData')
    const store = new ConfigStore(userData)
    const assets = new Assets(userData, store)
    assets.installProtocol()
    session.defaultSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false))
    session.defaultSession.setPermissionCheckHandler(() => false)
    const icon = app.isPackaged ? join(process.resourcesPath, 'icon.png') : join(app.getAppPath(), 'resources/icon.png')
    const windows = new Windows(store, icon)
    const menus = createMenus(windows, store, icon)
    registerIpc(store, assets, windows, menus.popup)
    store.subscribe((config, previous) => {
      windows.apply(config, previous)
      if (config === store.current) windows.broadcast(config)
    })
    if (store.current.window.autoLaunch) setAutoLaunch(true)
    if (store.firstRun && !process.argv.includes('--hidden')) windows.openSettings()

    app.on('second-instance', () => windows.openSettings())
    app.on('activate', () => windows.openSettings())
    app.on('before-quit', () => {
      windows.quit()
      menus.destroy()
    })
  }).catch(error => {
    dialog.showErrorBox('启动失败', error instanceof Error ? error.message : String(error))
    app.quit()
  })
}
