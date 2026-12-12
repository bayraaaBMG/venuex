import { useState } from 'react'

type Theme = 'light' | 'dark'

/** Анхны утгыг public/theme-init.js тавьсан байна. */
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(() => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'))
  const toggle = () => {
    const next = theme === 'dark' ? 'light' : 'dark'
    document.documentElement.dataset.theme = next
    try {
      localStorage.setItem('venuex:theme', next)
    } catch {
      // Хадгалах боломжгүй бол энэ удаад л хэрэгжинэ.
    }
    setTheme(next)
  }
  return { theme, toggle }
}
