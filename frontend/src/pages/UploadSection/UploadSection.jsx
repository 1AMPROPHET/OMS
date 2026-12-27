import { useCallback, useEffect, useState } from 'react'
import { Button, ListBox, Select } from '@heroui/react'
import { DropZone } from '@heroui-pro/react/drop-zone'
import { useTranslation } from 'react-i18next'
import IconDocument from '~icons/solar/document-text-linear'
import IconRefresh from '~icons/solar/refresh-circle-linear'
import IconUpload from '~icons/solar/upload-minimalistic-linear'
import { fetchModels, importModelExcel, uploadFileInChunks } from '../../api'
import Loading from '../../components/Loading/Loading'

const MAX_FILE_SIZE = 300 * 1024 * 1024
const ACCEPT = '.xlsx,.xls'

function formatSize(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

function isExcelFile(file) {
  return /\.(xlsx|xls)$/i.test(file?.name ?? '')
}

function fileFormat(name) {
  const index = (name ?? '').lastIndexOf('.')
  if (index < 0 || index === name.length - 1) return 'XLS'
  return name.slice(index + 1).toUpperCase()
}

// 上传 Excel 并按字段定义更新指定建模的数据
export default function UploadSection() {
  const { t } = useTranslation()
  const [models, setModels] = useState([])
  const [modelsLoading, setModelsLoading] = useState(true)
  const [modelsError, setModelsError] = useState(false)
  const [selectedId, setSelectedId] = useState(null)

  const [file, setFile] = useState(null)
  const [fileError, setFileError] = useState('')
  const [importing, setImporting] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(null)
  const [result, setResult] = useState(null)

  const loadModels = useCallback(async () => {
    setModelsLoading(true)
    setModelsError(false)
    try {
      const list = await fetchModels()
      setModels(Array.isArray(list) ? list : [])
    } catch {
      setModels([])
      setModelsError(true)
    } finally {
      setModelsLoading(false)
    }
  }, [])

  useEffect(() => {
    loadModels()
  }, [loadModels])

  const selectedModel = models.find((model) => model.id === selectedId) ?? null
  const attributes = selectedModel?.attributes ?? []

  const handleFiles = (fileList) => {
    if (importing) return
    const next = Array.from(fileList ?? [])[0]
    if (!next) return
    if (!isExcelFile(next)) {
      setFileError(t('excelUpload.errors.fileType'))
      return
    }
    if (next.size > MAX_FILE_SIZE) {
      setFileError(
        t('excelUpload.errors.fileSize', {
          name: next.name,
          size: formatSize(MAX_FILE_SIZE),
        }),
      )
      return
    }
    setFileError('')
    setResult(null)
    setFile(next)
  }

  // DropZone 拖拽文件后，通过 DropItem 读取 File 再复用统一校验逻辑
  const handleDrop = async (event) => {
    if (importing) return
    const fileItems = Array.from(event.items ?? []).filter((item) => item.kind === 'file')
    if (fileItems.length === 0) return
    const files = await Promise.all(fileItems.map((item) => item.getFile()))
    handleFiles(files)
  }

  const handleModelChange = (key) => {
    if (importing || key === null || key === undefined) return
    const nextId = String(key)
    if (nextId === selectedId) return
    setSelectedId(nextId)
    setFileError('')
    setResult(null)
  }

  const clearFile = () => {
    if (importing) return
    setFile(null)
    setFileError('')
    setUploadProgress(null)
    setResult(null)
  }

  const resetAll = () => {
    if (importing) return
    setSelectedId(null)
    setFile(null)
    setFileError('')
    setUploadProgress(null)
    setResult(null)
  }

  const startImport = async () => {
    if (!selectedModel || !file || importing) return
    setImporting(true)
    setResult(null)
    setUploadProgress(null)
    try {
      // 大文件按 5MB 分片逐片上传，全部分片合并后再发起导入
      const uploaded = await uploadFileInChunks(file, (progress) => setUploadProgress(progress))
      const response = await importModelExcel(selectedModel.code, uploaded.fileId)
      const hasCounts =
        response && (response.total !== undefined || response.success !== undefined)
      setResult({
        type: 'success',
        message: response?.message || t('excelUpload.importSuccess'),
        summary: hasCounts
          ? t('excelUpload.resultSummary', {
              total: response.total ?? 0,
              success: response.success ?? 0,
              failed: response.failed ?? 0,
            })
          : '',
      })
    } catch (error) {
      setResult({
        type: 'error',
        message:
          error?.message && error.message !== 'REQUEST_FAILED'
            ? error.message
            : t('excelUpload.importFailed'),
        summary: '',
      })
    } finally {
      setImporting(false)
      setUploadProgress(null)
    }
  }

  return (
    <div className="mt-8">
      <p className="max-w-2xl text-sm leading-6 text-foreground/50">
        {t('excelUpload.intro')}
      </p>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <div className="flex flex-col gap-6">
          <section className="relative rounded-2xl border border-separator bg-[var(--sidebar-surface)] p-6 shadow-[var(--card-shadow)]">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="text-[0.65rem] font-medium uppercase tracking-[0.3em] text-foreground/35">
                  01
                </span>
                <h2 className="mt-1 text-lg font-semibold tracking-[-0.02em]">
                  {t('excelUpload.stepModel')}
                </h2>
                <p className="mt-1 text-xs text-foreground/50">
                  {t('excelUpload.stepModelHint')}
                </p>
              </div>
              {selectedModel ? (
                <span className="shrink-0 rounded-full border border-accent/30 bg-[var(--accent-soft)] px-2.5 py-1 font-mono text-[0.68rem] text-[var(--accent-soft-foreground)]">
                  {selectedModel.code}
                </span>
              ) : null}
            </div>

            {modelsError ? (
              <div className="mt-6 flex flex-col items-start gap-3">
                <p className="text-sm text-danger">{t('excelUpload.loadModelsFailed')}</p>
                <Button className="button--text" size="sm" variant="ghost" onPress={loadModels}>
                  <IconRefresh className="size-4" />
                  {t('excelUpload.retry')}
                </Button>
              </div>
            ) : !modelsLoading && models.length === 0 ? (
              <p className="mt-6 text-xs text-foreground/40">{t('excelUpload.noModels')}</p>
            ) : (
              <div className="mt-5">
                <Select
                  aria-label={t('excelUpload.stepModel')}
                  className="w-full"
                  isDisabled={importing || modelsLoading}
                  placeholder={t('excelUpload.selectPlaceholder')}
                  selectedKey={selectedId}
                  onSelectionChange={handleModelChange}
                >
                  <Select.Trigger className="h-10 text-sm">
                    <Select.Value />
                    <Select.Indicator />
                  </Select.Trigger>
                  <Select.Popover>
                    <ListBox className="text-sm">
                      {models.map((model) => (
                        <ListBox.Item id={model.id} key={model.id} textValue={model.name}>
                          <span className="flex w-full items-center justify-between gap-3">
                            <span className="truncate">{model.name}</span>
                            <span className="font-mono text-[0.68rem] text-foreground/45">
                              {model.code} ·{' '}
                              {t('excelUpload.attributeCount', {
                                count: model.attributeCount ?? model.attributes?.length ?? 0,
                              })}
                            </span>
                          </span>
                        </ListBox.Item>
                      ))}
                    </ListBox>
                  </Select.Popover>
                </Select>

                {selectedModel ? (
                  <p className="mt-2 text-xs leading-5 text-foreground/45">
                    {selectedModel.description || t('excelUpload.noDescription')} ·{' '}
                    {t('excelUpload.attributeCount', { count: attributes.length })}
                  </p>
                ) : null}
              </div>
            )}

            {modelsLoading ? <Loading label={t('table.loading')} overlay /> : null}
          </section>

          <section className="relative rounded-2xl border border-separator bg-[var(--sidebar-surface)] p-6 shadow-[var(--card-shadow)]">
            <div>
              <span className="text-[0.65rem] font-medium uppercase tracking-[0.3em] text-foreground/35">
                02
              </span>
              <h2 className="mt-1 text-lg font-semibold tracking-[-0.02em]">
                {t('excelUpload.stepFile')}
              </h2>
              <p className="mt-1 text-xs text-foreground/50">{t('excelUpload.stepFileHint')}</p>
            </div>

            <DropZone className="mt-5 w-full">
              <DropZone.Area isDisabled={importing} onDrop={handleDrop}>
                <DropZone.Icon />
                <DropZone.Label>{t('excelUpload.dropTitle')}</DropZone.Label>
                <DropZone.Description>
                  {t('excelUpload.fileHint', { size: formatSize(MAX_FILE_SIZE) })}
                </DropZone.Description>
                <DropZone.Trigger>{t('excelUpload.choose')}</DropZone.Trigger>
                <DropZone.Input accept={ACCEPT} onSelect={(files) => handleFiles(files)} />
              </DropZone.Area>

              {fileError ? <p className="mt-2 text-xs text-danger">{fileError}</p> : null}

              {file ? (
                <DropZone.FileList>
                  <DropZone.FileItem status="complete">
                    <DropZone.FileFormatIcon color="green" format={fileFormat(file.name)} />
                    <DropZone.FileInfo>
                      <DropZone.FileName>{file.name}</DropZone.FileName>
                      <DropZone.FileMeta>{formatSize(file.size)}</DropZone.FileMeta>
                    </DropZone.FileInfo>
                    <DropZone.FileRemoveTrigger
                      aria-label={t('excelUpload.remove')}
                      onPress={clearFile}
                    />
                  </DropZone.FileItem>
                </DropZone.FileList>
              ) : null}
            </DropZone>

            {importing ? (
              <div className="mt-4 rounded-xl border border-separator bg-[var(--sidebar-item-focus)] px-4 py-3">
                <div className="flex items-center justify-between gap-3 text-xs text-foreground/60">
                  <span>
                    {uploadProgress
                      ? uploadProgress.percent >= 100
                        ? t('excelUpload.uploadingFinalizing')
                        : t('excelUpload.uploadingProgress', {
                            current: uploadProgress.uploadedChunks,
                            total: uploadProgress.totalChunks,
                          })
                      : t('excelUpload.uploadingPreparing')}
                  </span>
                  <span className="font-mono text-[0.68rem] text-foreground/50">
                    {uploadProgress?.percent ?? 0}%
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-separator">
                  <div
                    className="h-full rounded-full bg-accent transition-[width] duration-200"
                    style={{ width: `${uploadProgress?.percent ?? 0}%` }}
                  />
                </div>
              </div>
            ) : null}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-separator pt-5">
              <p className="min-w-0 flex-1 text-xs leading-5 text-foreground/50">
                {selectedModel && file
                  ? t('excelUpload.summary', {
                      model: selectedModel.name,
                      file: file.name,
                    })
                  : selectedModel
                    ? t('excelUpload.needFile', { model: selectedModel.name })
                    : t('excelUpload.needModel')}
              </p>
              <div className="flex items-center gap-2">
                {selectedModel || file ? (
                  <Button
                    className="button--text"
                    isDisabled={importing}
                    size="sm"
                    variant="ghost"
                    onPress={resetAll}
                  >
                    {t('excelUpload.reset')}
                  </Button>
                ) : null}
                <Button
                  isDisabled={!selectedModel || !file || importing}
                  size="sm"
                  onPress={startImport}
                >
                  <IconUpload className="size-4" />
                  {importing ? t('excelUpload.importing') : t('excelUpload.startImport')}
                </Button>
              </div>
            </div>

            {result ? (
              <div
                className={`mt-4 rounded-xl border px-4 py-3 text-xs leading-5 ${
                  result.type === 'success'
                    ? 'border-success/30 bg-success/10 text-success'
                    : 'border-danger/30 bg-danger/10 text-danger'
                }`}
                role="status"
              >
                <p className="font-medium">{result.message}</p>
                {result.summary ? <p className="mt-1 opacity-80">{result.summary}</p> : null}
              </div>
            ) : null}
          </section>
        </div>

        <aside className="flex flex-col gap-6">
          <section className="flex min-h-[18rem] flex-col rounded-2xl border border-separator bg-[var(--sidebar-surface)] p-6 shadow-[var(--card-shadow)]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold tracking-[-0.02em]">
                  {t('excelUpload.fieldGuideTitle')}
                </h2>
                <p className="mt-1 text-xs text-foreground/50">
                  {t('excelUpload.fieldGuideHint')}
                </p>
              </div>
              {selectedModel ? (
                <span className="shrink-0 rounded-full border border-separator px-2.5 py-1 text-[0.65rem] text-foreground/50">
                  {t('excelUpload.attributeCount', { count: attributes.length })}
                </span>
              ) : null}
            </div>

            {selectedModel ? (
              attributes.length > 0 ? (
                <ul className="mt-4 flex max-h-[26rem] flex-col divide-y divide-separator overflow-y-auto pr-1">
                  {attributes.map((attribute) => (
                    <li
                      key={attribute.id ?? attribute.field}
                      className="py-3 first:pt-0 last:pb-0"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium">{attribute.name}</span>
                        <code className="rounded-md border border-separator bg-[var(--accent-soft)] px-1.5 py-0.5 font-mono text-[0.68rem] text-[var(--accent-soft-foreground)]">
                          {attribute.field}
                        </code>
                        <span className="rounded-full border border-separator px-2 py-0.5 text-[0.65rem] text-foreground/50">
                          {t(`modeling.types.${attribute.dataType}`, {
                            defaultValue: attribute.dataType,
                          })}
                        </span>
                        {attribute.required ? (
                          <span className="rounded-full bg-danger/10 px-2 py-0.5 text-[0.65rem] text-danger">
                            {t('excelUpload.fieldRequired')}
                          </span>
                        ) : null}
                      </div>
                      {attribute.description ? (
                        <p className="mt-1 text-xs leading-5 text-foreground/50">
                          {attribute.description}
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-8 text-xs text-foreground/40">
                  {t('excelUpload.noAttributes')}
                </p>
              )
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center gap-2 py-10 text-center">
                <IconDocument className="size-8 text-foreground/20" />
                <p className="text-xs text-foreground/40">
                  {t('excelUpload.noModelSelected')}
                </p>
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-separator bg-[var(--sidebar-surface)] p-6 shadow-[var(--card-shadow)]">
            <h2 className="text-lg font-semibold tracking-[-0.02em]">
              {t('excelUpload.tipsTitle')}
            </h2>
            <ol className="mt-4 flex flex-col gap-3">
              {['tip1', 'tip2', 'tip3'].map((key, index) => (
                <li
                  key={key}
                  className="flex gap-3 text-xs leading-5 text-foreground/55"
                >
                  <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[0.65rem] font-semibold text-accent">
                    {index + 1}
                  </span>
                  <span>{t(`excelUpload.${key}`)}</span>
                </li>
              ))}
            </ol>
          </section>
        </aside>
      </div>
    </div>
  )
}
