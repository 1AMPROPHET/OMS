import { useCallback, useEffect, useState } from 'react'
import { Avatar, Chip, ListBox, Select } from '@heroui/react'
import { useTranslation } from 'react-i18next'
import IconCalendar from '~icons/solar/calendar-linear'
import { fetchRoles, fetchUsers, updateUserRole } from '../../api'
import DataTable from '../../components/DataTable/DataTable'

const statusColorMap = {
  Active: 'success',
  'On Leave': 'warning',
  Inactive: 'danger',
}

const BUILT_IN_ROLES = ['ADMIN', 'USER', 'GUEST']

export default function AccountSection() {
  const { t } = useTranslation()
  const [roles, setRoles] = useState([])
  const [updatingId, setUpdatingId] = useState(null)
  const [roleError, setRoleError] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [keyword, setKeyword] = useState('')
  const [columnFilters, setColumnFilters] = useState({})
  const [data, setData] = useState({ records: [], total: 0 })
  const [loading, setLoading] = useState(false)
  const [sortDescriptor, setSortDescriptor] = useState({ column: 'id', direction: 'descending' })

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const result = await fetchUsers({
        current: page,
        size: pageSize,
        keyword,
        filters: columnFilters,
        sortBy: sortDescriptor.column,
        sortDirection: sortDescriptor.direction,
      })
      setData({ records: result?.records ?? [], total: result?.total ?? 0 })
    } catch {
      setData({ records: [], total: 0 })
    } finally {
      setLoading(false)
    }
  }, [columnFilters, keyword, page, pageSize, sortDescriptor])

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

  const columns = [
    {
      id: 'id',
      header: t('account.id'),
      accessorKey: 'id',
      width: 80,
      align: 'center',
      pinned: 'start',
      allowsSorting: true,
      filterable: false,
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
        <div className="flex items-center gap-3">
          <Avatar size="sm">
            <Avatar.Fallback>{item.username.slice(0, 2).toUpperCase()}</Avatar.Fallback>
          </Avatar>
          <div className="flex flex-col">
            <span className="text-sm font-medium">{item.username}</span>
            <span className="text-xs text-foreground/50">{roleName(item.role)}</span>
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
      filterable: false,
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
        onRefresh={load}
        refreshing={loading}
        selectable
        sortDescriptor={sortDescriptor}
        onSortChange={(descriptor) => {
          setSortDescriptor(descriptor)
          setPage(1)
        }}
        contentClassName="min-w-[1600px]"
        pageSizeOptions={[10, 20, 50]}
      />
    </div>
  )
}
