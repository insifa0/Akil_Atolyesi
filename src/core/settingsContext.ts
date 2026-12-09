import { createContext, useContext } from 'react'
import type { Dispatch, SetStateAction } from 'react'
import type { AppSettings } from './types'

export const SettingsUpdateContext = createContext<Dispatch<SetStateAction<AppSettings>> | null>(
  null,
)

export function useSettingsUpdater() {
  return useContext(SettingsUpdateContext)
}
