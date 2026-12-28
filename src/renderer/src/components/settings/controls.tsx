import type { ComponentType, ReactNode } from 'react'

export function Label({ icon: Icon, children }: { icon: ComponentType<{ size?: number }>; children: ReactNode }) {
  return <span className="control-label"><Icon size={15} />{children}</span>
}

export function Switch({ checked, label, onChange, title }: {
  checked: boolean
  label: string
  onChange: (checked: boolean) => void
  title?: string
}) {
  return <button type="button" className="switch" role="switch" aria-label={label} aria-checked={checked}
    title={title} onClick={() => onChange(!checked)}><span /></button>
}

export function Range({ label, value, min, max, step = 1, onChange, children }: {
  label: string
  value: number
  min: number
  max: number
  step?: number
  onChange: (value: number) => void
  children?: ReactNode
}) {
  return <div className="range-row">
    <label className="range-control">
      <span>{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={event => onChange(event.currentTarget.valueAsNumber)} />
      <output>{value}%</output>
    </label>
    {children}
  </div>
}

export function Swatches({ colors, value, label, onChange }: {
  colors: string[][]
  value: string
  label: string
  onChange: (color: string) => void
}) {
  return <div className="swatches" role="group" aria-label={label}>
    {colors.map(([name, color]) => <button key={color} type="button" className="swatch"
      aria-label={`${label} · ${name}`} title={`${name} ${color}`} style={{ backgroundColor: color }}
      aria-pressed={value.toUpperCase() === color} onClick={() => onChange(color)} />)}
    <label className="swatch custom-color" title={`自定义${label}`}>
      <input type="color" aria-label={`自定义${label}`} value={value} onInput={event => onChange(event.currentTarget.value)} />
    </label>
  </div>
}
