import { useOutletContext } from 'react-router-dom'
import type { Character } from './types'

export type AppContext = {
  character: Character
  setCharacter: (c: Character) => void
  motion: boolean
  setMotion: (on: boolean) => void
}

export function useAppContext() {
  return useOutletContext<AppContext>()
}
