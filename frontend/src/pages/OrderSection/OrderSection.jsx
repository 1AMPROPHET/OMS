import { useCallback, useEffect, useState } from 'react'
import { AlertDialog, Button, Input, Label, ListBox, Select, TextField } from '@heroui/react'
import { useTranslation } from 'react-i18next'
import IconAdd from '~icons/solar/add-linear'
import IconCalendar from '~icons/solar/calendar-linear'
import IconDanger from '~icons/solar/danger-circle-linear'
import {
  createOrder,
  deleteOrder,
  fetchOrderColumnValues,
  fetchOrders,
  updateOrder,
} from '../../api'
import DataTable from '../../components/DataTable/DataTable'
import Drawer from '../../components/Drawer/Drawer'
import Loading from '../../components/Loading/Loading'

const ORDER_CODE_PATTERN = /^[A-Za-z0-9]{8}$/
const LINE_NO_PATTERN = /^\d+(\.\d+)+$/
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const ORDER_TYPES = ['LY', 'GS', 'KS', 'LS']

const EMPTY_FORM = {
  orderCode: '',
  lineNo: '',
  type: 'LY',
  workCode: '',
  promisedDate: '',
  customer: '',
}

export default function OrderSection() {
  const { t } = useTranslation()
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [paginationEnabled, setPaginationEnabled] = useState(true)
  const [keyword, setKeyword] = useState('')
  const [columnFilters, setColumnFilters] = useState({})
  const [data, setData] = useState({ records: [], total: 0 })
  const [loading, setLoading] = useState(false)
  const [sortDescriptor, setSortDescriptor] = useState({ column: 'id', direction: 'descending' })

  const [formOpen, setFormOpen] = useState(false)
  const [editTarget, setEditTarget] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleteError, setDeleteError] = useState('')
  const [deleting, setDeleting] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const result = await fetchOrders({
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

  const loadColumnValues = useCallback(
    (column) => fetchOrderColumnValues(column, keyword),
    [keyword],
  )

  useEffect(() => {
    load()
  }, [load])

  const updateField = (field, value) => {
    setForm((previous) => ({ ...previous, [field]: value }))
    if (formError) setFormError('')
  }

  const openCreate = () => {
    setEditTarget(null)
    setForm(EMPTY_FORM)
    setFormError('')
    setFormOpen(true)
  }

  const openEdit = (order) => {
    setEditTarget(order)
    setForm({
      orderCode: order.orderCode ?? '',
      lineNo: order.lineNo ?? '',
      type: order.type ?? 'LY',
      workCode: order.workCode ?? '',
      promisedDate: order.promisedDate ?? '',
      customer: order.customer ?? '',
    })
    setFormError('')
    setFormOpen(true)
  }

  const closeForm = () => {
    setFormOpen(false)
    setEditTarget(null)
    setForm(EMPTY_FORM)
    setFormError('')
  }

  const validateForm = () => {
    const orderCode = form.orderCode.trim()
    if (!orderCode) return t('order.errors.orderCodeRequired')
    if (!ORDER_CODE_PATTERN.test(orderCode)) return t('order.errors.orderCodeInvalid')
    const lineNo = form.lineNo.trim()
    if (!lineNo) return t('order.errors.lineNoRequired')
    if (!LINE_NO_PATTERN.test(lineNo)) return t('order.errors.lineNoInvalid')
    const promisedDate = form.promisedDate.trim()
    if (!promisedDate) return t('order.errors.promisedDateRequired')
    if (!DATE_PATTERN.test(promisedDate) || Number.isNaN(Date.parse(promisedDate))) {
      return t('order.errors.promisedDateInvalid')
    }
    return ''
  }

  const saveOrder = async () => {
    if (saving) return
    const validationError = validateForm()
    if (validationError) {
      setFormError(validationError)
      return
    }
    const payload = {
      orderCode: form.orderCode.trim(),
      lineNo: form.lineNo.trim(),
      type: form.type,
      workCode: form.workCode.trim(),
      promisedDate: form.promisedDate.trim(),
      customer: form.customer.trim(),
    }
    setSaving(true)
    setFormError('')
    try {
      if (editTarget) {
        await updateOrder(editTarget.id, payload)
      } else {
        await createOrder(payload)
      }
      closeForm()
      await load()
    } catch (error) {
      setFormError(
        error?.message && error.message !== 'REQUEST_FAILED'
          ? error.message
          : t('order.saveFailed'),
      )
    } finally {
      setSaving(false)
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget || deleting) return
    setDeleting(true)
    setDeleteError('')
    try {
      await deleteOrder(deleteTarget.id)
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
          : t('order.deleteFailed'),
      )
    } finally {
      setDeleting(false)
    }
  }

  const columns = [
    {
      id: 'id',
      header: t('order.id'),
      accessorKey: 'id',
      minWidth: 170,
      align: 'center',
      pinned: 'start',
      allowsSorting: true,
    },
    {
      id: 'orderCode',
      header: t('order.orderCode'),
      accessorKey: 'orderCode',
      minWidth: 160,
      isRowHeader: true,
      pinned: 'start',
      allowsSorting: true,
    },
    {
      id: 'lineNo',
      header: t('order.lineNo'),
      accessorKey: 'lineNo',
      minWidth: 110,
      allowsSorting: true,
    },
    {
      id: 'type',
      header: t('order.type'),
      accessorKey: 'type',
      minWidth: 100,
      allowsSorting: true,
    },
    {
      id: 'workCode',
      header: t('order.workCode'),
      accessorKey: 'workCode',
      minWidth: 160,
      allowsSorting: true,
    },
    {
      id: 'promisedDate',
      header: t('order.promisedDate'),
      accessorKey: 'promisedDate',
      minWidth: 150,
      allowsSorting: true,
      cell: (item) => (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm">
          <IconCalendar className="size-3.5 text-foreground/50" />
          {item.promisedDate}
        </span>
      ),
    },
    {
      id: 'customer',
      header: t('order.customer'),
      accessorKey: 'customer',
      minWidth: 200,
      allowsSorting: true,
    },
    {
      id: 'createdAt',
      header: t('order.createdAt'),
      accessorKey: 'createdAt',
      minWidth: 180,
      pinned: 'end',
      allowsSorting: true,
    },
    {
      id: 'actions',
      header: t('order.actions'),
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
            {t('order.edit')}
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
            {t('order.delete')}
          </Button>
        </div>
      ),
    },
  ]

  return (
    <div className="mt-8 flex min-h-0 flex-1 flex-col">
      <DataTable
        ariaLabel={t('workspace.menu.order')}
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
        contentClassName="min-w-[1400px]"
        pageSizeOptions={[10, 20, 50]}
        toolbarActions={
          <Button size="sm" onPress={openCreate}>
            <IconAdd className="size-4" />
            {t('order.add')}
          </Button>
        }
      />

      <Drawer
        bodyClassName="relative"
        description={editTarget ? t('order.editHint') : t('order.createHint')}
        footer={
          <>
            <Button
              className="button--text"
              isDisabled={saving}
              size="sm"
              variant="ghost"
              onPress={closeForm}
            >
              {t('order.cancel')}
            </Button>
            <Button isDisabled={saving} size="sm" onPress={saveOrder}>
              {saving
                ? t('order.saving')
                : editTarget
                  ? t('order.save')
                  : t('order.create')}
            </Button>
          </>
        }
        isOpen={formOpen}
        title={editTarget ? t('order.editTitle') : t('order.createTitle')}
        onOpenChange={(open) => {
          if (!open) closeForm()
        }}
      >
        <div className="flex flex-col gap-4">
          {formError ? <p className="text-sm text-danger">{formError}</p> : null}

          <TextField className="flex flex-col gap-1.5" isRequired>
            <Label className="text-xs text-foreground/60">{t('order.orderCodeLabel')}</Label>
            <Input
              fullWidth
              maxLength={8}
              placeholder={t('order.orderCodePlaceholder')}
              value={form.orderCode}
              onChange={(event) => updateField('orderCode', event.target.value)}
            />
          </TextField>

          <TextField className="flex flex-col gap-1.5" isRequired>
            <Label className="text-xs text-foreground/60">{t('order.lineNoLabel')}</Label>
            <Input
              fullWidth
              placeholder={t('order.lineNoPlaceholder')}
              value={form.lineNo}
              onChange={(event) => updateField('lineNo', event.target.value)}
            />
          </TextField>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs text-foreground/60">{t('order.typeLabel')}</span>
            <Select
              aria-label={t('order.typeLabel')}
              className="w-full"
              selectedKey={form.type}
              onSelectionChange={(key) => updateField('type', String(key))}
            >
              <Select.Trigger className="h-9 text-sm">
                <Select.Value />
                <Select.Indicator />
              </Select.Trigger>
              <Select.Popover>
                <ListBox className="text-sm">
                  {ORDER_TYPES.map((type) => (
                    <ListBox.Item id={type} key={type} textValue={type}>
                      {type}
                    </ListBox.Item>
                  ))}
                </ListBox>
              </Select.Popover>
            </Select>
          </div>

          <TextField className="flex flex-col gap-1.5">
            <Label className="text-xs text-foreground/60">{t('order.workCodeLabel')}</Label>
            <Input
              fullWidth
              placeholder={t('order.workCodePlaceholder')}
              value={form.workCode}
              onChange={(event) => updateField('workCode', event.target.value)}
            />
          </TextField>

          <TextField className="flex flex-col gap-1.5" isRequired>
            <Label className="text-xs text-foreground/60">{t('order.promisedDateLabel')}</Label>
            <Input
              fullWidth
              placeholder={t('order.promisedDatePlaceholder')}
              value={form.promisedDate}
              onChange={(event) => updateField('promisedDate', event.target.value)}
            />
          </TextField>

          <TextField className="flex flex-col gap-1.5">
            <Label className="text-xs text-foreground/60">{t('order.customerLabel')}</Label>
            <Input
              fullWidth
              placeholder={t('order.customerPlaceholder')}
              value={form.customer}
              onChange={(event) => updateField('customer', event.target.value)}
            />
          </TextField>
        </div>
        {saving ? <Loading label={t('order.saving')} overlay /> : null}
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
                <AlertDialog.Heading>{t('order.deleteTitle')}</AlertDialog.Heading>
              </AlertDialog.Header>
              <AlertDialog.Body className="relative">
                <p>
                  {t('order.deleteConfirm', {
                    code: deleteTarget?.orderCode ?? '',
                    line: deleteTarget?.lineNo ?? '',
                  })}
                </p>
                {deleteError ? <p className="mt-2 text-sm text-danger">{deleteError}</p> : null}
                {deleting ? <Loading label={t('order.deleting')} overlay /> : null}
              </AlertDialog.Body>
              <AlertDialog.Footer>
                <Button
                  isDisabled={deleting}
                  size="sm"
                  variant="ghost"
                  onPress={() => setDeleteTarget(null)}
                >
                  {t('order.cancel')}
                </Button>
                <Button
                  isDisabled={deleting}
                  size="sm"
                  variant="danger"
                  onPress={confirmDelete}
                >
                  {deleting ? t('order.deleting') : t('order.delete')}
                </Button>
              </AlertDialog.Footer>
            </AlertDialog.Dialog>
          </AlertDialog.Container>
        </AlertDialog.Backdrop>
      </AlertDialog>
    </div>
  )
}
