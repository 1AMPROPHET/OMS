import { useCallback, useEffect, useState } from 'react'
import {
  AlertDialog,
  Avatar,
  Button,
  Chip,
  Input,
  Label,
  ListBox,
  Select,
  TextField,
} from '@heroui/react'
import { useTranslation } from 'react-i18next'
import { useOutletContext } from 'react-router-dom'
import IconCalendar from '~icons/solar/calendar-linear'
import IconDanger from '~icons/solar/danger-circle-linear'
import {
  deleteUser,
  fetchRoles,
  fetchUserColumnValues,
  fetchUsers,
  updateUser,
  updateUserRole,
} from '../../api'
import DataTable from '../../components/DataTable/DataTable'
import Drawer from '../../components/Drawer/Drawer'
import Loading from '../../components/Loading/Loading'
import Upload from '../../components/Upload/Upload'

const statusColorMap = {
  Active: 'success',
  'On Leave': 'warning',
  Inactive: 'danger',
}

const BUILT_IN_ROLES = ['ADMIN', 'USER', 'GUEST']

export default function AccountSection() {
  const { t } = useTranslation()
  const { onUserUpdated } = useOutletContext() ?? {}
  const [roles, setRoles] = useState([])
  const [updatingId, setUpdatingId] = useState(null)
  const [roleError, setRoleError] = useState('')
  const [editTarget, setEditTarget] = useState(null)
  const [editUsername, setEditUsername] = useState('')
  const [editRole, setEditRole] = useState('')
  const [editAvatarFiles, setEditAvatarFiles] = useState([])
  const [editError, setEditError] = useState('')
  const [savingEdit, setSavingEdit] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleteError, setDeleteError] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [paginationEnabled, setPaginationEnabled] = useState(true)
  const [keyword, setKeyword] = useState('')
  const [columnFilters, setColumnFilters] = useState({})
  const [data, setData] = useState({ records: [], total: 0 })
  const [loading, setLoading] = useState(false)
  const [sortDescriptor, setSortDescriptor] = useState({ column: 'id', direction: 'descending' })

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const result = await fetchUsers({
        current: paginationEnabled ? page : 1,
        size: pageSize,
        keyword,
        filters: columnFilters,
        sortBy: sortDescriptor.column,
        sortDirection: sortDescriptor.direction,
        pagination: paginationEnabled,
      })
      setData({ records: result?.records ?? [], total: result?.total ?? 0 })
    } catch {
      setData({ records: [], total: 0 })
    } finally {
      setLoading(false)
    }
  }, [columnFilters, keyword, page, pageSize, paginationEnabled, sortDescriptor])

  // 按值筛选：拉取该列去重后的候选值与出现次数
  const loadColumnValues = useCallback(
    (column) => fetchUserColumnValues(column, keyword),
    [keyword],
  )

  useEffect(() => {
    load()
  }, [load])

  // 角色选项来自角色配置表，用于账号角色分配
  useEffect(() => {
    fetchRoles()
      .then((list) => setRoles(list ?? []))
      .catch(() => setRoles([]))
  }, [])

  const roleName = (code) => {
    if (!code) return ''
    const matched = roles.find((role) => role.code === code)
    if (matched?.name) return matched.name
    return BUILT_IN_ROLES.includes(code) ? t(`role.names.${code}`) : code
  }

  const roleOptions = (current) => {
    const options = roles.map((role) => ({
      code: role.code,
      label: roleName(role.code),
    }))
    // 兼容历史角色值（如 OPERATOR），保证当前值可正常展示与切换
    if (current && !options.some((option) => option.code === current)) {
      options.push({ code: current, label: current })
    }
    return options
  }

  const changeRole = async (user, role) => {
    if (!role || role === user.role) return
    setUpdatingId(user.id)
    setRoleError('')
    try {
      const updated = await updateUserRole(user.id, role)
      onUserUpdated?.({ id: user.id, role: updated?.role ?? role })
      setData((previous) => ({
        ...previous,
        records: previous.records.map((row) =>
          row.id === user.id ? { ...row, role: updated?.role ?? role } : row,
        ),
      }))
    } catch {
      setRoleError(t('role.saveFailed'))
    } finally {
      setUpdatingId(null)
    }
  }

  const openEdit = (user) => {
    setEditTarget(user)
    setEditUsername(user.username ?? '')
    setEditRole(user.role ?? '')
    setEditAvatarFiles(
      user.avatar
        ? [
            {
              id: `existing-${user.id}`,
              name: t('upload.currentAvatar'),
              url: user.avatar,
              status: 'done',
              progress: 100,
            },
          ]
        : [],
    )
    setEditError('')
  }

  const closeEdit = () => {
    setEditTarget(null)
    setEditAvatarFiles([])
    setEditError('')
  }

  const saveEdit = async () => {
    if (!editTarget || savingEdit) return
    const username = editUsername.trim()
    if (!username) {
      setEditError(t('account.usernameRequired'))
      return
    }
    if (editAvatarFiles.some((item) => item.status === 'uploading')) return
    const avatarFile = editAvatarFiles.find((item) => item.status === 'done' && item.url)
    setSavingEdit(true)
    setEditError('')
    try {
      const updated = await updateUser(editTarget.id, {
        username,
        role: editRole,
        avatar: avatarFile?.url ?? '',
      })
      onUserUpdated?.({
        id: editTarget.id,
        username,
        role: editRole,
        avatar: avatarFile?.url ?? '',
        ...(updated ?? {}),
      })
      setData((previous) => ({
        ...previous,
        records: previous.records.map((row) =>
          row.id === editTarget.id ? { ...row, ...(updated ?? { username, role: editRole }) } : row,
        ),
      }))
      closeEdit()
    } catch (error) {
      setEditError(
        error?.message && error.message !== 'REQUEST_FAILED'
          ? error.message
          : t('account.saveFailed'),
      )
    } finally {
      setSavingEdit(false)
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget || deleting) return
    setDeleting(true)
    setDeleteError('')
    try {
      await deleteUser(deleteTarget.id)
      const targetId = deleteTarget.id
      setData((previous) => ({
        ...previous,
        records: previous.records.filter((row) => row.id !== targetId),
        total: Math.max(0, previous.total - 1),
      }))
      setDeleteTarget(null)
    } catch (error) {
      setDeleteError(
        error?.message && error.message !== 'REQUEST_FAILED'
          ? error.message
          : t('account.deleteFailed'),
      )
    } finally {
      setDeleting(false)
    }
  }

  const columns = [
    {
      id: 'id',
      header: t('account.id'),
      accessorKey: 'id',
      minWidth: 170,
      align: 'center',
      pinned: 'start',
      allowsSorting: true,
    },
    {
      id: 'username',
      header: t('account.username'),
      accessorKey: 'username',
      minWidth: 240,
      isRowHeader: true,
      pinned: 'start',
      allowsSorting: true,
      cell: (item) => (
        <div className="flex min-w-0 items-center gap-3">
          <Avatar className="shrink-0" size="sm">
            {item.avatar ? <Avatar.Image alt={item.username} src={item.avatar} /> : null}
            <Avatar.Fallback>{item.username.slice(0, 2).toUpperCase()}</Avatar.Fallback>
          </Avatar>
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-sm font-medium" data-tooltip-text={item.username}>
              {item.username}
            </span>
            <span className="truncate text-xs text-foreground/50">{roleName(item.role)}</span>
          </div>
        </div>
      ),
    },
    {
      id: 'role',
      header: t('account.role'),
      accessorKey: 'role',
      minWidth: 170,
      allowsSorting: true,
      // 按值筛选列表用角色名称展示，避免出现 ADMIN/USER 这类编码
      filterValueLabel: (value) => roleName(value),
      cell: (item) => (
        <Select
          aria-label={t('account.role')}
          className="w-40"
          isDisabled={updatingId === item.id}
          selectedKey={item.role}
          onSelectionChange={(key) => changeRole(item, String(key))}
        >
          <Select.Trigger className="h-8 text-sm">
            <Select.Value />
            <Select.Indicator />
          </Select.Trigger>
          <Select.Popover>
            <ListBox className="text-sm">
              {roleOptions(item.role).map((option) => (
                <ListBox.Item id={option.code} key={option.code} textValue={option.label}>
                  {option.label}
                </ListBox.Item>
              ))}
            </ListBox>
          </Select.Popover>
        </Select>
      ),
    },
    { id: 'email', header: t('account.email'), accessorKey: 'email', minWidth: 240, allowsSorting: true },
    {
      id: 'department',
      header: t('account.department'),
      accessorKey: 'department',
      minWidth: 140,
      allowsSorting: true,
    },
    {
      id: 'jobTitle',
      header: t('account.jobTitle'),
      accessorKey: 'jobTitle',
      minWidth: 160,
      allowsSorting: true,
    },
    {
      id: 'status',
      header: t('account.status'),
      accessorKey: 'status',
      minWidth: 120,
      align: 'center',
      allowsSorting: true,
      cell: (item) => (
        <Chip
          color={statusColorMap[item.status] ?? 'default'}
          size="sm"
          variant="soft"
        >
          <Chip.Label>{item.status}</Chip.Label>
        </Chip>
      ),
    },
    {
      id: 'location',
      header: t('account.location'),
      accessorKey: 'location',
      minWidth: 120,
      allowsSorting: true,
    },
    {
      id: 'joinedAt',
      header: t('account.joinedAt'),
      accessorKey: 'joinedAt',
      minWidth: 150,
      allowsSorting: true,
      cell: (item) => (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm">
          <IconCalendar className="size-3.5 text-foreground/50" />
          {item.joinedAt}
        </span>
      ),
    },
    {
      id: 'lastLoginAt',
      header: t('account.lastLoginAt'),
      accessorKey: 'lastLoginAt',
      minWidth: 180,
      allowsSorting: true,
    },
    {
      id: 'createdAt',
      header: t('account.createdAt'),
      accessorKey: 'createdAt',
      minWidth: 180,
      pinned: 'end',
      allowsSorting: true,
    },
    {
      id: 'actions',
      header: t('account.actions'),
      minWidth: 130,
      align: 'center',
      pinned: 'end',
      cell: (item) => (
        <div className="flex items-center justify-center gap-1">
          <Button
            className="button--text button--text-accent"
            size="sm"
            variant="ghost"
            onPress={() => openEdit(item)}
          >
            {t('account.edit')}
          </Button>
          <Button
            className="button--text button--text-danger"
            size="sm"
            variant="ghost"
            onPress={() => {
              setDeleteError('')
              setDeleteTarget(item)
            }}
          >
            {t('account.delete')}
          </Button>
        </div>
      ),
    },
  ]

  return (
    <div className="mt-8 flex min-h-0 flex-1 flex-col">
      {roleError ? <p className="mb-3 text-sm text-danger">{roleError}</p> : null}
      <DataTable
        ariaLabel={t('workspace.menu.account')}
        columns={columns}
        rows={data.records}
        rowKey={(row) => row.id}
        loading={loading}
        manual
        page={page}
        total={data.total}
        onPageChange={setPage}
        onPageSizeChange={(size) => {
          setPageSize(size)
          setPage(1)
        }}
        onSearchChange={(value) => {
          setKeyword(value)
          setPage(1)
        }}
        onColumnFiltersChange={(next) => {
          setColumnFilters(next)
          setPage(1)
        }}
        onLoadColumnValues={loadColumnValues}
        onPaginationChange={(enabled) => {
          setPaginationEnabled(enabled)
          setPage(1)
        }}
        onRefresh={load}
        refreshing={loading}
        selectable
        sortDescriptor={sortDescriptor}
        defaultSortDescriptor={{ column: 'id', direction: 'descending' }}
        onSortChange={(descriptor) => {
          setSortDescriptor(descriptor)
          setPage(1)
        }}
        contentClassName="min-w-[1600px]"
        pageSizeOptions={[10, 20, 50]}
      />

      <Drawer
        bodyClassName="relative"
        description={t('account.editHint')}
        footer={
          <>
            <Button
              className="button--text"
              isDisabled={savingEdit}
              size="sm"
              variant="ghost"
              onPress={closeEdit}
            >
              {t('account.cancel')}
            </Button>
            <Button
              isDisabled={
                savingEdit || editAvatarFiles.some((item) => item.status === 'uploading')
              }
              size="sm"
              onPress={saveEdit}
            >
              {savingEdit ? t('account.saving') : t('account.save')}
            </Button>
          </>
        }
        isOpen={Boolean(editTarget)}
        title={t('account.editTitle')}
        onOpenChange={(open) => {
          if (!open) closeEdit()
        }}
      >
        <div className="flex flex-col gap-4">
          {editError ? <p className="text-sm text-danger">{editError}</p> : null}

          <TextField className="flex flex-col gap-1.5" isRequired>
            <Label className="text-xs text-foreground/60">{t('account.usernameLabel')}</Label>
            <Input
              fullWidth
              placeholder={t('account.usernamePlaceholder')}
              value={editUsername}
              onChange={(event) => {
                setEditUsername(event.target.value)
                if (editError) setEditError('')
              }}
            />
          </TextField>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs text-foreground/60">{t('account.role')}</span>
            <Select
              aria-label={t('account.role')}
              className="w-full"
              selectedKey={editRole}
              onSelectionChange={(key) => setEditRole(String(key))}
            >
              <Select.Trigger className="h-9 text-sm">
                <Select.Value />
                <Select.Indicator />
              </Select.Trigger>
              <Select.Popover>
                <ListBox className="text-sm">
                  {roleOptions(editRole).map((option) => (
                    <ListBox.Item id={option.code} key={option.code} textValue={option.label}>
                      {option.label}
                    </ListBox.Item>
                  ))}
                </ListBox>
              </Select.Popover>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs text-foreground/60">{t('account.avatar')}</span>
            <Upload
              key={editTarget?.id ?? 'none'}
              accept="image/*"
              maxFiles={1}
              maxSize={5 * 1024 * 1024}
              value={editAvatarFiles}
              onChange={setEditAvatarFiles}
            />
          </div>
        </div>
        {savingEdit ? <Loading label={t('account.saving')} overlay /> : null}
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
                <AlertDialog.Heading>{t('account.deleteTitle')}</AlertDialog.Heading>
              </AlertDialog.Header>
              <AlertDialog.Body className="relative">
                <p>
                  {t('account.deleteConfirm', {
                    name: deleteTarget?.username ?? '',
                  })}
                </p>
                {deleteError ? <p className="mt-2 text-sm text-danger">{deleteError}</p> : null}
                {deleting ? <Loading label={t('account.deleting')} overlay /> : null}
              </AlertDialog.Body>
              <AlertDialog.Footer>
                <Button
                  isDisabled={deleting}
                  size="sm"
                  variant="ghost"
                  onPress={() => setDeleteTarget(null)}
                >
                  {t('account.cancel')}
                </Button>
                <Button
                  isDisabled={deleting}
                  size="sm"
                  variant="danger"
                  onPress={confirmDelete}
                >
                  {deleting ? t('account.deleting') : t('account.delete')}
                </Button>
              </AlertDialog.Footer>
            </AlertDialog.Dialog>
          </AlertDialog.Container>
        </AlertDialog.Backdrop>
      </AlertDialog>
    </div>
  )
}
