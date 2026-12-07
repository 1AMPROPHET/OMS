import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertDialog,
  Button,
  Chip,
  FieldError,
  Input,
  Label,
  SearchField,
  Switch,
  TextField,
} from '@heroui/react'
import { useTranslation } from 'react-i18next'
import { useOutletContext } from 'react-router-dom'
import IconAdd from '~icons/solar/add-linear'
import IconDanger from '~icons/solar/danger-circle-linear'
import IconEdit from '~icons/solar/pen-2-linear'
import IconTrash from '~icons/solar/trash-bin-trash-linear'
import { createRole, deleteRole, fetchRoles, updateRoleMenus } from '../../api'
import Drawer from '../../components/Drawer/Drawer'
import Loading from '../../components/Loading/Loading'
import { MENU_KEYS } from '../../constants/menuPermissions'

const ROLE_ORDER = ['ADMIN', 'USER', 'GUEST']
const EMPTY_DRAFT = { name: '', description: '', menus: [] }

export default function RoleSection() {
  const { t } = useTranslation()
  const outlet = useOutletContext()
  const [roles, setRoles] = useState([])
  const [drafts, setDrafts] = useState({})
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(false)
  const [editingCode, setEditingCode] = useState(null)
  const [savingCode, setSavingCode] = useState('')
  const [savedCode, setSavedCode] = useState('')
  const [error, setError] = useState('')
  const [isCreating, setIsCreating] = useState(false)
  const [newRole, setNewRole] = useState(EMPTY_DRAFT)
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState('')
  const [nameError, setNameError] = useState('')
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await fetchRoles()
      const list = data ?? []
      setRoles(list)
      setDrafts(Object.fromEntries(list.map((role) => [role.code, role.menus ?? []])))
    } catch {
      setError(t('role.loadFailed'))
    } finally {
      setLoading(false)
    }
  }, [t])

  useEffect(() => {
    load()
  }, [load])

  const roleName = useCallback(
    (role) => (role.builtIn ? t(`role.names.${role.code}`) : role.name),
    [t],
  )

  const roleDescription = useCallback(
    (role) => (role.builtIn ? t(`role.descriptions.${role.code}`) : role.description),
    [t],
  )

  const orderedRoles = useMemo(() => {
    const builtIns = ROLE_ORDER.map((code) => roles.find((role) => role.code === code)).filter(
      Boolean,
    )
    const customs = roles.filter((role) => !ROLE_ORDER.includes(role.code))
    return [...builtIns, ...customs]
  }, [roles])

  const visibleRoles = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return orderedRoles
    return orderedRoles.filter((role) =>
      [roleName(role), roleDescription(role), role.code].some((value) =>
        String(value ?? '').toLowerCase().includes(query),
      ),
    )
  }, [orderedRoles, roleName, roleDescription, search])

  const openEditor = (code) => {
    setSavedCode('')
    setError('')
    setEditingCode(code)
  }

  const toggleMenu = (code, key) => {
    setSavedCode('')
    setDrafts((prev) => {
      const current = prev[code] ?? []
      const next = current.includes(key)
        ? current.filter((item) => item !== key)
        : [...current, key]
      return { ...prev, [code]: next }
    })
  }

  const save = async (code) => {
    setSavingCode(code)
    setError('')
    try {
      const menus = MENU_KEYS.filter((key) => (drafts[code] ?? []).includes(key))
      const result = await updateRoleMenus(code, menus)
      setDrafts((prev) => ({ ...prev, [code]: result?.menus ?? menus }))
      setSavedCode(code)
      await outlet?.refreshPermissions?.()
    } catch {
      setError(t('role.saveFailed'))
    } finally {
      setSavingCode('')
    }
  }

  const openCreate = () => {
    setCreateError('')
    setNameError('')
    setNewRole(EMPTY_DRAFT)
    setIsCreating(true)
  }

  const toggleNewMenu = (key) => {
    setNewRole((prev) => ({
      ...prev,
      menus: prev.menus.includes(key)
        ? prev.menus.filter((item) => item !== key)
        : [...prev.menus, key],
    }))
  }

  const create = async () => {
    const name = newRole.name.trim()
    if (!name) {
      setNameError(t('role.nameRequired'))
      return
    }
    setNameError('')
    setCreating(true)
    setCreateError('')
    try {
      const menus = MENU_KEYS.filter((key) => newRole.menus.includes(key))
      await createRole({ name, description: newRole.description.trim(), menus })
      setIsCreating(false)
      await load()
    } catch (requestError) {
      setCreateError(
        requestError?.status === 400 ? t('role.nameExists') : t('role.createFailed'),
      )
    } finally {
      setCreating(false)
    }
  }

  const editingMenus = editingCode ? drafts[editingCode] ?? [] : []

  const openDelete = (role) => {
    setDeleteError('')
    setDeleteTarget(role)
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    setDeleteError('')
    try {
      await deleteRole(deleteTarget.code)
      setDeleteTarget(null)
      await load()
    } catch (requestError) {
      setDeleteError(
        requestError?.status === 400 ? t('role.deleteInUse') : t('role.deleteFailed'),
      )
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="mt-8">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchField className="w-full sm:w-72" value={search} onChange={setSearch}>
          <SearchField.Group>
            <SearchField.SearchIcon />
            <SearchField.Input placeholder={t('role.searchPlaceholder')} />
            <SearchField.ClearButton />
          </SearchField.Group>
        </SearchField>
        <Button onPress={openCreate}>
          <IconAdd className="size-4" />
          {t('role.add')}
        </Button>
      </div>

      {error && !editingCode ? <p className="mb-4 text-sm text-danger">{error}</p> : null}
      <div className="relative min-h-[240px]">
        {loading ? <Loading label={t('table.loading')} overlay size="lg" /> : null}
        {!loading && visibleRoles.length === 0 ? (
          <p className="text-sm text-foreground/40">{t('role.emptySearch')}</p>
        ) : null}

      <div className="grid gap-6 xl:grid-cols-3">
        {visibleRoles.map((role) => {
          const locked = role.code === 'ADMIN'
          const menus = drafts[role.code] ?? []
          return (
            <section
              className="flex flex-col rounded-2xl border border-separator bg-[var(--sidebar-surface)] p-6 shadow-[var(--card-shadow)]"
              key={role.code}
            >
              <header className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <h2 className="text-lg font-bold tracking-tight">{roleName(role)}</h2>
                  <p className="mt-1 text-sm text-foreground/50">{roleDescription(role)}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    isDisabled={locked || loading}
                    size="sm"
                    variant="secondary"
                    onPress={() => openEditor(role.code)}
                  >
                    <IconEdit className="size-4" />
                    {t('role.edit')}
                  </Button>
                  {role.builtIn ? null : (
                    <Button
                      aria-label={t('role.delete')}
                      isDisabled={loading}
                      isIconOnly
                      size="sm"
                      variant="ghost"
                      onPress={() => openDelete(role)}
                    >
                      <IconTrash className="size-4" />
                    </Button>
                  )}
                </div>
              </header>

              <div className="mt-5 flex flex-1 flex-wrap content-start gap-2">
                {menus.length === 0 ? (
                  <span className="text-sm text-foreground/40">{t('role.noMenus')}</span>
                ) : (
                  menus.map((key) => (
                    <Chip key={key} size="sm" variant="soft">
                      <Chip.Label>{t(`workspace.menu.${key}`)}</Chip.Label>
                    </Chip>
                  ))
                )}
              </div>

              <footer className="mt-6 flex items-center justify-between gap-3 border-t border-separator pt-4">
                <span className="text-xs text-foreground/40">
                  {t('role.menuCount', { count: menus.length })}
                </span>
                <span className="text-xs text-foreground/40">
                  {locked ? t('role.adminLocked') : savedCode === role.code ? t('role.saved') : ''}
                </span>
              </footer>
            </section>
          )
        })}
      </div>
      </div>

      <Drawer
        bodyClassName="relative"
        description={editingCode ? roleDescription(roles.find((r) => r.code === editingCode) ?? {}) : ''}
        footer={
          <>
            <span className="me-auto text-xs text-foreground/40">
              {savedCode && savedCode === editingCode ? t('role.saved') : ''}
            </span>
            <Button
              isDisabled={!editingCode || savingCode === editingCode}
              size="sm"
              onPress={() => save(editingCode)}
            >
              {savingCode === editingCode ? t('role.saving') : t('role.save')}
            </Button>
          </>
        }
        isOpen={Boolean(editingCode)}
        title={editingCode ? roleName(roles.find((r) => r.code === editingCode) ?? {}) : ''}
        onOpenChange={(open) => {
          if (!open) setEditingCode(null)
        }}
      >
        {error ? <p className="mb-3 text-sm text-danger">{error}</p> : null}
        <div className="flex flex-col gap-2">
          {MENU_KEYS.map((key) => (
            <Switch
              className="w-full"
              isDisabled={savingCode === editingCode}
              isSelected={editingMenus.includes(key)}
              key={key}
              size="sm"
              onChange={() => toggleMenu(editingCode, key)}
            >
              <Switch.Content className="w-full justify-between">
                <span>{t(`workspace.menu.${key}`)}</span>
                <Switch.Control>
                  <Switch.Thumb />
                </Switch.Control>
              </Switch.Content>
            </Switch>
          ))}
        </div>
        {savingCode === editingCode ? (
          <Loading label={t('role.saving')} overlay />
        ) : null}
      </Drawer>

      <Drawer
        bodyClassName="relative"
        description={t('role.addHint')}
        footer={
          <Button isDisabled={creating} size="sm" onPress={create}>
            {creating ? t('role.saving') : t('role.create')}
          </Button>
        }
        isOpen={isCreating}
        title={t('role.add')}
        onOpenChange={(open) => {
          if (!open) {
            setIsCreating(false)
            setNameError('')
          }
        }}
      >
        {createError ? <p className="mb-3 text-sm text-danger">{createError}</p> : null}
        <div className="flex flex-col gap-4">
          <TextField
            className="flex flex-col gap-1.5"
            isInvalid={Boolean(nameError)}
            isRequired
          >
            <Label className="text-[0.65rem] uppercase tracking-[0.25em] text-foreground/50">
              {t('role.nameLabel')}
            </Label>
            <Input
              fullWidth
              placeholder={t('role.namePlaceholder')}
              value={newRole.name}
              onChange={(event) => {
                setNewRole((prev) => ({ ...prev, name: event.target.value }))
                if (nameError) setNameError('')
              }}
            />
            <FieldError className="text-xs text-danger">{nameError}</FieldError>
          </TextField>

          <TextField className="flex flex-col gap-1.5">
            <Label className="text-[0.65rem] uppercase tracking-[0.25em] text-foreground/50">
              {t('role.descriptionLabel')}
            </Label>
            <Input
              fullWidth
              placeholder={t('role.descriptionPlaceholder')}
              value={newRole.description}
              onChange={(event) =>
                setNewRole((prev) => ({ ...prev, description: event.target.value }))
              }
            />
          </TextField>

          <div className="flex flex-col gap-2">
            <span className="text-[0.65rem] uppercase tracking-[0.25em] text-foreground/50">
              {t('role.menuPermissions')}
            </span>
            {MENU_KEYS.map((key) => (
              <Switch
                className="w-full"
                isSelected={newRole.menus.includes(key)}
                key={key}
                size="sm"
                onChange={() => toggleNewMenu(key)}
              >
                <Switch.Content className="w-full justify-between">
                  <span>{t(`workspace.menu.${key}`)}</span>
                  <Switch.Control>
                    <Switch.Thumb />
                  </Switch.Control>
                </Switch.Content>
              </Switch>
            ))}
          </div>
        </div>
        {creating ? <Loading label={t('role.saving')} overlay /> : null}
      </Drawer>

      <AlertDialog
        isOpen={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteTarget(null)
            setDeleteError('')
          }
        }}
      >
        <AlertDialog.Backdrop>
          <AlertDialog.Container>
            <AlertDialog.Dialog>
              <AlertDialog.Header className="flex-row items-center gap-3">
                <IconDanger className="size-6 shrink-0 text-danger" />
                <AlertDialog.Heading>{t('role.deleteTitle')}</AlertDialog.Heading>
              </AlertDialog.Header>
              <AlertDialog.Body className="relative">
                <p>
                  {t('role.deleteConfirm', {
                    name: deleteTarget ? roleName(deleteTarget) : '',
                  })}
                </p>
                {deleteError ? <p className="mt-2 text-sm text-danger">{deleteError}</p> : null}
                {deleting ? <Loading label={t('role.deleting')} overlay /> : null}
              </AlertDialog.Body>
              <AlertDialog.Footer>
                <Button
                  isDisabled={deleting}
                  size="sm"
                  variant="ghost"
                  onPress={() => setDeleteTarget(null)}
                >
                  {t('role.cancel')}
                </Button>
                <Button
                  isDisabled={deleting}
                  size="sm"
                  variant="danger"
                  onPress={confirmDelete}
                >
                  {deleting ? t('role.deleting') : t('role.delete')}
                </Button>
              </AlertDialog.Footer>
            </AlertDialog.Dialog>
          </AlertDialog.Container>
        </AlertDialog.Backdrop>
      </AlertDialog>
    </div>
  )
}
