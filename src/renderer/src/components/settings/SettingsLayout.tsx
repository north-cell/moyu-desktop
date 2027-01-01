import { Brush, Eye, Grid2X2, Scan, SlidersHorizontal, X } from 'lucide-react'
import { useRef, useState } from 'react'
import type { AppConfig, DeepPartial, WorkMetrics } from '../../../../shared/types'
import { AppearanceTab } from './AppearanceTab'
import { BasicSettingsTab } from './BasicSettingsTab'
import { HolidayModal } from './HolidayModal'
import { OverviewPanel } from './OverviewPanel'
import { PreviewPanel } from './PreviewPanel'

export function SettingsLayout({ config, metrics, now, update, error }: {
  config: AppConfig
  metrics: WorkMetrics
  now: Date
  update: (patch: DeepPartial<AppConfig>) => void
  error: string
}) {
  const [preview, setPreview] = useState(false)
  const [tab, setTab] = useState<'basic' | 'appearance'>('basic')
  const holidayModal = useRef<HTMLDialogElement>(null)
  const rightContent = useRef<HTMLDivElement>(null)
  function selectTab(next: typeof tab) {
    setTab(next)
    if (next === 'appearance') setPreview(true)
    rightContent.current?.scrollTo(0, 0)
  }

  return <main className="settings-window" onDragOver={event => event.preventDefault()} onDrop={event => event.preventDefault()}>
    <div className="settings-left">
      <header className="settings-header">
        <button className="header-pill" onClick={() => setPreview(!preview)}>
          {preview ? <Grid2X2 size={15} /> : <Eye size={16} />}{preview ? '今日概览' : '组件预览'}
        </button>
      </header>
      {preview ? <PreviewPanel config={config} metrics={metrics}
        setStyle={widgetStyle => update({ appearance: { widgetStyle } })} />
        : <OverviewPanel config={config} metrics={metrics} now={now} openHolidays={() => holidayModal.current?.showModal()} />}
    </div>
    <div className="settings-right">
      <header className="settings-header">
        <div className="settings-tabs" role="tablist" aria-label="应用设置">
          <button className="header-pill" id="basic-tab" role="tab" aria-selected={tab === 'basic'}
            onClick={() => selectTab('basic')}><SlidersHorizontal size={16} />基础设置</button>
          <button className="header-pill" id="appearance-tab" role="tab" aria-selected={tab === 'appearance'}
            onClick={() => selectTab('appearance')}><Brush size={16} />外观</button>
        </div>
        <div className="window-controls">
          <button aria-label="定位桌面小组件" title="定位桌面小组件" onClick={() => void window.api.focusWidget()}><Scan size={15} /></button>
          <button aria-label="关闭设置" title="关闭设置" onClick={() => void window.api.closeSettings()}><X size={15} /></button>
        </div>
      </header>
      <div ref={rightContent} className="settings-scroll" role="tabpanel" aria-labelledby={`${tab}-tab`}>
        {tab === 'basic' ? <BasicSettingsTab config={config} metrics={metrics} now={now} update={update} />
          : <AppearanceTab appearance={config.appearance} anniversary={config.anniversary}
            update={appearance => update({ appearance })}
            updateAnniversary={anniversary => update({ anniversary })} />}
      </div>
      <footer className="settings-footer">
        {error && <p className="inline-error" role="alert">{error}</p>}
        <button className="blue-button done-button" onClick={() => void window.api.closeSettings()}>完成</button>
      </footer>
    </div>
    <HolidayModal ref={holidayModal} now={now} customHolidays={config.customHolidays}
      update={customHolidays => update({ customHolidays })} />
  </main>
}
