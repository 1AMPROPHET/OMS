import { useCallback, useEffect, useState } from 'react'
import { Avatar, Chip } from '@heroui/react'
import { useTranslation } from 'react-i18next'
import IconCalendar from '~icons/solar/calendar-linear'
import { fetchUsers } from '../../api'
import DataTable from '../../components/DataTable/DataTable'

const statusColorMap = {
  Active: 'success',
  'On Leave': 'warning',
  Inactive: 'danger',
}

export default function AccountSection() {
  const { t } = useTranslation()
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [keyword, setKeyword] = useState('')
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
        sortBy: sortDescriptor.column,
        sortDirection: sortDescriptor.direction,
      })
      setData({ records: result?.records ?? [], total: result?.total ?? 0 })
    } catch {
      setData({ records: [], total: 0 })
    } finally {
      setLoading(false)
    }
  }, [keyword, page, pageSize, sortDescriptor])

  useEffect(() => {
    load()
  }, [load])

  const columns = [
    {
      id: 'id',
      header: t('account.id'),
      accessorKey: 'id',
      width: 80,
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
        <div className="flex items-center gap-3">
          <Avatar size="sm">
            <Avatar.Fallback>{item.username.slice(0, 2).toUpperCase()}</Avatar.Fallback>
          </Avatar>
          <div className="flex flex-col">
            <span className="text-sm font-medium">{item.username}</span>
            <span className="text-xs text-foreground/50">{item.role}</span>
          </div>
        </div>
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
    <div className="mt-8">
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
