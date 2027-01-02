import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { SITE } from '../config/site'
import { settingsApi } from '../services/contentService'
import { useAuth } from './AuthContext'

const SettingsContext = createContext(null)

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(SITE)
  const [loading, setLoading] = useState(true)
  const { user } = useAuth()

  useEffect(() => {
    let active = true
    settingsApi
      .get()
      .then((next) => {
        if (active && next) setSettings(next)
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [user?.uid])

  const value = useMemo(
    () => ({
      settings,
      loading,
      save: async (next) => setSettings(await settingsApi.save(next)),
    }),
    [settings, loading],
  )

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
}

export const useSettings = () => useContext(SettingsContext)
