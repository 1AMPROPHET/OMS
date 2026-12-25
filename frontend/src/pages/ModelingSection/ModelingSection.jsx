import { useCallback, useEffect, useState } from 'react'
import {
  Button,
  Chip,
  Input,
  Label,
  ListBox,
  Select,
  Switch,
  TextField,
} from '@heroui/react'
import { useTranslation } from 'react-i18next'
import IconAdd from '~icons/solar/add-linear'
import IconEdit from '~icons/solar/pen-2-linear'
import IconTrash from '~icons/solar/trash-bin-trash-linear'
import { createModel, fetchModels, updateModel } from '../../api'
import DataTable from '../../components/DataTable/DataTable'
import Drawer from '../../components/Drawer/Drawer'
import Loading from '../../components/Loading/Loading'

const DATA_TYPES = ['text', 'number', 'boolean', 'date', 'datetime']
const FIELD_PATTERN = /^[A-Za-z][A-Za-z0-9_]*$/

let tempSequence = 0

function nextTempKey() {
  tempSequence += 1
  return `new-${tempSequence}`
}

const EMPTY_ATTRIBUTE_FORM = {
  // 正在编辑的属性下标；null 表示新增
  index: null,
  name: '',
  field: '',
  dataType: 'text',
  required: false,
  description: '',
}

export default function ModelingSection() {
  const { t } = useTranslation()
  const [models, setModels] = useState([])
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState('')

  const [formOpen, setFormOpen] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [draft, setDraft] = useState({ code: '', name: '', description: '', attributes: [] })
  const [saveError, setSaveError] = useState('')
  const [saving, setSaving] = useState(false)
  const [attributeForm, setAttributeForm] = useState(null)
  const [attributeError, setAttributeError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setLoadError('')
    try {
      const list = await fetchModels()
      setModels(list ?? [])
    } catch {
      setLoadError(t('modeling.loadFailed'))
    } finally {
      setLoading(false)
    }
  }, [t])

  useEffect(() => {
    load()
  }, [load])

  const typeLabel = useCallback(
    (type) => t(`modeling.types.${type}`, { defaultValue: type }),
    [t],
  )

  const editingModel = models.find((item) => item.id === editingId)
  const isCreating = !editingId

  const openCreate = () => {
    setEditingId(null)
    setDraft({ code: '', name: '', description: '', attributes: [] })
    setSaveError('')
    setAttributeForm(null)
    setAttributeError('')
    setFormOpen(true)
  }

  const openEdit = (model) => {
    setEditingId(model.id)
    setDraft({
      code: model.code ?? '',
      name: model.name ?? '',
      description: model.description ?? '',
      attributes: (model.attributes ?? []).map((attribute) => ({
        key: attribute.id,
        id: attribute.id,
        name: attribute.name ?? '',
        field: attribute.field ?? '',
        dataType: attribute.dataType ?? 'text',
        required: Boolean(attribute.required),
        description: attribute.description ?? '',
      })),
    })
    setSaveError('')
    setAttributeForm(null)
    setAttributeError('')
    setFormOpen(true)
  }

  const closeForm = () => {
    setFormOpen(false)
    setEditingId(null)
    setSaveError('')
    setAttributeForm(null)
    setAttributeError('')
  }

  const updateAttributeField = (field, value) => {
    setAttributeForm((prev) => (prev ? { ...prev, [field]: value } : prev))
    if (attributeError) setAttributeError('')
  }

  const openAddAttribute = () => {
    setAttributeError('')
    setAttributeForm({ ...EMPTY_ATTRIBUTE_FORM })
  }

  const openEditAttribute = (attribute, index) => {
    setAttributeError('')
    setAttributeForm({
      index,
      name: attribute.name,
      field: attribute.field,
      dataType: attribute.dataType,
      required: attribute.required,
      description: attribute.description,
    })
  }

  const cancelAttribute = () => {
    setAttributeForm(null)
    setAttributeError('')
  }

  // 校验属性表单，返回 { error } 或 { value }（已清洗）
  const validateAttribute = (form, attributes) => {
    const name = form.name.trim()
    const field = form.field.trim()
    if (!name) return { error: t('modeling.errors.attributeNameRequired') }
    if (!field) return { error: t('modeling.errors.fieldRequired') }
    if (!FIELD_PATTERN.test(field)) return { error: t('modeling.errors.fieldInvalid') }
    const duplicated = attributes.some(
      (item, itemIndex) => itemIndex !== form.index && item.field === field,
    )
    if (duplicated) return { error: t('modeling.errors.fieldExists') }
    return {
      value: {
        name,
        field,
        dataType: form.dataType,
        required: Boolean(form.required),
        description: form.description.trim(),
      },
    }
  }

  const applyAttribute = (attributes, form, value) => {
    if (form.index === null) {
      return [...attributes, { ...value, key: nextTempKey(), id: undefined }]
    }
    return attributes.map((item, index) => (index === form.index ? { ...item, ...value } : item))
  }

  const confirmAttribute = () => {
    if (!attributeForm) return
    const { value, error } = validateAttribute(attributeForm, draft.attributes)
    if (error) {
      setAttributeError(error)
      return
    }
    setDraft((prev) => ({
      ...prev,
      attributes: applyAttribute(prev.attributes, attributeForm, value),
    }))
    setAttributeForm(null)
    setAttributeError('')
  }

  const removeAttribute = (index) => {
    // 正在编辑的属性被删除时关闭表单；位于删除项之后的编辑下标前移
    setAttributeForm((form) => {
      if (!form || form.index === null) return form
      if (form.index === index) return null
      if (form.index > index) return { ...form, index: form.index - 1 }
      return form
    })
    setAttributeError('')
    setDraft((prev) => ({
      ...prev,
      attributes: prev.attributes.filter((_, itemIndex) => itemIndex !== index),
    }))
  }

  const save = async () => {
    if (saving) return
    // 属性表单尚未确认时先校验并合并，避免已填写的内容丢失
    let attributes = draft.attributes
    if (attributeForm) {
      const { value, error } = validateAttribute(attributeForm, attributes)
      if (error) {
        setAttributeError(error)
        return
      }
      attributes = applyAttribute(attributes, attributeForm, value)
    }
    const name = draft.name.trim()
    const code = draft.code.trim()
    if (isCreating) {
      if (!code) {
        setSaveError(t('modeling.errors.codeRequired'))
        return
      }
      if (!FIELD_PATTERN.test(code)) {
        setSaveError(t('modeling.errors.codeInvalid'))
        return
      }
      if (models.some((item) => item.code === code)) {
        setSaveError(t('modeling.errors.codeExists'))
        return
      }
    }
    if (!name) {
      setSaveError(t('modeling.errors.nameRequired'))
      return
    }
    const payload = {
      name,
      description: draft.description.trim(),
      attributes: attributes.map(({ id, name: attrName, field, dataType, required, description }) => ({
        ...(id ? { id } : {}),
        name: attrName,
        field,
        dataType,
        required,
        description,
      })),
    }
    setSaving(true)
    setSaveError('')
    try {
      if (isCreating) {
        const created = await createModel({ code, ...payload })
        if (created?.id) {
          setModels((prev) => [...prev, created])
        } else {
          await load()
        }
      } else {
        const updated = await updateModel(editingId, payload)
        if (updated?.id) {
          setModels((prev) => prev.map((item) => (item.id === updated.id ? updated : item)))
        } else {
          await load()
        }
      }
      closeForm()
    } catch (error) {
      setSaveError(
        error?.message && error.message !== 'REQUEST_FAILED'
          ? error.message
          : t('modeling.saveFailed'),
      )
    } finally {
      setSaving(false)
    }
  }

  const columns = [
    {
      id: 'name',
      header: t('modeling.name'),
      accessorKey: 'name',
      minWidth: 180,
      isRowHeader: true,
      pinned: 'start',
    },
    {
      id: 'code',
      header: t('modeling.code'),
      accessorKey: 'code',
      minWidth: 140,
      cell: (item) => <span className="font-mono text-xs text-foreground/70">{item.code}</span>,
    },
    {
      id: 'description',
      header: t('modeling.description'),
      accessorKey: 'description',
      minWidth: 300,
    },
    {
      id: 'attributeCount',
      header: t('modeling.attributeCount'),
      accessorKey: 'attributeCount',
      minWidth: 120,
      align: 'center',
    },
    {
      id: 'updatedAt',
      header: t('modeling.updatedAt'),
      accessorKey: 'updatedAt',
      minWidth: 180,
    },
    {
      id: 'actions',
      header: t('modeling.actions'),
      minWidth: 120,
      align: 'center',
      pinned: 'end',
      cell: (item) => (
        <Button
          className="button--text button--text-accent"
          size="sm"
          variant="ghost"
          onPress={() => openEdit(item)}
        >
          {t('modeling.edit')}
        </Button>
      ),
    },
  ]

  return (
    <div className="mt-8 flex min-h-0 flex-1 flex-col">
      {loadError ? <p className="mb-3 text-sm text-danger">{loadError}</p> : null}
      <DataTable
        ariaLabel={t('workspace.menu.modeling')}
        columns={columns}
        rows={models}
        rowKey={(row) => row.id}
        loading={loading}
        onRefresh={load}
        refreshing={loading}
        contentClassName="min-w-[1000px]"
        pageSizeOptions={[10, 20, 50]}
        toolbarActions={
          <Button size="sm" onPress={openCreate}>
            <IconAdd className="size-4" />
            {t('modeling.add')}
          </Button>
        }
      />

      <Drawer
        bodyClassName="relative"
        className="sm:w-[34rem]"
        description={isCreating ? t('modeling.createHint') : t('modeling.editHint')}
        footer={
          <>
            <Button
              className="button--text"
              isDisabled={saving}
              size="sm"
              variant="ghost"
              onPress={closeForm}
            >
              {t('modeling.cancel')}
            </Button>
            <Button isDisabled={saving} size="sm" onPress={save}>
              {saving
                ? t('modeling.saving')
                : isCreating
                  ? t('modeling.create')
                  : t('modeling.save')}
            </Button>
          </>
        }
        isOpen={formOpen}
        title={isCreating ? t('modeling.createTitle') : t('modeling.editTitle')}
        onOpenChange={(open) => {
          if (!open) closeForm()
        }}
      >
        <div className="flex flex-col gap-5">
          {saveError ? <p className="text-sm text-danger">{saveError}</p> : null}

          <div className="flex flex-col gap-4">
            {isCreating ? (
              <TextField className="flex flex-col gap-1.5" isRequired>
                <Label className="text-xs text-foreground/60">{t('modeling.codeLabel')}</Label>
                <Input
                  fullWidth
                  placeholder={t('modeling.codePlaceholder')}
                  value={draft.code}
                  onChange={(event) => {
                    const value = event.target.value
                    setDraft((prev) => ({ ...prev, code: value }))
                    if (saveError) setSaveError('')
                  }}
                />
              </TextField>
            ) : null}

            <TextField className="flex flex-col gap-1.5" isRequired>
              <Label className="text-xs text-foreground/60">{t('modeling.nameLabel')}</Label>
              <Input
                fullWidth
                placeholder={t('modeling.namePlaceholder')}
                value={draft.name}
                onChange={(event) => {
                  const value = event.target.value
                  setDraft((prev) => ({ ...prev, name: value }))
                  if (saveError) setSaveError('')
                }}
              />
            </TextField>

            <TextField className="flex flex-col gap-1.5">
              <Label className="text-xs text-foreground/60">{t('modeling.descriptionLabel')}</Label>
              <Input
                fullWidth
                placeholder={t('modeling.descriptionPlaceholder')}
                value={draft.description}
                onChange={(event) => {
                  const value = event.target.value
                  setDraft((prev) => ({ ...prev, description: value }))
                }}
              />
            </TextField>

            {isCreating ? null : (
              <div className="flex items-center gap-2 text-xs text-foreground/50">
                <span>{t('modeling.codeLabel')}</span>
                <span className="font-mono text-foreground/70">{editingModel?.code ?? ''}</span>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[0.65rem] uppercase tracking-[0.25em] text-foreground/50">
                {t('modeling.attributes')} · {draft.attributes.length}
              </span>
              <Button
                isDisabled={saving}
                size="sm"
                variant="secondary"
                onPress={openAddAttribute}
              >
                <IconAdd className="size-4" />
                {t('modeling.addAttribute')}
              </Button>
            </div>

            {attributeForm ? (
              <div className="flex flex-col gap-3 rounded-xl border border-separator bg-[var(--sidebar-surface)] p-4">
                <span className="text-xs font-medium text-foreground/70">
                  {attributeForm.index === null
                    ? t('modeling.addAttribute')
                    : t('modeling.editAttribute')}
                </span>
                {attributeError ? <p className="text-xs text-danger">{attributeError}</p> : null}
                <div className="grid gap-3 sm:grid-cols-2">
                  <TextField className="flex flex-col gap-1">
                    <Label className="text-xs text-foreground/60">
                      {t('modeling.attributeName')}
                    </Label>
                    <Input
                      fullWidth
                      placeholder={t('modeling.attributeNamePlaceholder')}
                      value={attributeForm.name}
                      onChange={(event) => updateAttributeField('name', event.target.value)}
                    />
                  </TextField>
                  <TextField className="flex flex-col gap-1">
                    <Label className="text-xs text-foreground/60">{t('modeling.fieldLabel')}</Label>
                    <Input
                      fullWidth
                      placeholder={t('modeling.fieldPlaceholder')}
                      value={attributeForm.field}
                      onChange={(event) => updateAttributeField('field', event.target.value)}
                    />
                  </TextField>
                </div>

                <div className="flex flex-col gap-1">
                  <span className="text-xs text-foreground/60">{t('modeling.dataType')}</span>
                  <Select
                    aria-label={t('modeling.dataType')}
                    className="w-full"
                    selectedKey={attributeForm.dataType}
                    onSelectionChange={(key) => updateAttributeField('dataType', String(key))}
                  >
                    <Select.Trigger className="h-9 text-sm">
                      <Select.Value />
                      <Select.Indicator />
                    </Select.Trigger>
                    <Select.Popover>
                      <ListBox className="text-sm">
                        {DATA_TYPES.map((type) => (
                          <ListBox.Item id={type} key={type} textValue={typeLabel(type)}>
                            {typeLabel(type)}
                          </ListBox.Item>
                        ))}
                      </ListBox>
                    </Select.Popover>
                  </Select>
                </div>

                <Switch
                  className="w-full"
                  isSelected={attributeForm.required}
                  size="sm"
                  onChange={(isSelected) => updateAttributeField('required', isSelected)}
                >
                  <Switch.Content className="w-full justify-between">
                    <span className="text-sm">{t('modeling.required')}</span>
                    <Switch.Control>
                      <Switch.Thumb />
                    </Switch.Control>
                  </Switch.Content>
                </Switch>

                <TextField className="flex flex-col gap-1">
                  <Label className="text-xs text-foreground/60">
                    {t('modeling.attributeDescription')}
                  </Label>
                  <Input
                    fullWidth
                    placeholder={t('modeling.attributeDescriptionPlaceholder')}
                    value={attributeForm.description}
                    onChange={(event) => updateAttributeField('description', event.target.value)}
                  />
                </TextField>

                <div className="flex items-center justify-end gap-2">
                  <Button size="sm" variant="ghost" onPress={cancelAttribute}>
                    {t('modeling.cancelAttribute')}
                  </Button>
                  <Button size="sm" onPress={confirmAttribute}>
                    {t('modeling.confirmAttribute')}
                  </Button>
                </div>
              </div>
            ) : null}

            {!attributeForm && draft.attributes.length === 0 ? (
              <p className="rounded-xl border border-dashed border-separator px-4 py-6 text-center text-sm text-foreground/40">
                {t('modeling.noAttributes')}
              </p>
            ) : null}

            <div className="flex flex-col gap-2">
              {draft.attributes.map((attribute, index) => (
                <div
                  className="flex items-start justify-between gap-3 rounded-xl border border-separator px-4 py-3"
                  key={attribute.key}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium">{attribute.name}</span>
                      <span className="font-mono text-xs text-foreground/50">
                        {attribute.field}
                      </span>
                      <Chip size="sm" variant="soft">
                        <Chip.Label>{typeLabel(attribute.dataType)}</Chip.Label>
                      </Chip>
                      {attribute.required ? (
                        <Chip color="warning" size="sm" variant="soft">
                          <Chip.Label>{t('modeling.required')}</Chip.Label>
                        </Chip>
                      ) : null}
                    </div>
                    {attribute.description ? (
                      <p className="mt-1 text-xs text-foreground/50">{attribute.description}</p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      aria-label={t('modeling.modify')}
                      isIconOnly
                      isDisabled={saving}
                      size="sm"
                      variant="ghost"
                      onPress={() => openEditAttribute(attribute, index)}
                    >
                      <IconEdit className="size-4" />
                    </Button>
                    <Button
                      aria-label={t('modeling.remove')}
                      isIconOnly
                      isDisabled={saving}
                      size="sm"
                      variant="ghost"
                      onPress={() => removeAttribute(index)}
                    >
                      <IconTrash className="size-4 text-danger" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
        {saving ? <Loading label={t('modeling.saving')} overlay /> : null}
      </Drawer>
    </div>
  )
}
