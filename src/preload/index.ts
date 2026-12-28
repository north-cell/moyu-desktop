import { contextBridge, ipcRenderer } from 'electron'
import type { AppConfig, ElectronAPI } from '../shared/types'

let windowVisible = false
ipcRenderer.on('window:visibility', (_event, visible: boolean) => { windowVisible = visible })

const api: ElectronAPI = {
  getConfig: () => ipcRenderer.invoke('config:get'),
  updateConfig: patch => ipcRenderer.invoke('config:update', patch),
  onConfigChanged: callback => {
    const listener = (_event: Electron.IpcRendererEvent, config: AppConfig) => callback(config)
    ipcRenderer.on('config:changed', listener)
    return () => ipcRenderer.removeListener('config:changed', listener)
  },
  pickAndUploadAvatar: () => ipcRenderer.invoke('avatar:pick'),
  uploadAvatarFromPath: path => ipcRenderer.invoke('avatar:path', path),
  uploadAvatarFromBuffer: payload => ipcRenderer.invoke('avatar:buffer', payload),
  deleteAvatar: id => ipcRenderer.invoke('avatar:delete', id),
  renameAvatar: (id, name) => ipcRenderer.invoke('avatar:rename', id, name),
  pickAndUploadBackground: () => ipcRenderer.invoke('background:pick'),
  clearBackgroundImage: () => ipcRenderer.invoke('background:clear'),
  openSettings: () => ipcRenderer.invoke('window:openSettings'),
  closeSettings: () => ipcRenderer.invoke('window:closeSettings'),
  onWindowVisibilityChanged: callback => {
    const listener = (_event: Electron.IpcRendererEvent, visible: boolean) => callback(visible)
    ipcRenderer.on('window:visibility', listener)
    callback(windowVisible)
    return () => ipcRenderer.removeListener('window:visibility', listener)
  },
  focusWidget: () => ipcRenderer.invoke('window:focusWidget'),
  setWidgetPosition: (x, y) => ipcRenderer.send('window:setWidgetPosition', x, y),
  getWidgetPosition: () => ipcRenderer.invoke('window:getWidgetPosition'),
  saveWidgetPosition: (x, y) => ipcRenderer.invoke('window:saveWidgetPosition', x, y),
  getWidgetBounds: () => ipcRenderer.invoke('window:getWidgetBounds'),
  setWidgetBounds: (x, y, scale) => ipcRenderer.send('window:setWidgetBounds', x, y, scale),
  saveWidgetBounds: (x, y, scale) => ipcRenderer.invoke('window:saveWidgetBounds', x, y, scale),
  onWidgetScalePreview: callback => {
    const listener = (_event: Electron.IpcRendererEvent, scale: number | null) => callback(scale)
    ipcRenderer.on('widget:scalePreview', listener)
    return () => ipcRenderer.removeListener('widget:scalePreview', listener)
  },
  showWidgetContextMenu: () => ipcRenderer.send('window:showWidgetContextMenu'),
}

contextBridge.exposeInMainWorld('api', api)
