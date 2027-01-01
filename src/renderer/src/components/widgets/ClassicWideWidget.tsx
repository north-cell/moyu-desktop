import { Avatar, Countdown, details, type WidgetProps } from './elements'

export function ClassicWideWidget({ config, metrics }: WidgetProps) {
  const { appearance } = config
  const info = details(metrics)
  const grid = appearance.displayFields.length >= 6
  const dense = appearance.displayFields.length === 5
  return <>
    <div className="classic-copy">
      <Countdown metrics={metrics} />
      {appearance.displayFields.length > 0 && <div className={`classic-details${grid ? ' classic-details-grid' : dense ? ' classic-details-dense' : ''}`}>
        {appearance.displayFields.map(key => {
          const { label, value, unit } = info[key]
          const isMoney = key === 'income' || key === 'monthIncome'
          const isDateUnit = key === 'anniversary'
          const numberClass = value.length > 7 ? 'long-number' : (dense && value.length >= 6) || value.length >= 7 ? 'medium-number' : ''
          return <div className={`classic-stat${isMoney ? ' classic-stat-wide' : isDateUnit ? ' classic-stat-date' : ''}`} key={key}>
            <span className={label.length > 3 && (key === 'holiday' || key === 'anniversary') ? 'long-label' : ''} title={label}>{label}</span>
            {grid ? <div className="classic-stat-line">
              {isMoney && unit && <span>{unit}</span>}
              <strong className={numberClass} title={value}>{value}</strong>
              {!isMoney && unit && <span className={isDateUnit ? 'date-unit' : ''} title={unit}>{unit}</span>}
            </div> : <>
              <strong className={numberClass} title={value}>{value}</strong>
              {unit && <span className={isDateUnit ? 'date-unit' : ''} title={unit}>{unit}</span>}
            </>}
          </div>
        })}
      </div>}
    </div>
    <Avatar appearance={appearance} className="classic-avatar" />
  </>
}
