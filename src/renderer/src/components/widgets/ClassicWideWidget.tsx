import { Avatar, Countdown, details, type WidgetProps } from './elements'

export function ClassicWideWidget({ config, metrics }: WidgetProps) {
  const { appearance } = config
  const info = details(metrics)
  const dense = appearance.displayFields.length >= 5
  return <>
    <div className="classic-copy">
      <Countdown metrics={metrics} />
      {appearance.displayFields.length > 0 && <div className={`classic-details${dense ? ' classic-details-dense' : ''}`}>
        {appearance.displayFields.map(key => {
          const { label, value, unit } = info[key]
          const isMoney = key === 'income' || key === 'monthIncome'
          const numberClass = value.length > 7 ? 'long-number' : (dense && value.length >= 6) || value.length >= 7 ? 'medium-number' : ''
          return <div className={`classic-stat${isMoney ? ' classic-stat-wide' : ''}`} key={key}>
            <span className={label.length > 3 && key === 'holiday' ? 'long-label' : ''} title={label}>{label}</span>
            <strong className={numberClass} title={value}>{value}</strong>
            <span>{unit}</span>
          </div>
        })}
      </div>}
    </div>
    <Avatar appearance={appearance} className="classic-avatar" />
  </>
}
