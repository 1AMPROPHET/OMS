import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import IconMoon from '~icons/solar/moon-linear'
import IconSun from '~icons/solar/sun-linear'

export const THEME_STORAGE_KEY = 'oms.theme'

const SYSTEM_QUERY = '(prefers-color-scheme: dark)'

function readSystemTheme() {
  return window.matchMedia?.(SYSTEM_QUERY).matches ? 'dark' : 'light'
}

function hasStoredTheme() {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY)
    return stored === 'light' || stored === 'dark'
  } catch {
    return false
  }
}

export function readStoredTheme() {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY)
    if (stored === 'light' || stored === 'dark') return stored
  } catch {
    return readSystemTheme()
  }
  return readSystemTheme()
}

export function applyTheme(theme) {
  const isDark = theme === 'dark'
  const themeName = isDark ? 'glass-dark' : 'glass-light'
  const root = document.documentElement

  root.classList.remove('light', 'dark', 'glass-light', 'glass-dark')
  if (isDark) root.classList.add('dark')
  root.classList.add(themeName)
  root.setAttribute('data-theme', themeName)
}

export default function ThemeSwitch() {
  const { t } = useTranslation()
  const [theme, setTheme] = useState(readStoredTheme)
  const [followSystem, setFollowSystem] = useState(() => !hasStoredTheme())
  const isDark = theme === 'dark'

  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  useEffect(() => {
    if (!followSystem) return undefined
    const media = window.matchMedia(SYSTEM_QUERY)
    const handleChange = (event) => setTheme(event.matches ? 'dark' : 'light')
    media.addEventListener('change', handleChange)
    return () => media.removeEventListener('change', handleChange)
  }, [followSystem])

  const toggleTheme = () => {
    const next = isDark ? 'light' : 'dark'
    setFollowSystem(false)
    setTheme(next)
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next)
    } catch {}
  }

  return (
    <button
      aria-checked={isDark}
      aria-label={isDark ? t('theme.toLight') : t('theme.toDark')}
      className="relative h-8 w-16 shrink-0 cursor-pointer rounded-full border border-separator bg-[var(--theme-switch-track)] transition-colors hover:bg-[var(--theme-switch-track-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]"
      role="switch"
      type="button"
      onClick={toggleTheme}
    >
      <span
        aria-hidden="true"
        className={`absolute left-1 top-1 size-6 rounded-full bg-[var(--theme-switch-thumb)] shadow-[var(--theme-switch-thumb-shadow)] transition-transform duration-300 ease-out ${
          isDark ? 'translate-x-8' : 'translate-x-0'
        }`}
      />
      <IconSun
        aria-hidden="true"
        className={`absolute left-2 top-1/2 z-10 size-4 -translate-y-1/2 transition-colors duration-300 ${
          isDark
            ? 'text-[var(--theme-switch-icon-inactive)]'
            : 'text-[var(--theme-switch-icon-active)]'
        }`}
      />
      <IconMoon
        aria-hidden="true"
        className={`absolute right-2 top-1/2 z-10 size-4 -translate-y-1/2 transition-colors duration-300 ${
          isDark
            ? 'text-[var(--theme-switch-icon-active)]'
            : 'text-[var(--theme-switch-icon-inactive)]'
        }`}
      />
    </button>
  )
}
