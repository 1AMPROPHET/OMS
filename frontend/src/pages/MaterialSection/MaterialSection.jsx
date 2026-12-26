import { useCallback, useEffect, useState } from 'react'
import { AlertDialog, Button, Input, Label, TextField } from '@heroui/react'
import { useTranslation } from 'react-i18next'
import IconAdd from '~icons/solar/add-linear'
import IconDanger from '~icons/solar/danger-circle-linear'
import {
  createMaterial,
  deleteMaterial,
  fetchMaterialColumnValues,
  fetchMaterials,
  updateMaterial,
} from '../../api'
import DataTable from '../../components/DataTable/DataTable'
import Drawer from '../../components/Drawer/Drawer'
import Loading from '../../components/Loading/Loading'

const NUMBER_PATTERN = /^\d+$/
const NUMBER_FIELDS = ['lt', 'inventory', 'po', 'pr']
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

const EMPTY_FORM = {
  desc: '',
  type: '',
  requiredDate: '',
  lt: '',
  unit: '',
  inventory: '',
  po: '',
  pr: '',
}

const toInputValue = (value) => (value === null || value === undefined ? '' : String(value))

const toNumber = (value) => {
  const trimmed = value.trim()
  return trimmed === '' ? 0 : Number(trimmed)
}

export default function MaterialSection() {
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
      const result = await fetchMaterials({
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
    (column) => fetchMaterialColumnValues(column, keyword),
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

  const openEdit = (material) => {
    setEditTarget(material)
    setForm({
      desc: material.desc ?? '',
      type: material.type ?? '',
      requiredDate: material.requiredDate ?? '',
      lt: toInputValue(material.lt),
      unit: material.unit ?? '',
      inventory: toInputValue(material.inventory),
      po: toInputValue(material.po),
      pr: toInputValue(material.pr),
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
    const labels = {
      lt: t('material.ltLabel'),
      inventory: t('material.inventoryLabel'),
      po: t('material.poLabel'),
      pr: t('material.prLabel'),
    }
    const requiredDate = form.requiredDate.trim()
    if (
      requiredDate !== '' &&
      (!DATE_PATTERN.test(requiredDate) || Number.isNaN(Date.parse(requiredDate)))
    ) {
      return t('material.errors.requiredDateInvalid')
    }
    for (const field of NUMBER_FIELDS) {
      const value = form[field].trim()
      if (value !== '' && !NUMBER_PATTERN.test(value)) {
        return t('material.errors.numberInvalid', { label: labels[field] })
      }
    }
    return ''
  }

  const saveMaterial = async () => {
    if (saving) return
    const validationError = validateForm()
    if (validationError) {
      setFormError(validationError)
      return
    }
    const payload = {
      desc: form.desc.trim(),
      type: form.type.trim(),
      requiredDate: form.requiredDate.trim(),
      lt: toNumber(form.lt),
      unit: form.unit.trim(),
      inventory: toNumber(form.inventory),
      po: toNumber(form.po),
      pr: toNumber(form.pr),
    }
    setSaving(true)
    setFormError('')
    try {
      if (editTarget) {
        await updateMaterial(editTarget.id, payload)
      } else {
        await createMaterial(payload)
      }
      closeForm()
      await load()
    } catch (error) {
      setFormError(
        error?.message && error.message !== 'REQUEST_FAILED'
          ? error.message
          : t('material.saveFailed'),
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
      await deleteMaterial(deleteTarget.id)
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
          : t('material.deleteFailed'),
      )
    } finally {
      setDeleting(false)
    }
  }

  const columns = [
    {
      id: 'id',
      header: t('material.id'),
      accessorKey: 'id',
      minWidth: 170,
      align: 'center',
      pinned: 'start',
      allowsSorting: true,
    },
    {
      id: 'code',
      header: t('material.code'),
      accessorKey: 'code',
      minWidth: 140,
      isRowHeader: true,
      pinned: 'start',
      allowsSorting: true,
      cell: (item) => <span className="font-mono text-sm">{item.code}</span>,
    },
    {
      id: 'desc',
      header: t('material.desc'),
      accessorKey: 'desc',
      minWidth: 240,
      allowsSorting: true,
    },
    {
      id: 'type',
      header: t('material.type'),
      accessorKey: 'type',
      minWidth: 160,
      allowsSorting: true,
    },
    {
      id: 'requiredDate',
      header: t('material.requiredDate'),
      accessorKey: 'requiredDate',
      minWidth: 150,
      allowsSorting: true,
    },
    {
      id: 'lt',
      header: t('material.lt'),
      accessorKey: 'lt',
      minWidth: 100,
      align: 'center',
      allowsSorting: true,
    },
    {
      id: 'unit',
      header: t('material.unit'),
      accessorKey: 'unit',
      minWidth: 100,
      align: 'center',
      allowsSorting: true,
    },
    {
      id: 'inventory',
      header: t('material.inventory'),
      accessorKey: 'inventory',
      minWidth: 110,
      align: 'center',
      allowsSorting: true,
    },
    {
      id: 'po',
      header: t('material.po'),
      accessorKey: 'po',
      minWidth: 110,
      align: 'center',
      allowsSorting: true,
    },
    {
      id: 'pr',
      header: t('material.pr'),
      accessorKey: 'pr',
      minWidth: 110,
      align: 'center',
      allowsSorting: true,
    },
    {
      id: 'createdAt',
      header: t('material.createdAt'),
      accessorKey: 'createdAt',
      minWidth: 180,
      pinned: 'end',
      allowsSorting: true,
    },
    {
      id: 'actions',
      header: t('material.actions'),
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
            {t('material.edit')}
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
            {t('material.delete')}
          </Button>
        </div>
      ),
    },
  ]

  return (
    <div className="mt-8 flex min-h-0 flex-1 flex-col">
      <DataTable
        ariaLabel={t('workspace.menu.material')}
        columns={columns}
        rows={data.records}
        rowKey={(row) => row.id}
        loading={loading}
        manual
        page={page}
        total={data.total}
        searchPlaceholder={t('material.searchPlaceholder')}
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
        contentClassName="min-w-[1750px]"
        pageSizeOptions={[10, 20, 50]}
        toolbarActions={
          <Button size="sm" onPress={openCreate}>
            <IconAdd className="size-4" />
            {t('material.add')}
          </Button>
        }
      />

      <Drawer
        bodyClassName="relative"
        description={editTarget ? t('material.editHint') : t('material.createHint')}
        footer={
          <>
            <Button
              className="button--text"
              isDisabled={saving}
              size="sm"
              variant="ghost"
              onPress={closeForm}
            >
              {t('material.cancel')}
            </Button>
            <Button isDisabled={saving} size="sm" onPress={saveMaterial}>
              {saving
                ? t('material.saving')
                : editTarget
                  ? t('material.save')
                  : t('material.create')}
            </Button>
          </>
        }
        isOpen={formOpen}
        title={editTarget ? t('material.editTitle') : t('material.createTitle')}
        onOpenChange={(open) => {
          if (!open) closeForm()
        }}
      >
        <div className="flex flex-col gap-4">
          {formError ? <p className="text-sm text-danger">{formError}</p> : null}

          {editTarget ? (
            <div className="flex items-center gap-2 text-xs text-foreground/50">
              <span>{t('material.codeLabel')}</span>
              <span className="font-mono text-foreground/70">{editTarget.code}</span>
              <span className="text-foreground/35">· {t('material.codeHint')}</span>
            </div>
          ) : null}

          <TextField className="flex flex-col gap-1.5">
            <Label className="text-xs text-foreground/60">{t('material.descLabel')}</Label>
            <Input
              fullWidth
              placeholder={t('material.descPlaceholder')}
              value={form.desc}
              onChange={(event) => updateField('desc', event.target.value)}
            />
          </TextField>

          <TextField className="flex flex-col gap-1.5">
            <Label className="text-xs text-foreground/60">{t('material.typeLabel')}</Label>
            <Input
              fullWidth
              placeholder={t('material.typePlaceholder')}
              value={form.type}
              onChange={(event) => updateField('type', event.target.value)}
            />
          </TextField>

          <TextField className="flex flex-col gap-1.5">
            <Label className="text-xs text-foreground/60">{t('material.requiredDateLabel')}</Label>
            <Input
              fullWidth
              placeholder={t('material.requiredDatePlaceholder')}
              value={form.requiredDate}
              onChange={(event) => updateField('requiredDate', event.target.value)}
            />
          </TextField>

          <TextField className="flex flex-col gap-1.5">
            <Label className="text-xs text-foreground/60">{t('material.ltLabel')}</Label>
            <Input
              fullWidth
              min={0}
              placeholder={t('material.ltPlaceholder')}
              step={1}
              type="number"
              value={form.lt}
              onChange={(event) => updateField('lt', event.target.value)}
            />
          </TextField>

          <TextField className="flex flex-col gap-1.5">
            <Label className="text-xs text-foreground/60">{t('material.unitLabel')}</Label>
            <Input
              fullWidth
              placeholder={t('material.unitPlaceholder')}
              value={form.unit}
              onChange={(event) => updateField('unit', event.target.value)}
            />
          </TextField>

          <TextField className="flex flex-col gap-1.5">
            <Label className="text-xs text-foreground/60">{t('material.inventoryLabel')}</Label>
            <Input
              fullWidth
              min={0}
              placeholder={t('material.inventoryPlaceholder')}
              step={1}
              type="number"
              value={form.inventory}
              onChange={(event) => updateField('inventory', event.target.value)}
            />
          </TextField>

          <TextField className="flex flex-col gap-1.5">
            <Label className="text-xs text-foreground/60">{t('material.poLabel')}</Label>
            <Input
              fullWidth
              min={0}
              placeholder={t('material.poPlaceholder')}
              step={1}
              type="number"
              value={form.po}
              onChange={(event) => updateField('po', event.target.value)}
            />
          </TextField>

          <TextField className="flex flex-col gap-1.5">
            <Label className="text-xs text-foreground/60">{t('material.prLabel')}</Label>
            <Input
              fullWidth
              min={0}
              placeholder={t('material.prPlaceholder')}
              step={1}
              type="number"
              value={form.pr}
              onChange={(event) => updateField('pr', event.target.value)}
            />
          </TextField>
        </div>
        {saving ? <Loading label={t('material.saving')} overlay /> : null}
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
                <AlertDialog.Heading>{t('material.deleteTitle')}</AlertDialog.Heading>
              </AlertDialog.Header>
              <AlertDialog.Body className="relative">
                <p>{t('material.deleteConfirm', { code: deleteTarget?.code ?? '' })}</p>
                {deleteError ? <p className="mt-2 text-sm text-danger">{deleteError}</p> : null}
                {deleting ? <Loading label={t('material.deleting')} overlay /> : null}
              </AlertDialog.Body>
              <AlertDialog.Footer>
                <Button
                  isDisabled={deleting}
                  size="sm"
                  variant="ghost"
                  onPress={() => setDeleteTarget(null)}
                >
                  {t('material.cancel')}
                </Button>
                <Button
                  isDisabled={deleting}
                  size="sm"
                  variant="danger"
                  onPress={confirmDelete}
                >
                  {deleting ? t('material.deleting') : t('material.delete')}
                </Button>
              </AlertDialog.Footer>
            </AlertDialog.Dialog>
          </AlertDialog.Container>
        </AlertDialog.Backdrop>
      </AlertDialog>
    </div>
  )
}
