import { useTranslation } from 'react-i18next'
import { useParams } from 'react-router-dom'

export default function WorkspaceSection() {
  const { t } = useTranslation()
  const { section } = useParams()

  return (
    <div className="mt-8 flex min-h-[22rem] items-center justify-center rounded-2xl border border-dashed border-separator text-sm text-foreground/40">
      {t(`workspace.menu.${section}`)} · {t('workspace.placeholder')}
    </div>
  )
}
