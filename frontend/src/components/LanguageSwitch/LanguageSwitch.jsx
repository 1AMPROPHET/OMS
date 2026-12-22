import { Button } from '@heroui/react'
import { HoverCard } from '@heroui-pro/react/hover-card'
import { useTranslation } from 'react-i18next'
import IconCheck from '~icons/solar/check-circle-bold'
import IconGlobe from '~icons/solar/global-linear'

const languages = [
  { code: 'zh', label: '中文' },
  { code: 'en', label: 'English' },
]

export default function LanguageSwitch({ className = '' }) {
  const { t, i18n } = useTranslation()
  const isZh = i18n.language.startsWith('zh')

  return (
    <HoverCard closeDelay={150} openDelay={150}>
      <HoverCard.Trigger>
        <Button
          aria-label={t('header.language')}
          className={`gap-1.5 ${className}`}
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
  )
}
