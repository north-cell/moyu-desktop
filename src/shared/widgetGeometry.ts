import { MAX_WIDGET_SCALE, MIN_WIDGET_SCALE, WIDGET_MARGIN, WIDGET_STYLES } from './defaults'
import type { WidgetBounds, WidgetStyleId } from './types'

export const RESIZE_DIRECTIONS = ['n', 's', 'e', 'w', 'nw', 'ne', 'sw', 'se'] as const
export type ResizeDirection = typeof RESIZE_DIRECTIONS[number]

const margins = WIDGET_MARGIN * 2

export function normalizeWidgetScale(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 1
  return Math.round(Math.min(MAX_WIDGET_SCALE, Math.max(MIN_WIDGET_SCALE, value)) * 100) / 100
}

export function widgetSize(style: WidgetStyleId, scale: number) {
  const base = WIDGET_STYLES[style]
  return {
    width: Math.round(base.width * scale) + margins,
    height: Math.round(base.height * scale) + margins,
  }
}

export function limitWidgetScale(style: WidgetStyleId, scale: number, width: number, height: number) {
  const base = WIDGET_STYLES[style]
  const limit = Math.min((width - margins + 0.499) / base.width, (height - margins + 0.499) / base.height)
  return Math.min(normalizeWidgetScale(scale), Math.max(0.01, Math.floor(limit * 100) / 100))
}

export function fitWidgetBounds(bounds: WidgetBounds, area: WidgetBounds): WidgetBounds {
  const { x, y, width, height } = bounds
  return {
    x: Math.max(area.x, Math.min(Math.round(x), area.x + area.width - width)),
    y: Math.max(area.y, Math.min(Math.round(y), area.y + area.height - height)),
    width,
    height,
  }
}

export function resizeWidget(
  style: WidgetStyleId, origin: WidgetBounds, originScale: number, direction: ResizeDirection,
  delta: { x: number; y: number }, area: WidgetBounds,
) {
  const base = WIDGET_STYLES[style]
  const west = direction.includes('w')
  const north = direction.includes('n')
  const horizontal = west || direction.includes('e')
  const vertical = north || direction.includes('s')
  const dx = horizontal ? (west ? -delta.x : delta.x) / base.width : 0
  const dy = vertical ? (north ? -delta.y : delta.y) / base.height : 0
  const change = Math.abs(dx) >= Math.abs(dy) ? dx : dy

  // Cap size at the fixed anchor so the opposite edge stays put even at a screen boundary.
  const right = origin.x + origin.width
  const bottom = origin.y + origin.height
  const width = west ? right - area.x : area.x + area.width - origin.x
  const height = north ? bottom - area.y : area.y + area.height - origin.y
  const minimumSize = widgetSize(style, MIN_WIDGET_SCALE)
  const scale = limitWidgetScale(style, originScale + change,
    Math.max(width, Math.min(area.width, minimumSize.width)),
    Math.max(height, Math.min(area.height, minimumSize.height)))
  const size = widgetSize(style, scale)
  return {
    scale,
    bounds: fitWidgetBounds({
      ...size,
      x: west ? right - size.width : origin.x,
      y: north ? bottom - size.height : origin.y,
    }, area),
  }
}
