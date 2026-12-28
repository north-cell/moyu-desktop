import { app, Menu, nativeImage, Tray, type MenuItemConstructorOptions } from 'electron'
import { WIDGET_STYLES } from '../shared/defaults'
import type { WidgetStyleId } from '../shared/types'
import type { ConfigStore } from './store'
import type { Windows } from './windows'

export function createMenus(windows: Windows, store: ConfigStore, iconPath: string) {
  const tray = new Tray(nativeImage.createFromPath(iconPath).resize({ width: 32, height: 32, quality: 'best' }))
  tray.setToolTip('打工人摸鱼')
  tray.on('click', () => windows.openSettings())
  tray.on('double-click', () => windows.openSettings())

  function build(forTray: boolean) {
    const { appearance, window } = store.current
    const items: MenuItemConstructorOptions[] = [
      { label: '打开设置 / 今日概览', click: () => windows.openSettings() },
      {
        label: '切换组件样式',
        submenu: (Object.keys(WIDGET_STYLES) as WidgetStyleId[]).map(id => ({
          label: WIDGET_STYLES[id].name, type: 'radio', checked: appearance.widgetStyle === id,
          click: () => store.update({ appearance: { widgetStyle: id } }),
        })),
      },
      {
        label: '快速切换形象',
        submenu: appearance.avatars.map(avatar => ({
          label: avatar.name, type: 'radio', checked: appearance.selectedAvatarId === avatar.id,
          click: () => store.update({ appearance: { selectedAvatarId: avatar.id } }),
        })),
      },
      { label: '重置默认大小 (100%)', click: () => store.update({ window: { scale: 1 } }) },
      { type: 'separator' },
      {
        label: '窗口置顶', type: 'checkbox', checked: window.alwaysOnTop,
        click: item => store.update({ window: { alwaysOnTop: item.checked } }),
      },
      {
        label: '锁定位置', type: 'checkbox', checked: window.locked,
        click: item => store.update({ window: { locked: item.checked } }),
      },
      { type: 'separator' },
      { label: '退出应用', click: () => app.quit() },
    ]
    if (forTray) items.splice(1, 0, { label: '唤出桌面小组件', click: () => windows.focusWidget() })
    return Menu.buildFromTemplate(items)
  }

  const refreshTray = () => tray.setContextMenu(build(true))
  refreshTray()
  store.subscribe((config, previous) => {
    if (config.window.alwaysOnTop !== previous.window.alwaysOnTop ||
      config.window.locked !== previous.window.locked ||
      config.appearance.widgetStyle !== previous.appearance.widgetStyle ||
      config.appearance.selectedAvatarId !== previous.appearance.selectedAvatarId ||
      JSON.stringify(config.appearance.avatars) !== JSON.stringify(previous.appearance.avatars)) refreshTray()
  })

  return {
    popup: () => build(false).popup({ window: windows.widget }),
    destroy: () => tray.destroy(),
  }
}
