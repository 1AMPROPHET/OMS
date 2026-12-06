import { Button } from '@heroui/react'
import { useTranslation } from 'react-i18next'
import IconCheck from '~icons/solar/check-circle-bold'
import IconGlobe from '~icons/solar/global-linear'
import IconUser from '~icons/solar/user-circle-linear'
import ThemeSwitch from '../ThemeSwitch/ThemeSwitch'

const languages = [
  { code: 'zh', label: '中文' },
  { code: 'en', label: 'English' },
]

export default function TopBar({ fullWidth = false, user, onLogin }) {
  const { t, i18n } = useTranslation()
  const isZh = i18n.language.startsWith('zh')

  return (
    <header className="app-header">
      <div
        className={
          fullWidth
            ? 'flex h-16 w-full items-center justify-between gap-4 px-4 sm:px-6'
            : 'app-container flex h-16 items-center justify-between gap-4'
        }
      >
        <div className="flex items-center gap-8">
          <span className="text-lg font-black tracking-[-0.05em]">
            OMS<span className="text-foreground/40">®</span>
          </span>
          <nav className="hidden items-center gap-6 text-sm text-foreground/50 md:flex">
            {[t('nav.home'), t('nav.orders'), t('nav.insights')].map((item, index) => (
              <span key={item} className={index === 0 ? 'text-foreground' : undefined}>
                {item}
              </span>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <ThemeSwitch />

          <div className="group relative">
            <Button
              aria-label={t('header.language')}
              className="gap-1.5"
              size="sm"
              variant="ghost"
            >
              <IconGlobe className="size-4" />
              <span>{isZh ? '中文' : 'EN'}</span>
            </Button>
            <div className="invisible absolute right-0 top-full z-50 pt-2 opacity-0 transition-all duration-150 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100">
              <div className="language-popover w-36 rounded-xl border border-separator p-1 shadow-xl">
                {languages.map((language) => {
                  const isActive = i18n.language.startsWith(language.code)
                  return (
                    <button
                      key={language.code}
                      className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm text-foreground/70 transition-colors hover:bg-surface-secondary hover:text-foreground"
                      type="button"
                      onClick={() => i18n.changeLanguage(language.code)}
                    >
                      <span>{language.label}</span>
                      {isActive ? <IconCheck className="size-4 text-[var(--focus)]" /> : null}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          {user ? (
            <span className="hidden items-center gap-1.5 text-sm text-foreground/60 sm:flex">
              <IconUser className="size-4" />
              {user.username}
            </span>
          ) : (
            <Button size="sm" variant="ghost" onPress={onLogin}>
              {t('header.login')}
            </Button>
          )}
        </div>
      </div>
    </header>
  )
}
