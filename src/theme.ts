export type ThemeChoice = 'light' | 'dark' | 'system'

const STORAGE_KEY = 'cupido.theme'

function systemPrefersDark(): boolean {
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

function applyDarkClass(isDark: boolean): void {
  document.documentElement.classList.toggle('dark', isDark)
}

export function getTheme(): ThemeChoice {
  const stored = window.localStorage.getItem(STORAGE_KEY)
  if (stored === 'light' || stored === 'dark' || stored === 'system') return stored
  return 'system'
}

export function setTheme(theme: ThemeChoice): void {
  window.localStorage.setItem(STORAGE_KEY, theme)
  applyTheme()
}

export function applyTheme(): void {
  const theme = getTheme()
  if (theme === 'dark') applyDarkClass(true)
  else if (theme === 'light') applyDarkClass(false)
  else applyDarkClass(systemPrefersDark())
}
