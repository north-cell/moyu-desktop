import { useAppConfig } from './hooks/useAppConfig'
import { useWorkMetrics } from './hooks/useWorkMetrics'
import { SettingsLayout } from './components/settings/SettingsLayout'
import { WidgetApp } from './components/widgets/WidgetApp'
import type { AppConfig, DeepPartial } from '../../shared/types'

type Props = { config: AppConfig; update: (patch: DeepPartial<AppConfig>) => void; error: string }

function ConnectedApp(props: Props) {
  const isWidget = location.hash === '#/widget'
  const { now, metrics } = useWorkMetrics(props.config)
  return isWidget
    ? <WidgetApp config={props.config} update={props.update} metrics={metrics} />
    : <SettingsLayout {...props} now={now} metrics={metrics} />
}

export function App() {
  const { config, update, error } = useAppConfig()
  return config ? <ConnectedApp config={config} update={update} error={error} /> :
    error ? <p className="startup-error" role="alert">{error}</p> : null
}
