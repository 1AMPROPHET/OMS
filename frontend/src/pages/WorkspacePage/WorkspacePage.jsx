import { useEffect, useState } from 'react'
import { Button, ListBox, Tooltip } from '@heroui/react'
import { useTranslation } from 'react-i18next'
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import IconLogout from '~icons/solar/logout-2-linear'
import IconOverview from '~icons/solar/widget-5-linear'
import IconOrder from '~icons/solar/cart-3-linear'
import IconMaterial from '~icons/solar/box-linear'
import IconUpload from '~icons/solar/upload-linear'
import IconAccount from '~icons/solar/user-circle-linear'
import IconSetting from '~icons/solar/settings-linear'
import SidebarCollapseToggle from '../../components/SidebarCollapseToggle/SidebarCollapseToggle'
import TopBar from '../../components/TopBar/TopBar'

const menuDefs = [
  { key: 'overview', icon: IconOverview },
  { key: 'order', icon: IconOrder },
  { key: 'material', icon: IconMaterial },
  { key: 'upload', icon: IconUpload },
  { key: 'account', icon: IconAccount },
  { key: 'setting', icon: IconSetting },
]

const menuKeys = menuDefs.map((item) => item.key)

export default function WorkspacePage({ user, onLogout }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [collapsed, setCollapsed] = useState(false)
  const section = pathname.split('/')[2]

  // 工作台禁止页面整体滚动
  useEffect(() => {
    const root = document.documentElement
    root.classList.add('no-page-scroll')
    return () => root.classList.remove('no-page-scroll')
  }, [])

  if (!menuKeys.includes(section)) {
    return <Navigate replace to="/workspace/overview" />
  }

  const activeLabel = t(`workspace.menu.${section}`)

  return (
    <div className="app-shell">
      <TopBar fullWidth user={user} />

      <div className="workspace-layout">
        <aside className="workspace-sidebar" data-collapsed={collapsed}>
          {collapsed ? null : (
            <p className="px-3 text-[0.65rem] uppercase tracking-[0.3em] text-foreground/40">
              {t('workspace.menuLabel')}
            </p>
          )}
          <nav className="mt-4">
            <ListBox
              aria-label={t('workspace.menuLabel')}
              className={`text-sm ${collapsed ? '' : '-mx-1'}`}
              selectedKeys={[section]}
              selectionMode="single"
              onSelectionChange={(keys) => {
                const [key] = Array.from(keys)
                if (key) navigate(`/workspace/${key}`)
              }}
            >
              {menuDefs.map(({ key, icon: Icon }) => {
                const label = t(`workspace.menu.${key}`)
                return (
                  <ListBox.Item
                    key={key}
                    className={`rounded-lg data-[focused=true]:bg-[var(--sidebar-item-focus)] data-[selected=true]:bg-[var(--sidebar-item-selected)] ${
                      collapsed ? 'justify-center gap-0' : ''
                    }`}
                    id={key}
                    textValue={label}
                  >
                    {collapsed ? (
                      <Tooltip closeDelay={0} delay={100}>
                        <Tooltip.Trigger className="flex items-center justify-center">
                          <Icon className="size-5 shrink-0" />
                        </Tooltip.Trigger>
                        <Tooltip.Content offset={10} placement="right">
                          {label}
                        </Tooltip.Content>
                      </Tooltip>
                    ) : (
                      <Icon className="size-5 shrink-0" />
                    )}
                    <span
                      className={`overflow-hidden whitespace-nowrap transition-all duration-300 ${
                        collapsed ? 'w-0 opacity-0' : 'opacity-100'
                      }`}
                    >
                      {label}
                    </span>
                  </ListBox.Item>
                )
              })}
            </ListBox>
          </nav>
          <div className="mt-auto flex flex-col gap-2 pt-8">
            <SidebarCollapseToggle
              collapsed={collapsed}
              onToggle={() => setCollapsed((prev) => !prev)}
            />
            <Button
              aria-label={t('header.logout')}
              className={`w-full ${collapsed ? 'justify-center gap-0' : 'justify-start gap-2'}`}
              size="sm"
              variant="ghost"
              onPress={onLogout}
            >
              <IconLogout className="size-4 shrink-0" />
              <span
                className={`overflow-hidden whitespace-nowrap transition-all duration-300 ${
                  collapsed ? 'w-0 opacity-0' : 'opacity-100'
                }`}
              >
                {t('header.logout')}
              </span>
            </Button>
            {collapsed ? null : (
              <p className="hidden px-3 text-[0.65rem] uppercase tracking-[0.3em] text-foreground/25 md:block">
                OMS® 2026
              </p>
            )}
          </div>
        </aside>

        <main className="workspace-main">
          <div className="flex items-end justify-between gap-6 border-b border-separator pb-5">
            <div>
              <h1 className="text-3xl font-black tracking-[-0.04em] sm:text-5xl">
                {activeLabel}
              </h1>
            </div>
            <span className="hidden items-center gap-1.5 text-sm text-foreground/50 sm:flex">
              {user.username}
            </span>
          </div>

          <Outlet />
        </main>
      </div>
    </div>
  )
}
