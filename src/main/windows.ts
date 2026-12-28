import { BrowserWindow, screen, type BrowserWindowConstructorOptions, type WebContents } from 'electron'
import { join } from 'node:path'
import type { AppConfig, WidgetBounds, WidgetStyleId } from '../shared/types'
import { fitWidgetBounds, limitWidgetScale, widgetSize } from '../shared/widgetGeometry'
import type { ConfigStore } from './store'

const devUrl = process.env.ELECTRON_RENDERER_URL

const webPreferences: BrowserWindowConstructorOptions['webPreferences'] = {
  preload: join(__dirname, '../preload/index.js'),
  contextIsolation: true,
  nodeIntegration: false,
  sandbox: true,
  spellcheck: false,
  backgroundThrottling: false,
}

function matchingWorkArea(bounds: WidgetBounds) {
  const area = screen.getDisplayMatching(bounds).workArea
  const overlaps = bounds.x < area.x + area.width && bounds.y < area.y + area.height &&
    bounds.x + bounds.width > area.x && bounds.y + bounds.height > area.y
  return overlaps ? area : undefined
}

const workAreaAt = (bounds: WidgetBounds) => matchingWorkArea(bounds) ?? screen.getPrimaryDisplay().workArea

function fittedWidget(style: WidgetStyleId, scale: number, area: WidgetBounds, point?: { x: number; y: number }) {
  const effectiveScale = limitWidgetScale(style, scale, area.width, area.height)
  const size = widgetSize(style, effectiveScale)
  const initial = { x: area.x + area.width - size.width - 16, y: area.y + area.height - size.height - 16 }
  return { scale: effectiveScale, bounds: fitWidgetBounds({ ...(point ?? initial), ...size }, area) }
}

const validPosition = (x: number, y: number) => [x, y].every(value => Number.isFinite(value) && Math.abs(value) < 100_000)

export class Windows {
  readonly widget: BrowserWindow
  private settings: BrowserWindow | null = null
  private settingsVisible = false
  private quitting = false
  private resizePreview: number | null = null
  private displayUpdate: ReturnType<typeof setTimeout> | undefined

  constructor(private readonly store: ConfigStore, private readonly icon: string) {
    const config = store.current
    const { x, y, scale } = config.window
    const style = config.appearance.widgetStyle
    const point = x === null || y === null ? undefined : { x, y }
    const proposed = point && { ...point, ...widgetSize(style, scale) }
    const area = proposed && matchingWorkArea(proposed)
    const initial = fittedWidget(style, scale, area ?? screen.getPrimaryDisplay().workArea, area ? point : undefined)
    this.widget = new BrowserWindow({
      ...initial.bounds,
      show: false, transparent: true, frame: false, hasShadow: false, resizable: false,
      maximizable: false, fullscreenable: false, skipTaskbar: true, backgroundColor: '#00000000',
      alwaysOnTop: config.window.alwaysOnTop, icon,
      webPreferences,
    })
    this.applyBounds(initial.bounds, this.widget.getBounds())
    this.widget.on('close', event => {
      if (this.quitting) return
      event.preventDefault()
      this.widget.hide()
    })
    this.load(this.widget, 'widget')
    this.widget.once('ready-to-show', () => this.widget.showInactive())

    const updateDisplay = () => {
      clearTimeout(this.displayUpdate)
      this.displayUpdate = setTimeout(() => this.fitWidget(), 100)
    }
    screen.on('display-removed', updateDisplay)
    screen.on('display-metrics-changed', updateDisplay)
  }

  private load(window: BrowserWindow, route: 'widget' | 'settings') {
    window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    window.webContents.on('will-navigate', event => event.preventDefault())
    // With background throttling disabled, document.hidden does not reflect native window visibility.
    const publishVisibility = () => {
      if (!window.webContents.isDestroyed()) {
        window.webContents.send('window:visibility', window.isVisible() && !window.isMinimized())
      }
    }
    window.webContents.on('did-finish-load', publishVisibility)
    window.on('show', publishVisibility)
    window.on('hide', publishVisibility)
    window.on('minimize', publishVisibility)
    window.on('restore', publishVisibility)
    const load = devUrl ? window.loadURL(`${devUrl}#/${route}`) :
      window.loadFile(join(__dirname, '../renderer/index.html'), { hash: `/${route}` })
    void load.catch(error => console.error('窗口加载失败', error))
  }

  accepts(contents: WebContents): boolean {
    return contents === this.widget.webContents || contents === this.settings?.webContents
  }

  openSettings(): void {
    if (this.settings && !this.settings.isDestroyed()) {
      if (this.settingsVisible) {
        this.settings.show()
        this.settings.focus()
      }
      return
    }
    const settings = new BrowserWindow({
      width: 960, height: 610, minWidth: 880, minHeight: 560, show: false,
      frame: false, autoHideMenuBar: true, backgroundColor: '#FFFFFF', icon: this.icon,
      title: '打工人摸鱼', fullscreenable: false, maximizable: false,
      webPreferences,
    })
    this.settings = settings
    this.settingsVisible = false
    settings.center()
    settings.on('close', event => {
      if (this.quitting) return
      event.preventDefault()
      settings.hide()
    })
    settings.once('ready-to-show', () => {
      this.settingsVisible = true
      settings.show()
      settings.focus()
    })
    settings.on('closed', () => { this.settings = null })
    this.load(settings, 'settings')
  }

  closeSettings(): void { this.settings?.hide() }

  focusWidget(): void {
    if (this.widget.isMinimized()) this.widget.restore()
    this.fitWidget()
    this.widget.show()
    this.widget.moveTop()
    this.widget.focus()
  }

  quit(): void {
    this.quitting = true
    clearTimeout(this.displayUpdate)
  }

  moveWidget(x: number, y: number): void {
    if (this.store.current.window.locked || this.widget.isDestroyed()) return
    if (!validPosition(x, y)) return
    this.widget.setPosition(Math.round(x), Math.round(y))
  }

  getWidgetPosition() {
    const [x, y] = this.widget.getPosition()
    return { x, y }
  }

  saveWidgetPosition(x: number, y: number): void {
    if (this.store.current.window.locked) return
    this.moveWidget(x, y)
    this.fitWidget()
  }

  getWidgetBounds() {
    const bounds = this.widget.getBounds()
    return { ...bounds, workArea: workAreaAt(bounds) }
  }

  private setResizePreview(scale: number | null): void {
    if (this.resizePreview === scale) return
    this.resizePreview = scale
    if (this.settings && !this.settings.isDestroyed()) this.settings.webContents.send('widget:scalePreview', scale)
  }

  setWidgetBounds(x: number, y: number, scale: number): void {
    if (this.store.current.window.locked || this.widget.isDestroyed() ||
      !validPosition(x, y) || !Number.isFinite(scale)) return
    const current = this.widget.getBounds()
    const fitted = fittedWidget(this.store.current.appearance.widgetStyle, scale, workAreaAt(current), { x, y })
    this.applyBounds(fitted.bounds, current)
    this.setResizePreview(fitted.scale)
  }

  saveWidgetBounds(x: number, y: number, scale: number): void {
    if (this.store.current.window.locked || this.widget.isDestroyed()) return
    this.setWidgetBounds(x, y, scale)
    const committed = this.resizePreview
    this.setResizePreview(null)
    if (committed !== null) this.store.update({ window: { ...this.getWidgetPosition(), scale: committed } })
  }

  private applyBounds(bounds: WidgetBounds, previous: WidgetBounds): void {
    if (bounds.x !== previous.x || bounds.y !== previous.y ||
      bounds.width !== previous.width || bounds.height !== previous.height) this.widget.setBounds(bounds)
  }

  private fitWidget(): void {
    if (this.widget.isDestroyed()) return
    const { appearance, window } = this.store.current
    const previous = this.widget.getBounds()
    const { bounds } = fittedWidget(appearance.widgetStyle, window.scale, workAreaAt(previous), previous)
    this.applyBounds(bounds, previous)
    this.setResizePreview(null)
    this.store.update({ window: this.getWidgetPosition() })
  }

  apply(config: AppConfig, previous: AppConfig): void {
    if (this.widget.isDestroyed()) return
    if (config.window.alwaysOnTop !== previous.window.alwaysOnTop) this.widget.setAlwaysOnTop(config.window.alwaysOnTop)
    if (config.appearance.widgetStyle !== previous.appearance.widgetStyle ||
      config.window.scale !== previous.window.scale ||
      (config.window.locked && this.resizePreview !== null)) this.fitWidget()
  }

  broadcast(config: AppConfig): void {
    for (const window of [this.widget, this.settings]) {
      if (window && !window.isDestroyed() && !window.webContents.isDestroyed()) {
        window.webContents.send('config:changed', config)
      }
    }
  }
}
