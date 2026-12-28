import { Avatar, Countdown, Progress, statusLabels, Summary, type WidgetProps } from './elements'

export function ProgressBarWidget(props: WidgetProps) {
  const { config, metrics } = props
  return <>
    <div className="progress-widget-main">
      <div>
        <span className={`progress-widget-status status-${metrics.status}`}><i />{statusLabels[metrics.status]}</span>
        <Countdown metrics={metrics} />
      </div>
      <Avatar appearance={config.appearance} className="progress-avatar" />
    </div>
    <Progress {...props} />
    <Summary {...props} />
  </>
}
