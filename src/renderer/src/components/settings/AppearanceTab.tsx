import { ChevronDown, CircleAlert, Grid2X2, ImageIcon, Palette, Plus, Trash2, Type } from 'lucide-react'
import { useState } from 'react'
import { BACKGROUND_COLORS, DISPLAY_FIELDS, FONT_COLORS, FONTS } from '../../../../shared/defaults'
import type { AppConfig, DisplayFieldKey } from '../../../../shared/types'
import { AvatarManager } from './AvatarManager'
import { Label, Range, Swatches, Switch } from './controls'

type Appearance = AppConfig['appearance']

export function AppearanceTab({ appearance, update }: { appearance: Appearance; update: (patch: Partial<Appearance>) => void }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function editBackground(clear: boolean) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      if (clear) await window.api.clearBackgroundImage()
      else {
        const result = await window.api.pickAndUploadBackground()
        if (!result.ok && result.error) setError(result.error)
      }
    } catch {
      setError('无法保存背景图，请重试。')
    } finally {
      setBusy(false)
    }
  }

  function toggleField(key: DisplayFieldKey) {
    const enabled = appearance.displayFields.includes(key)
    update({ displayFields: enabled ? appearance.displayFields.filter(field => field !== key) : [...appearance.displayFields, key] })
  }

  return <div className="settings-cards appearance-cards">
    <section className="settings-card" aria-label="显示内容与形象">
      <div className="setting-row display-row">
        <Label icon={Grid2X2}>显示内容<span className="info-tip" title="选择要在桌面小组件上展示的信息块"><CircleAlert size={13} /></span></Label>
        <div className="display-pills" aria-label="显示内容" role="group">
          {Object.entries(DISPLAY_FIELDS).map(([id, name]) => <button className="pill" key={id}
            aria-pressed={appearance.displayFields.includes(id as DisplayFieldKey)} onClick={() => toggleField(id as DisplayFieldKey)}>{name}</button>)}
        </div>
      </div>
      <AvatarManager appearance={appearance} update={update} />
    </section>
    <section className="settings-card" aria-label="背景设置">
      <div className="setting-row">
        <Label icon={ImageIcon}>背景</Label>
        <div className="inline-controls" aria-label="背景类型" role="group">
          <button className="pill" aria-pressed={appearance.backgroundType === 'color'} onClick={() => update({ backgroundType: 'color' })}>颜色</button>
          <button className="pill" aria-pressed={appearance.backgroundType === 'image'} onClick={() => update({ backgroundType: 'image' })}>图片</button>
        </div>
      </div>
      <div className="divided background-controls">
        {appearance.backgroundType === 'color' ? <Swatches label="背景颜色" colors={BACKGROUND_COLORS}
          value={appearance.backgroundColor} onChange={backgroundColor => update({ backgroundColor })} /> : <>
          <div className="background-image-row">
            {appearance.backgroundImageUrl && <img src={appearance.backgroundImageUrl} alt="当前背景图" />}
            <button className="avatar-upload" disabled={busy} onClick={() => void editBackground(false)}>
              <Plus size={14} />{appearance.backgroundImageUrl ? '更换背景图' : '上传背景图'}
            </button>
            {appearance.backgroundImageUrl && <button className="tiny-button" aria-label="清除背景图"
              disabled={busy} onClick={() => void editBackground(true)}><Trash2 size={14} /></button>}
          </div>
          <Range label="背景遮罩浓度" value={Math.round(appearance.backgroundOverlayOpacity * 100)} min={0} max={70}
            onChange={value => update({ backgroundOverlayOpacity: value / 100 })} />
        </>}
        {error && <p className="inline-error" role="alert">{error}</p>}
      </div>
      <div className="divided">
        <Range label="背景不透明度" value={Math.round(appearance.backgroundOpacity * 100)} min={0} max={100}
          onChange={value => update({ backgroundOpacity: value / 100 })} />
        <div className="setting-row compact-row">
          <span>毛玻璃效果</span>
          <Switch checked={appearance.frostedGlass} label="毛玻璃效果" onChange={frostedGlass => update({ frostedGlass })} />
        </div>
      </div>
    </section>
    <section className="settings-card" aria-label="字体设置">
      <div className="setting-row">
        <Label icon={Type}>字体</Label>
        <label className="select-control font-select">
          <select aria-label="字体" value={appearance.fontFamily} onChange={event => update({ fontFamily: event.currentTarget.value })}>
            {FONTS.map(([label, family]) => <option key={family} value={family}>{label}</option>)}
          </select><ChevronDown size={14} />
        </label>
      </div>
      <div className="setting-row divided font-color-row">
        <Label icon={Palette}>字体颜色</Label>
        <Swatches label="字体颜色" colors={FONT_COLORS} value={appearance.fontColor} onChange={fontColor => update({ fontColor })} />
      </div>
    </section>
  </div>
}
