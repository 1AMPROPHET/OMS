import { useCallback, useEffect, useState } from 'react'
import { Button, ListBox, Tooltip } from '@heroui/react'
import { useTranslation } from 'react-i18next'
import { Navigate, useLocation, useNavigate, useOutlet } from 'react-router-dom'
import IconLogout from '~icons/solar/logout-2-linear'
import IconOverview from '~icons/solar/widget-5-linear'
import IconOrder from '~icons/solar/cart-3-linear'
import IconMaterial from '~icons/solar/box-linear'
import IconUpload from '~icons/solar/upload-linear'
import IconAccount from '~icons/solar/user-circle-linear'
import IconRole from '~icons/solar/users-group-rounded-linear'
import IconSetting from '~icons/solar/settings-linear'
import { fetchRoles } from '../../api'
import SidebarCollapseToggle from '../../components/SidebarCollapseToggle/SidebarCollapseToggle'
import TopBar from '../../components/TopBar/TopBar'
import Loading from '../../components/Loading/Loading'
import { DEFAULT_ROLE_MENUS, normalizeRole } from '../../constants/menuPermissions'

const menuDefs = [
  { key: 'overview', icon: IconOverview },
  { key: 'order', icon: IconOrder },
  { key: 'material', icon: IconMaterial },
  { key: 'upload', icon: IconUpload },
  { key: 'account', icon: IconAccount },
  { key: 'role', icon: IconRole },
  { key: 'setting', icon: IconSetting },
]

const menuKeys = menuDefs.map((item) => item.key)

// 右侧内容切换：先渐出旧内容，动画结束后再渐入新内容
function SectionFade({ sectionKey, children }) {
  // 缓存当前展示的内容，切换菜单时用于播放渐出动画
  const [rendered, setRendered] = useState({ key: sectionKey, node: children })
  const [phase, setPhase] = useState('enter')

  useEffect(() => {
    if (sectionKey === rendered.key) return undefined
    setPhase('leave')
    const timer = window.setTimeout(() => {
      setRendered({ key: sectionKey, node: children })
      setPhase('enter')
    }, 140)
    return () => window.clearTimeout(timer)
  }, [children, rendered.key, sectionKey])

  // 渐出阶段继续渲染上一段内容，其余阶段跟随路由渲染
  const node = phase === 'leave' ? rendered.node : children

  return (
    <div className="section-fade" data-phase={phase}>
      {node}
    </div>
  )
}

export default function WorkspacePage({ user, onLogout, onUserUpdated }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [collapsed, setCollapsed] = useState(false)
  // null 表示权限尚未加载完成，此时先不做拦截
  const [allowedMenus, setAllowedMenus] = useState(null)
  const section = pathname.split('/')[2]

  const loadPermissions = useCallback(async () => {
    const roleCode = normalizeRole(user?.role)
    try {
      const roles = await fetchRoles()
      const matched = roles?.find((role) => role.code === roleCode)
      setAllowedMenus(matched?.menus ?? DEFAULT_ROLE_MENUS[roleCode] ?? menuKeys)
    } catch {
      setAllowedMenus(DEFAULT_ROLE_MENUS[roleCode] ?? menuKeys)
    }
  }, [user?.role])

  useEffect(() => {
    loadPermissions()
  }, [loadPermissions])

  // 工作台禁止页面整体滚动
  useEffect(() => {
    const root = document.documentElement
    root.classList.add('no-page-scroll')
    return () => root.classList.remove('no-page-scroll')
  }, [])

  const allowedSet = new Set(allowedMenus ?? menuKeys)
  const visibleMenus = menuDefs.filter((item) => allowedSet.has(item.key))
  const outletContent = useOutlet({ refreshPermissions: loadPermissions, onUserUpdated })

  if (!menuKeys.includes(section)) {
    return <Navigate replace to="/workspace/overview" />
  }

  if (allowedMenus && visibleMenus.length === 0) {
    return (
      <div className="app-shell">
        <TopBar fullWidth onLogout={onLogout} user={user} />
        <main className="workspace-main">
          <p className="mt-8 text-sm text-foreground/50">{t('workspace.noPermission')}</p>
        </main>
      </div>
    )
  }

  if (allowedMenus && !allowedSet.has(section)) {
    return <Navigate replace to={`/workspace/${visibleMenus[0].key}`} />
  }

  const activeLabel = t(`workspace.menu.${section}`)

  return (
    <div className="app-shell relative">
      <TopBar fullWidth onLogout={onLogout} user={user} />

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
              {visibleMenus.map(({ key, icon: Icon }) => {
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

          <SectionFade sectionKey={section}>{outletContent}</SectionFade>
        </main>
      </div>

      {allowedMenus === null ? (
        <Loading label={t('table.loading')} overlay size="lg" />
      ) : null}
    </div>
  )
}
