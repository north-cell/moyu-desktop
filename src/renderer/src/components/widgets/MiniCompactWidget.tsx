import { Avatar, Countdown, statusLabels, Summary, type WidgetProps } from './elements'

export function MiniCompactWidget(props: WidgetProps) {
  const { config, metrics } = props
  return <>
    <div className="compact-copy">
      <div className="compact-header">
        <Countdown metrics={metrics} />
        <span className={`status-dot status-${metrics.status}`} title={statusLabels[metrics.status]} aria-label={statusLabels[metrics.status]} />
      </div>
      <Summary {...props} compact />
    </div>
    <Avatar appearance={config.appearance} className="compact-avatar" />
  </>
}
