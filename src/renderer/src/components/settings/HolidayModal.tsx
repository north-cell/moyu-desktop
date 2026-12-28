import { Plus, Trash2, X } from 'lucide-react'
import { forwardRef, useState, type FormEvent } from 'react'
import { dateKey } from '../../../../shared/dates'
import { upcomingHolidays } from '../../../../shared/holidays'
import type { CustomHoliday } from '../../../../shared/types'

function endOfNextTwelveMonths(now: Date) {
  const year = now.getFullYear() + 1
  const month = now.getMonth()
  const last = new Date(year, month + 1, 0).getDate()
  return new Date(year, month, Math.min(now.getDate(), last) - 1)
}

export const HolidayModal = forwardRef<HTMLDialogElement, {
  now: Date; customHolidays: CustomHoliday[]; update: (holidays: CustomHoliday[]) => void
}>(function HolidayModal({ now, customHolidays, update }, ref) {
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [date, setDate] = useState('')
  const [repeat, setRepeat] = useState(false)
  const holidays = upcomingHolidays(now, customHolidays, endOfNextTwelveMonths(now))
  const outside = customHolidays.filter(holiday => !holidays.some(item => item.customId === holiday.id))

  function add(event: FormEvent) {
    event.preventDefault()
    if (!name.trim() || !date) return
    update([...customHolidays, { id: crypto.randomUUID(), name: name.trim(), date, repeatYearly: repeat }])
    setAdding(false)
  }

  function remove(id: string) {
    update(customHolidays.filter(item => item.id !== id))
  }

  return <dialog className="dialog holiday-dialog" ref={ref} aria-labelledby="holiday-dialog-title"
    onClose={() => setAdding(false)}>
    <header className="dialog-header">
      <h2 id="holiday-dialog-title">节日管理</h2>
      <button type="button" className="tiny-button" aria-label="关闭节日管理"
        onClick={event => event.currentTarget.closest('dialog')?.close()}><X size={17} /></button>
    </header>
    <div className="holiday-list">
      {holidays.map(holiday => <div className="holiday-row" key={holiday.id}>
        <div>
          <strong>{holiday.name}{holiday.source !== 'official' &&
            <small>{holiday.source === 'estimated' ? '公历日期' : '自定义'}</small>}</strong>
          <span>{holiday.start}{holiday.end !== holiday.start && ` 至 ${holiday.end}`}
            {holiday.source === 'official' && ` · 放假 ${holiday.duration} 天`}</span>
        </div>
        <span className="pill">{holiday.days ? `还有 ${holiday.days} 天` : '今天'}</span>
        {holiday.customId && <button className="tiny-button" aria-label={`删除节日 ${holiday.name}`}
          onClick={() => remove(holiday.customId!)}><Trash2 size={14} /></button>}
      </div>)}
      {outside.length > 0 && <div className="holiday-outside">
        <h3>其他自定义节日</h3>
        {outside.map(holiday => <div className="holiday-row" key={holiday.id}>
          <div><strong>{holiday.name}</strong><span>{holiday.date}{holiday.repeatYearly && ' · 每年重复'}</span></div>
          <button className="tiny-button" aria-label={`删除节日 ${holiday.name}`}
            onClick={() => remove(holiday.id)}><Trash2 size={14} /></button>
        </div>)}
      </div>}
    </div>
    {adding ? <form className="holiday-form" onSubmit={add}>
      <label className="dialog-field">节日名称<input autoFocus value={name} maxLength={20} onChange={event => setName(event.currentTarget.value)} required /></label>
      <label className="dialog-field">日期<input type="date" min="1900-01-01" max="9999-12-31" value={date}
        onChange={event => setDate(event.currentTarget.value)} required /></label>
      <label className="checkbox-field"><input type="checkbox" checked={repeat} onChange={event => setRepeat(event.currentTarget.checked)} />每年重复</label>
      <div className="dialog-actions">
        <button type="button" className="plain-button" onClick={() => setAdding(false)}>取消</button>
        <button className="blue-button" type="submit">添加</button>
      </div>
    </form> : <button className="avatar-upload holiday-add" onClick={() => {
      setName('')
      setDate(dateKey(now))
      setRepeat(false)
      setAdding(true)
    }}><Plus size={15} />添加自定义节日</button>}
  </dialog>
})
