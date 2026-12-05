import { useState } from 'react'
import { writeLocal } from '../utils/storage'

export type Theme = 'light' | 'dark'

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(() =>
    document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light',
  )

  const toggle = () => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark'
    document.documentElement.dataset.theme = next
    writeLocal('themePreference', next)
    setTheme(next)
  }

  return { theme, toggle }
}
