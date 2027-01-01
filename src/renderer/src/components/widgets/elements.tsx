import type { AppConfig, DisplayFieldKey, WorkMetrics, WorkStatus } from '../../../../shared/types'
import { BUILTIN_AVATARS } from '../../../../shared/defaults'
import { formatCountdown } from '../../../../shared/calculator'

export interface WidgetProps { config: AppConfig; metrics: WorkMetrics }

export const statusLabels: Record<WorkStatus, string> = {
  rest: '休息中', before_work: '未上班', working: '工作中', lunch: '午休中', off_work: '已下班',
}

export function Avatar({ appearance, className = '' }: { appearance: AppConfig['appearance']; className?: string }) {
  const avatar = appearance.avatars.find(item => item.id === appearance.selectedAvatarId) ?? BUILTIN_AVATARS[0]
  return <div className={`avatar-view ${className}`}>
    <img src={avatar.url} alt={avatar.name} draggable={false}
      style={{ transform: `scale(${appearance.avatarFlipX ? -appearance.avatarScale : appearance.avatarScale}, ${appearance.avatarScale})` }} />
  </div>
}

export function Countdown({ metrics, overview = false }: { metrics: WorkMetrics; overview?: boolean }) {
  const { status, countdownMs } = metrics
  const label = status === 'before_work' ? '上班还有' : status === 'rest' ? '今日状态' : '下班还有'
  return <div className="countdown">
    <div className="countdown-label">{overview && status !== 'rest' ? `距离${label}` : label}</div>
    <div className={`countdown-value ${status === 'rest' ? 'countdown-rest' : ''}`}>
      {status === 'rest' ? '休息中' : formatCountdown(countdownMs)}
    </div>
    {status === 'off_work' && <div className="countdown-note">辛苦了，准点下班！</div>}
  </div>
}

export function Progress({ config, metrics, overview }: WidgetProps & { overview?: boolean }) {
  const value = Math.round(metrics.progress * 100)
  return <div className="progress-box">
    <div className="progress-track" role="progressbar" aria-label="今日进度" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
      <span style={{ width: `${metrics.progress * 100}%` }} />
    </div>
    <div className="progress-labels">
      <span>{config.schedule.workStart}{overview && ' 上班'}</span>
      <strong>今日进度 {value}%</strong>
      <span>{config.schedule.workEnd}{overview && ' 下班'}</span>
    </div>
  </div>
}

export function details(metrics: WorkMetrics): Record<DisplayFieldKey, { label: string; value: string; unit: string; summary: string }> {
  const { daysToPayday, daysToFriday, nextHoliday, todayEarned, monthEarned, anniversary } = metrics
  const todayMoney = todayEarned.toFixed(3)
  const monthMoney = monthEarned.toFixed(2)
  const anniversaryDate = anniversary.date.replace(/-/g, '.')
  const anniversaryDetail = anniversary.kind === 'today'
    ? { label: anniversary.name, value: '今天', unit: anniversaryDate, summary: `${anniversary.name} 今天` }
    : { label: anniversary.name, value: String(anniversary.days), unit: anniversaryDate, summary: `${anniversary.name} ${anniversary.days}天` }
  return {
    payday: { label: '发薪', value: String(daysToPayday), unit: '天', summary: `发薪 ${daysToPayday}天` },
    friday: { label: '周五', value: String(daysToFriday), unit: '天', summary: `周五 ${daysToFriday}天` },
    holiday: { label: nextHoliday.name, value: String(nextHoliday.days), unit: '天', summary: `${nextHoliday.name} ${nextHoliday.days}天` },
    income: { label: '今日赚', value: todayMoney, unit: '¥', summary: `今日赚 ¥${todayMoney}` },
    monthIncome: { label: '本月赚', value: monthMoney, unit: '¥', summary: `本月赚 ¥${monthMoney}` },
    anniversary: anniversaryDetail,
  }
}

export function Summary({ config, metrics, compact = false }: WidgetProps & { compact?: boolean }) {
  const { displayFields } = config.appearance
  const info = details(metrics)
  const keys: DisplayFieldKey[] = compact
    ? (['income', 'monthIncome', 'anniversary', 'payday', 'friday', 'holiday'] as const).filter(key => displayFields.includes(key)).slice(0, 2)
    : displayFields
  if (!keys.length) return null
  const densityClass = !compact && keys.length >= 6 ? ' widget-summaries-wrap'
    : !compact && keys.length >= 5 ? ' widget-summaries-dense' : ''
  return <div className={`widget-summaries${densityClass}`}>
    {keys.map(key => <span className="widget-summary" key={key} title={info[key].summary}>{info[key].summary}</span>)}
  </div>
}
