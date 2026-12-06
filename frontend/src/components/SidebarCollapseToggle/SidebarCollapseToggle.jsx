import { Button } from '@heroui/react'
import { useTranslation } from 'react-i18next'
import IconCollapse from '~icons/solar/alt-arrow-left-linear'
import IconExpand from '~icons/solar/alt-arrow-right-linear'

export default function SidebarCollapseToggle({ collapsed, onToggle }) {
  const { t } = useTranslation()
  const Icon = collapsed ? IconExpand : IconCollapse
  const label = collapsed ? t('workspace.expand') : t('workspace.collapse')

  return (
    <Button
      aria-label={label}
      className={`w-full ${collapsed ? 'justify-center gap-0' : 'justify-start gap-2'}`}
      size="sm"
      variant="ghost"
      onPress={onToggle}
    >
      <Icon className="size-4 shrink-0" />
      <span
        className={`overflow-hidden whitespace-nowrap text-left transition-all duration-300 ${
          collapsed ? 'w-0 opacity-0' : 'opacity-100'
        }`}
      >
        {label}
      </span>
    </Button>
  )
}
