import { useOutletContext } from 'react-router-dom'

export type AppContext = {
  motion: boolean
  setMotion: (on: boolean) => void
}

export function useAppContext() {
  return useOutletContext<AppContext>()
}
