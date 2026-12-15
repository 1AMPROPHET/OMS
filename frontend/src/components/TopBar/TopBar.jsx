import { Avatar, Button } from '@heroui/react'
import { HoverCard } from '@heroui-pro/react/hover-card'
import { useTranslation } from 'react-i18next'
import IconCheck from '~icons/solar/check-circle-bold'
import IconGlobe from '~icons/solar/global-linear'
import IconLogout from '~icons/solar/logout-2-linear'
import IconUser from '~icons/solar/user-circle-linear'
import ThemeSwitch from '../ThemeSwitch/ThemeSwitch'

const languages = [
  { code: 'zh', label: '中文' },
  { code: 'en', label: 'English' },
]

export default function TopBar({ fullWidth = false, user, onLogin, onLogout }) {
  const { t, i18n } = useTranslation()
  const isZh = i18n.language.startsWith('zh')

  const roleName = (code) => {
    if (!code) return ''
    const key = `role.names.${code}`
    const label = t(key, { defaultValue: code })
    return label
  }

  const infoItems = user
    ? [
        { label: t('account.role'), value: roleName(user.role) },
        { label: t('account.email'), value: user.email },
        { label: t('account.department'), value: user.department },
        { label: t('account.jobTitle'), value: user.jobTitle },
        { label: t('account.status'), value: user.status },
        { label: t('account.joinedAt'), value: user.joinedAt },
      ].filter((item) => item.value)
    : []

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

          <HoverCard closeDelay={150} openDelay={150}>
            <HoverCard.Trigger>
              <Button
                aria-label={t('header.language')}
                className="gap-1.5"
                size="sm"
                variant="ghost"
              >
                <IconGlobe className="size-4" />
                <span>{isZh ? '中文' : 'EN'}</span>
              </Button>
            </HoverCard.Trigger>
            <HoverCard.Content
              className="language-popover w-36 rounded-xl border border-separator p-1 shadow-xl"
              offset={10}
              placement="bottom end"
            >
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
            </HoverCard.Content>
          </HoverCard>

          {user ? (
            <HoverCard closeDelay={200} openDelay={150}>
              <HoverCard.Trigger>
                <Button aria-label={user.username} className="gap-2 px-2" size="sm" variant="ghost">
                  <Avatar className="size-7 shrink-0 bg-transparent" size="sm">
                    {user.avatar ? <Avatar.Image alt={user.username} src={user.avatar} /> : null}
                    <Avatar.Fallback className="bg-transparent">
                      <IconUser className="size-5" />
                    </Avatar.Fallback>
                  </Avatar>
                  <span className="hidden max-w-32 truncate text-sm text-foreground/70 sm:inline">
                    {user.username}
                  </span>
                </Button>
              </HoverCard.Trigger>
              <HoverCard.Content
                className="account-popover w-72 rounded-xl border border-separator p-3 shadow-xl"
                offset={10}
                placement="bottom end"
              >
                <div className="flex items-center gap-3 border-b border-separator pb-3">
                  <Avatar className="size-10 shrink-0 bg-transparent" size="md">
                    {user.avatar ? (
                      <Avatar.Image alt={user.username} src={user.avatar} />
                    ) : null}
                    <Avatar.Fallback className="bg-transparent">
                      <IconUser className="size-6" />
                    </Avatar.Fallback>
                  </Avatar>
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate text-sm font-semibold text-foreground">
                      {user.username}
                    </span>
                    <span className="truncate text-xs text-foreground/50">
                      {roleName(user.role)}
                    </span>
                  </div>
                </div>

                {infoItems.length > 0 ? (
                  <dl className="flex flex-col gap-2 py-3 text-xs">
                    {infoItems.map((item) => (
                      <div key={item.label} className="flex items-start justify-between gap-4">
                        <dt className="shrink-0 text-foreground/50">{item.label}</dt>
                        <dd className="min-w-0 truncate text-right text-foreground/80">
                          {item.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                ) : null}

                {onLogout ? (
                  <div className="border-t border-separator pt-2">
                    <Button
                      className="button--text button--text-danger w-full justify-start gap-2"
                      size="sm"
                      variant="ghost"
                      onPress={onLogout}
                    >
                      <IconLogout className="size-4" />
                      {t('header.logout')}
                    </Button>
                  </div>
                ) : null}
              </HoverCard.Content>
            </HoverCard>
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
