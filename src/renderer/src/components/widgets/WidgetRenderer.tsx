import type { CSSProperties } from 'react'
import { WIDGET_STYLES } from '../../../../shared/defaults'
import { ClassicWideWidget } from './ClassicWideWidget'
import { MiniCompactWidget } from './MiniCompactWidget'
import { ProgressBarWidget } from './ProgressBarWidget'
import type { WidgetProps } from './elements'

const layouts = { classic: ClassicWideWidget, compact: MiniCompactWidget, progress: ProgressBarWidget }

export function WidgetRenderer({ config, metrics }: WidgetProps) {
  const appearance = config.appearance
  const { widgetStyle, backgroundColor, backgroundType, backgroundImageUrl } = appearance
  const size = WIDGET_STYLES[widgetStyle]
  const image = backgroundType === 'image' ? backgroundImageUrl : null
  const red = Number.parseInt(backgroundColor.slice(1, 3), 16)
  const green = Number.parseInt(backgroundColor.slice(3, 5), 16)
  const blue = Number.parseInt(backgroundColor.slice(5, 7), 16)
  const dark = red * 0.299 + green * 0.587 + blue * 0.114 < 140
  const opacity = appearance.backgroundOpacity
  const tile = opacity === 0 ? 'transparent' :
    image ? `rgb(128 128 128 / ${0.17 * opacity})` :
    dark ? `rgb(255 255 255 / ${0.15 * opacity})` :
    backgroundColor === '#FFFFFF' ? `rgb(234 236 239 / ${opacity})` : `rgb(0 0 0 / ${0.07 * opacity})`
  const style = {
    width: size.width, height: size.height,
    '--widget-bg': backgroundColor, '--widget-opacity': appearance.backgroundOpacity,
    '--widget-tile': tile, '--widget-font': appearance.fontFamily, '--widget-ink': appearance.fontColor,
    '--widget-image': image ? `url("${image}")` : 'none',
    '--widget-shade': image ? appearance.backgroundOverlayOpacity : 0,
  } as CSSProperties
  const Layout = layouts[widgetStyle]
  return <article className={`widget-card widget-${widgetStyle} ${appearance.frostedGlass ? 'widget-glass' : ''} ${opacity === 0 ? 'widget-transparent' : ''}`}
    data-widget-style={widgetStyle} style={style} aria-label={size.name}>
    <div className="widget-backdrop" />
    <Layout config={config} metrics={metrics} />
  </article>
}
