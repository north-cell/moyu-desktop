import { BarChart3, BriefcaseBusiness, CalendarDays, ChevronRight, Coins, PartyPopper } from 'lucide-react'
import { Avatar, Countdown, Progress, statusLabels, type WidgetProps } from '../widgets/elements'
import type { ReactNode } from 'react'

const weekday = ['日', '一', '二', '三', '四', '五', '六']
const dateLabel = (date: Date) => `${date.getMonth() + 1}月${date.getDate()}日`

function SummaryItem({ icon, color, label, value, detail, onClick }: {
  icon: ReactNode; color: string; label: string; value: string; detail: string; onClick?: () => void
}) {
  const content = <>
    <span className={`summary-icon ${color}`}>{icon}</span>
    <span className="summary-body">
      <span className="summary-label">{label}{onClick && <ChevronRight size={13} />}</span>
      <strong title={value}>{value}</strong>
      <small title={detail}>{detail}</small>
    </span>
  </>
  return onClick ? <button className="summary-item" onClick={onClick}>{content}</button> :
    <div className="summary-item">{content}</div>
}

export function OverviewPanel({ config, metrics, now, openHolidays }: WidgetProps & { now: Date; openHolidays: () => void }) {
  const rest = metrics.nextRestDay
  return <section className="overview" aria-label="今日概览">
    <div className="overview-date">
      <span><CalendarDays size={17} />{dateLabel(now)} · 星期{weekday[now.getDay()]}</span>
      <span className={`overview-status status-${metrics.status}`}><BriefcaseBusiness size={15} />{statusLabels[metrics.status]}</span>
    </div>
    <div className="overview-hero">
      <Countdown metrics={metrics} overview />
      <Avatar appearance={config.appearance} className="overview-avatar" />
    </div>
    <Progress config={config} metrics={metrics} overview />
    <div className="overview-grid">
      <SummaryItem icon={<Coins />} color="summary-blue" label="发薪日"
        value={metrics.daysToPayday ? `还有 ${metrics.daysToPayday} 天` : '今天发薪'} detail={`每月 ${config.income.payday} 日`} />
      <SummaryItem icon={<CalendarDays />} color="summary-orange" label="距离休息日"
        value={rest ? rest.days === 0 ? '休息中' : `还有 ${rest.days} 天` : '暂无'}
        detail={rest ? `${dateLabel(rest.date)} · 周${weekday[rest.date.getDay()]}` : '未来两周无休'} />
      <SummaryItem icon={<PartyPopper />} color="summary-coral" label="下一个节日" onClick={openHolidays}
        value={metrics.nextHoliday.name} detail={metrics.nextHoliday.days ? `还有 ${metrics.nextHoliday.days} 天` : '今天'} />
      <SummaryItem icon={<BarChart3 />} color="summary-green" label="今天赚了" value={`¥${metrics.todayEarned.toFixed(2)}`}
        detail={`本月已赚 ¥${metrics.monthEarned.toFixed(2)}`} />
    </div>
  </section>
}
