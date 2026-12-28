import { useCallback, useEffect, useState } from 'react'
import type { AppConfig, DeepPartial } from '../../../shared/types'

export function useAppConfig() {
  const [config, setConfig] = useState<AppConfig>()
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    let receivedBroadcast = false
    const off = window.api.onConfigChanged(value => {
      receivedBroadcast = true
      setConfig(value)
    })
    void window.api.getConfig().then(value => {
      if (active && !receivedBroadcast) setConfig(value)
    }).catch(() => {
      if (active) setError('读取本地配置失败，请重新打开应用。')
    })
    return () => {
      active = false
      off()
    }
  }, [])

  const update = useCallback((patch: DeepPartial<AppConfig>) => {
    setError('')
    void window.api.updateConfig(patch).catch(() => setError('设置保存失败，请重试。'))
  }, [])
  return { config, update, error }
}
