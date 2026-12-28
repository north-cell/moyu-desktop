import { ChevronLeft, ChevronRight, Moon, Sun } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import { WIDGET_STYLES } from '../../../../shared/defaults'
import type { WidgetStyleId } from '../../../../shared/types'
import type { WidgetProps } from '../widgets/elements'
import { WidgetRenderer } from '../widgets/WidgetRenderer'

const styles = Object.keys(WIDGET_STYLES) as WidgetStyleId[]

export function PreviewPanel({ config, metrics, setStyle }: WidgetProps & { setStyle: (id: WidgetStyleId) => void }) {
  const { widgetStyle, frostedGlass, backgroundOpacity } = config.appearance
  const frame = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(320)
  const [dark, setDark] = useState(false)
  const index = styles.indexOf(widgetStyle)
  const style = WIDGET_STYLES[widgetStyle]
  const scale = Math.min(1, (width - 4) / style.width)
  const wallpaper = frostedGlass || backgroundOpacity < 1

  useLayoutEffect(() => {
    const target = frame.current
    if (!target) return
    const measure = () => setWidth(target.clientWidth)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(target)
    return () => observer.disconnect()
  }, [])

  const change = (delta: number) => setStyle(styles[(index + delta + styles.length) % styles.length])
  return <section className="preview-panel" aria-label="组件预览">
    <div className={`preview-stage ${wallpaper ? dark ? 'wallpaper-dark' : 'wallpaper-light' : ''}`}>
      {wallpaper && <button className="wallpaper-toggle" aria-pressed={dark}
        onClick={() => setDark(!dark)}>{dark ? <Sun size={13} /> : <Moon size={13} />}{dark ? '亮模拟壁纸' : '暗模拟壁纸'}</button>}
      <div className="preview-carousel">
        <button className="carousel-arrow" aria-label="上一套样式" onClick={() => change(-1)}><ChevronLeft size={17} /></button>
        <div className="preview-frame" ref={frame}>
          <div className="preview-size" style={{ width: style.width * scale, height: style.height * scale }}>
            <div className="preview-scale" style={{ transform: `scale(${scale})` }}>
              <WidgetRenderer config={config} metrics={metrics} />
            </div>
          </div>
        </div>
        <button className="carousel-arrow" aria-label="下一套样式" onClick={() => change(1)}><ChevronRight size={17} /></button>
      </div>
      <div className="preview-pagination" aria-label="小组件样式">
        {styles.map(id => <button key={id} aria-label={WIDGET_STYLES[id].name} title={WIDGET_STYLES[id].name}
          aria-current={id === widgetStyle} onClick={() => setStyle(id)}><span /></button>)}
        <small>{style.name}</small>
      </div>
    </div>
  </section>
}
