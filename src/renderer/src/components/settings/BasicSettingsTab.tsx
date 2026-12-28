import { CalendarDays, ChevronDown, Clock3, Coffee, Coins, Monitor, Wallet } from 'lucide-react'
import { useEffect, useState } from 'react'
import { isBigWeek, scheduledDays, workInterval } from '../../../../shared/calculator'
import { dateKey, mondayOf } from '../../../../shared/dates'
import { MAX_WIDGET_SCALE, MIN_WIDGET_SCALE, PRESETS } from '../../../../shared/defaults'
import type { AppConfig, DeepPartial, IncomeType, WorkdayPreset } from '../../../../shared/types'
import type { WidgetProps } from '../widgets/elements'
import { Label, Range, Switch } from './controls'

const days = ['日', '一', '二', '三', '四', '五', '六']
const incomes: Record<IncomeType, string> = { monthly: '月薪', daily: '日薪', hourly: '时薪', yearly: '年薪' }

function Amount({ amount, change }: { amount: number; change: (value: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null)
  return <label className="amount control"><span>¥</span>
    <input aria-label="收入金额" inputMode="decimal" value={draft ?? amount}
      onFocus={() => setDraft(String(amount))}
      onBlur={() => {
        if (draft === '') change(0)
        setDraft(null)
      }}
      onChange={event => {
        const value = event.currentTarget.value
        if (!/^\d{0,9}(?:\.\d{0,2})?$/.test(value)) return
        setDraft(value)
        if (value !== '' && value !== '.') change(Number(value))
      }} />
  </label>
}

function TimeRange({ prefix, from, to, update }: {
  prefix: string; from: string; to: string; update: (side: 'from' | 'to', value: string) => void
}) {
  return <div className="time-range control">
    <input type="time" aria-label={`${prefix}开始`} value={from}
      onChange={event => { if (event.currentTarget.value) update('from', event.currentTarget.value) }} />
    <span>至</span>
    <input type="time" aria-label={`${prefix}结束`} value={to}
      onChange={event => { if (event.currentTarget.value) update('to', event.currentTarget.value) }} />
  </div>
}

const windowOptions = [
  ['alwaysOnTop', '窗口置顶'], ['locked', '锁定组件位置'], ['autoLaunch', '开机自启动'],
] as const

export function BasicSettingsTab({ config, metrics, now, update }: WidgetProps & {
  now: Date
  update: (patch: DeepPartial<AppConfig>) => void
}) {
  const { schedule, income } = config
  const [scalePreview, setScalePreview] = useState<number | null>(null)
  useEffect(() => window.api.onWidgetScalePreview(setScalePreview), [])
  const activeDays = scheduledDays(now, schedule)
  const setSchedule = (patch: Partial<AppConfig['schedule']>) => update({ schedule: patch })
  const invalidLunch = schedule.lunchBreakEnabled && !workInterval(now, schedule).lunch

  function setPreset(preset: WorkdayPreset) {
    const next = { ...schedule, preset, workdays: activeDays }
    setSchedule({ preset, workdays: scheduledDays(now, next) })
  }

  return <div className="settings-cards">
    <section className="settings-card" aria-label="工作日设置">
      <div className="setting-row">
        <Label icon={CalendarDays}>工作日</Label>
        <label className="select-control preset-select">
          <select aria-label="工作日预设" value={schedule.preset} onChange={event => setPreset(event.currentTarget.value as WorkdayPreset)}>
            {Object.entries(PRESETS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select><ChevronDown size={14} />
        </label>
      </div>
      <div className="weekday-pills" role="group" aria-label="每周工作日">
        {[1, 2, 3, 4, 5, 6, 0].map(day => <button key={day} className="pill" aria-pressed={activeDays.includes(day)}
          onClick={() => setSchedule({
            preset: 'custom',
            workdays: activeDays.includes(day) ? activeDays.filter(value => value !== day) : [...activeDays, day],
          })}>周{days[day]}</button>)}
      </div>
      {schedule.preset === 'alternate' && <div className="setting-row divided">
        <span>本周安排</span>
        <label className="select-control">
          <select aria-label="本周安排" value={isBigWeek(now, schedule) ? 'big' : 'small'} onChange={event => {
            const big = event.currentTarget.value === 'big'
            setSchedule({
              alternateAnchorMonday: dateKey(mondayOf(now)),
              alternateAnchorIsBigWeek: big,
              workdays: big ? [1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5],
            })
          }}>
            <option value="big">本周大周（单休）</option><option value="small">本周小周（双休）</option>
          </select><ChevronDown size={14} />
        </label>
      </div>}
      <div className="setting-row compact-row divided" title="自动结合中国法定节假日与补班计算休息日与工作天数">
        <span>法定节假日调休</span>
        <Switch label="法定节假日调休" checked={schedule.respectCnHolidays} onChange={respectCnHolidays => setSchedule({ respectCnHolidays })} />
      </div>
    </section>
    <section className="settings-card" aria-label="工作时间设置">
      <div className="setting-row">
        <Label icon={Clock3}>工作时间</Label>
        <TimeRange prefix="工作时间" from={schedule.workStart} to={schedule.workEnd}
          update={(side, value) => setSchedule(side === 'from' ? { workStart: value } : { workEnd: value })} />
      </div>
      <div className="setting-row divided">
        <Label icon={Coffee}>午休时间</Label>
        <Switch label="午休时间" checked={schedule.lunchBreakEnabled} onChange={lunchBreakEnabled => setSchedule({ lunchBreakEnabled })} />
      </div>
      {schedule.lunchBreakEnabled && <div className="lunch-options">
        <TimeRange prefix="午休时间" from={schedule.lunchStart} to={schedule.lunchEnd}
          update={(side, value) => setSchedule(side === 'from' ? { lunchStart: value } : { lunchEnd: value })} />
        {invalidLunch && <small>请将午休设在工作时间内，并保留有效工时。</small>}
      </div>}
    </section>
    <section className="settings-card" aria-label="发薪与收入">
      <div className="setting-row">
        <Label icon={Wallet}>发薪日</Label>
        <div className="inline-controls">每月
          <label className="select-control payday-select"><select aria-label="每月发薪日" value={income.payday}
            onChange={event => update({ income: { payday: Number(event.currentTarget.value) } })}>
            {Array.from({ length: 31 }, (_, index) => <option key={index + 1} value={index + 1}>{index + 1}</option>)}
          </select><ChevronDown size={13} /></label>日
        </div>
      </div>
      <div className="setting-row divided">
        <Label icon={Coins}>收入</Label>
        <div className="inline-controls">
          <label className="select-control"><select aria-label="收入类型" value={income.type}
            onChange={event => update({ income: { type: event.currentTarget.value as IncomeType } })}>
            {Object.entries(incomes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select><ChevronDown size={13} /></label>
          <Amount amount={income.amount} change={amount => update({ income: { amount } })} />
        </div>
      </div>
      <p className="wage-note">本月工作 {metrics.workdaysInMonth} 天，折合每日 ¥{metrics.dailyWage.toFixed(2)}</p>
    </section>
    <section className="settings-card" aria-label="桌面与系统">
      <div className="setting-row group-title"><Label icon={Monitor}>桌面与系统</Label></div>
      <div className="divided">
        <Range label="组件大小" value={Math.round((scalePreview ?? config.window.scale) * 100)}
          min={MIN_WIDGET_SCALE * 100} max={MAX_WIDGET_SCALE * 100} step={5}
          onChange={value => update({ window: { scale: value / 100 } })}>
          <button className="pill" type="button" aria-label="重置组件大小为 100%"
            onClick={() => update({ window: { scale: 1 } })}>100%</button>
        </Range>
      </div>
      {windowOptions.map(([key, label]) => <div className="setting-row compact-row divided" key={key}>
        <span>{label}</span>
        <Switch label={label} checked={config.window[key]} onChange={value => update({ window: { [key]: value } })} />
      </div>)}
    </section>
  </div>
}
