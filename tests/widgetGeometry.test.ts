import { describe, expect, it } from 'vitest'
import type { WidgetStyleId } from '../src/shared/types'
import { limitWidgetScale, resizeWidget, widgetSize, type ResizeDirection } from '../src/shared/widgetGeometry'

const area = { x: -1200, y: -40, width: 2400, height: 1100 }
const origin = { x: -550, y: 250, ...widgetSize('classic', 1) }

describe('桌面组件缩放', () => {
  it.each<[ResizeDirection, number, number, number, number]>([
    ['n', 0, -47, -550, 203], ['s', 0, 47, -550, 250],
    ['e', 105, 0, -550, 250], ['w', -105, 0, -655, 250],
    ['nw', -105, -19, -655, 203], ['ne', 105, -19, -550, 203],
    ['sw', -105, 19, -655, 250], ['se', 105, 19, -550, 250],
  ])('%s 固定对边且等比放大', (direction, dx, dy, x, y) => {
    expect(resizeWidget('classic', origin, 1, direction, { x: dx, y: dy }, area)).toEqual({
      scale: 1.25, bounds: { x, y, width: 549, height: 259 },
    })
  })

  it('角部使用变化比例更大的轴并保持缩小时的锚点', () => {
    const { scale, bounds } = resizeWidget('classic', origin, 1, 'nw', { x: 21, y: 47 }, area)
    expect(scale).toBe(0.75)
    expect(bounds.x + bounds.width).toBe(origin.x + origin.width)
    expect(bounds.y + bounds.height).toBe(origin.y + origin.height)
  })

  it('将拖拽结果限制到 60%–200%', () => {
    expect(resizeWidget('classic', origin, 1, 'e', { x: -900, y: 0 }, area).scale).toBe(0.6)
    expect(resizeWidget('classic', origin, 1, 'e', { x: 900, y: 0 }, area).scale).toBe(2)
  })

  it('贴屏时限制可用距离并保留对边锚点', () => {
    const workArea = { x: 0, y: 0, width: 700, height: 440 }
    const start = { ...origin, x: 230, y: 120 }
    const { bounds, scale } = resizeWidget('classic', start, 1, 'se', { x: 400, y: 300 }, workArea)
    expect(scale).toBe(1.06)
    expect(bounds).toMatchObject({ x: start.x, y: start.y })
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(700)
    expect(limitWidgetScale('classic', 2, 500, 440)).toBe(1.13)
  })

  it('贴屏后的尺寸舍入不降低原有缩放值', () => {
    const size = widgetSize('classic', 1.23)
    expect(limitWidgetScale('classic', 1.23, size.width, size.height)).toBe(1.23)
  })

  it.each<[WidgetStyleId, number, number]>([
    ['classic', 654, 306], ['compact', 474, 192], ['progress', 654, 360],
  ])('%s 保持等比缩放，阴影边距固定', (style, width, height) => {
    expect(widgetSize(style, 1.5)).toEqual({ width, height })
  })
})
