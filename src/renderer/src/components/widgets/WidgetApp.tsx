import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { Pin, Settings } from 'lucide-react'
import { WIDGET_MARGIN } from '../../../../shared/defaults'
import type { AppConfig, DeepPartial, WidgetBounds, WorkMetrics } from '../../../../shared/types'
import { limitWidgetScale, RESIZE_DIRECTIONS, resizeWidget, widgetSize, type ResizeDirection } from '../../../../shared/widgetGeometry'
import { WidgetRenderer } from './WidgetRenderer'

type Point = { x: number; y: number }
type Origin = WidgetBounds & { workArea: WidgetBounds }

interface Drag {
  start: Point
  delta: Point
  origin: Promise<Origin>
  bounds?: Origin
  pointerId: number
  originScale: number
  direction?: ResizeDirection
  active: boolean
  frame?: number
}

export function WidgetApp({ config, metrics, update }: {
  config: AppConfig
  metrics: WorkMetrics
  update: (patch: DeepPartial<AppConfig>) => void
}) {
  const surface = useRef<HTMLElement>(null)
  const drag = useRef<Drag | null>(null)
  const blockDoubleClick = useRef(0)
  const [liveScale, setLiveScale] = useState<number | null>(null)
  const [resizing, setResizing] = useState(false)
  const [viewport, setViewport] = useState(() => ({ width: innerWidth, height: innerHeight }))
  const { locked, scale } = config.window
  const widgetStyle = config.appearance.widgetStyle
  // Fractional display scaling can round the native client area by one logical pixel.
  const fittedScale = limitWidgetScale(widgetStyle, scale, viewport.width + 1, viewport.height + 1)

  useEffect(() => {
    const measure = () => setViewport({ width: innerWidth, height: innerHeight })
    window.addEventListener('resize', measure)
    measure()
    return () => window.removeEventListener('resize', measure)
  }, [])

  useEffect(() => {
    const current = drag.current
    if (!current) return
    if (current.frame !== undefined) cancelAnimationFrame(current.frame)
    drag.current = null
    setResizing(false)
    setLiveScale(null)
  }, [locked, widgetStyle, scale])

  function queueFrame(current: Drag) {
    if (current.frame !== undefined) return
    current.frame = requestAnimationFrame(() => {
      current.frame = undefined
      if (drag.current !== current || !current.bounds) return
      const origin = current.bounds
      if (current.direction) {
        const next = resizeWidget(widgetStyle, origin, current.originScale, current.direction, current.delta, origin.workArea)
        setLiveScale(next.scale)
        window.api.setWidgetBounds(next.bounds.x, next.bounds.y, next.scale)
      } else {
        window.api.setWidgetPosition(origin.x + current.delta.x, origin.y + current.delta.y)
      }
    })
  }

  function start(event: PointerEvent<HTMLElement>, direction?: ResizeDirection) {
    if (event.button !== 0 || locked || drag.current || (event.target as Element).closest('button')) return
    if (direction) event.stopPropagation()
    surface.current?.setPointerCapture(event.pointerId)
    const current: Drag = {
      start: { x: event.screenX, y: event.screenY }, delta: { x: 0, y: 0 },
      origin: window.api.getWidgetBounds(), active: false, pointerId: event.pointerId, direction, originScale: fittedScale,
    }
    drag.current = current
    void current.origin.then(bounds => {
      current.bounds = bounds
      if (drag.current === current && current.active) queueFrame(current)
    }).catch(() => {
      if (drag.current === current) {
        drag.current = null
        setResizing(false)
        setLiveScale(null)
      }
    })
  }

  function move(event: PointerEvent<HTMLElement>) {
    const current = drag.current
    if (!current || locked || event.pointerId !== current.pointerId) return
    if (current.direction) event.stopPropagation()
    current.delta = { x: event.screenX - current.start.x, y: event.screenY - current.start.y }
    if (!current.active) {
      if (Math.hypot(current.delta.x, current.delta.y) <= (current.direction ? 0 : 4)) return
      current.active = true
      if (current.direction) setResizing(true)
    }
    queueFrame(current)
  }

  function finish(event: PointerEvent<HTMLElement>) {
    const current = drag.current
    if (!current || event.pointerId !== current.pointerId) return
    if (current.direction) event.stopPropagation()
    drag.current = null
    if (current.frame !== undefined) cancelAnimationFrame(current.frame)
    if (!current.active) return
    blockDoubleClick.current = Date.now() + 350
    const direction = current.direction
    if (direction) {
      setResizing(false)
      void current.origin.then(origin => {
        const next = resizeWidget(widgetStyle, origin, current.originScale, direction, current.delta, origin.workArea)
        setLiveScale(next.scale)
        return window.api.saveWidgetBounds(next.bounds.x, next.bounds.y, next.scale)
      }).catch(() => undefined).finally(() => {
        if (!drag.current) setLiveScale(null)
      })
    } else {
      void current.origin.then(({ x, y }) => window.api.saveWidgetPosition(x + current.delta.x, y + current.delta.y))
        .catch(() => undefined)
    }
  }

  const activeScale = liveScale ?? fittedScale
  const size = widgetSize(widgetStyle, activeScale)
  const frame = {
    width: size.width - WIDGET_MARGIN * 2,
    height: size.height - WIDGET_MARGIN * 2,
    '--widget-scale': activeScale,
    '--widget-shadow-unit': `${1 / Math.max(1, activeScale)}px`,
  } as CSSProperties

  return <main ref={surface} className={`widget-window ${locked ? 'widget-locked' : ''}`}
    onPointerDown={event => start(event)} onPointerMove={move} onPointerUp={finish}
    onPointerCancel={finish} onLostPointerCapture={finish}
    onDoubleClick={event => {
      if (!(event.target as Element).closest('button') && Date.now() > blockDoubleClick.current) void window.api.openSettings()
    }}
    onContextMenu={event => {
      event.preventDefault()
      window.api.showWidgetContextMenu()
    }}>
    <div className="widget-stage" style={frame}>
      <div className="widget-scaled"><WidgetRenderer config={config} metrics={metrics} /></div>
      {!locked && RESIZE_DIRECTIONS.map(direction => <div key={direction} aria-hidden="true"
        className={`widget-resize-handle widget-resize-${direction}`} data-resize={direction}
        onPointerDown={event => start(event, direction)} />)}
      <div className="widget-tools">
        <button className={config.window.alwaysOnTop ? 'is-active' : ''} aria-label="窗口置顶" title="窗口置顶"
          aria-pressed={config.window.alwaysOnTop} onClick={() => update({ window: { alwaysOnTop: !config.window.alwaysOnTop } })}><Pin /></button>
        <button aria-label="打开设置" title="打开设置" onClick={() => void window.api.openSettings()}><Settings /></button>
      </div>
      <span aria-hidden="true" className={`widget-resize-percent ${resizing ? 'is-resizing' : ''}`}>
        {Math.round(activeScale * 100)}%
      </span>
    </div>
  </main>
}
