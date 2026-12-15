import { useEffect, useRef, useState } from 'react'
import { DropZone } from '@heroui-pro/react/drop-zone'
import { useTranslation } from 'react-i18next'

function formatSize(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

function fileExtension(name) {
  const index = (name ?? '').lastIndexOf('.')
  if (index < 0 || index === name.length - 1) return 'FILE'
  return name.slice(index + 1, index + 5).toUpperCase()
}

// 基于 HeroUI Pro DropZone 封装的上传组件：支持拖拽/点击选择、上传进度、文件大小与数量限制、删除已上传文件
export default function Upload({
  value = [],
  onChange,
  accept = 'image/*',
  maxFiles = 1,
  maxSize = 5 * 1024 * 1024,
  uploadUrl = '/api/uploads',
  disabled = false,
  hint,
}) {
  const { t } = useTranslation()
  const valueRef = useRef(value)
  const xhrMapRef = useRef(new Map())
  const [error, setError] = useState('')

  valueRef.current = value

  useEffect(
    () => () => {
      xhrMapRef.current.forEach((xhr) => xhr.abort())
      xhrMapRef.current.clear()
      valueRef.current.forEach((item) => {
        if (item.preview?.startsWith('blob:')) URL.revokeObjectURL(item.preview)
      })
    },
    [],
  )

  const matchesAccept = (file) => {
    const rules = accept
      .split(',')
      .map((rule) => rule.trim().toLowerCase())
      .filter(Boolean)
    if (rules.length === 0) return true
    const type = (file.type || '').toLowerCase()
    const name = (file.name || '').toLowerCase()
    return rules.some((rule) => {
      if (rule === '*/*') return true
      if (rule.endsWith('/*')) return type.startsWith(rule.slice(0, -1))
      if (rule.startsWith('.')) return name.endsWith(rule)
      return type === rule
    })
  }

  const patchItem = (id, patch) => {
    const next = valueRef.current.map((item) =>
      item.id === id ? { ...item, ...patch } : item,
    )
    valueRef.current = next
    onChange?.(next)
  }

  const abortItem = (id) => {
    const xhr = xhrMapRef.current.get(id)
    if (xhr) {
      xhr.abort()
      xhrMapRef.current.delete(id)
    }
  }

  const removeItem = (id) => {
    abortItem(id)
    const target = valueRef.current.find((item) => item.id === id)
    if (target?.preview?.startsWith('blob:')) URL.revokeObjectURL(target.preview)
    const next = valueRef.current.filter((item) => item.id !== id)
    valueRef.current = next
    onChange?.(next)
  }

  const uploadItem = (item, file) => {
    const xhr = new XMLHttpRequest()
    xhrMapRef.current.set(item.id, xhr)
    xhr.open('POST', uploadUrl)
    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable) return
      const progress = Math.min(99, Math.round((event.loaded / event.total) * 100))
      patchItem(item.id, { progress })
    }
    xhr.onload = () => {
      xhrMapRef.current.delete(item.id)
      try {
        const payload = JSON.parse(xhr.responseText || '{}')
        if (xhr.status >= 200 && xhr.status < 300 && payload.code === 200) {
          patchItem(item.id, {
            progress: 100,
            status: 'done',
            url: payload.data?.url,
            name: payload.data?.name || item.name,
          })
        } else {
          patchItem(item.id, {
            status: 'error',
            error: payload.message || t('upload.uploadFailed'),
          })
        }
      } catch {
        patchItem(item.id, { status: 'error', error: t('upload.uploadFailed') })
      }
    }
    xhr.onerror = () => {
      xhrMapRef.current.delete(item.id)
      patchItem(item.id, { status: 'error', error: t('upload.uploadFailed') })
    }
    xhr.onabort = () => {
      xhrMapRef.current.delete(item.id)
    }
    const formData = new FormData()
    formData.append('file', file)
    xhr.send(formData)
  }

  const handleFiles = (fileList) => {
    if (disabled) return
    const files = Array.from(fileList ?? [])
    if (files.length === 0) return
    setError('')
    const current = valueRef.current
    if (current.length + files.length > maxFiles) {
      setError(t('upload.maxFiles', { count: maxFiles }))
      return
    }
    for (const file of files) {
      if (file.size > maxSize) {
        setError(t('upload.maxSize', { name: file.name, size: formatSize(maxSize) }))
        return
      }
      if (!matchesAccept(file)) {
        setError(t('upload.acceptError', { name: file.name }))
        return
      }
    }
    const items = files.map((file, index) => ({
      id: `${Date.now()}-${index}-${Math.random().toString(36).slice(2, 8)}`,
      name: file.name,
      size: file.size,
      status: 'uploading',
      progress: 0,
      preview: file.type?.startsWith('image/') ? URL.createObjectURL(file) : undefined,
    }))
    const next = [...current, ...items]
    valueRef.current = next
    onChange?.(next)
    items.forEach((item, index) => uploadItem(item, files[index]))
  }

  // DropZone 拖拽文件后，通过 DropItem 读取 File 再复用统一校验与上传逻辑
  const handleDrop = async (event) => {
    const fileItems = Array.from(event.items ?? []).filter((item) => item.kind === 'file')
    if (fileItems.length === 0) return
    const files = await Promise.all(fileItems.map((item) => item.getFile()))
    handleFiles(files)
  }

  return (
    <DropZone className="w-full">
      {value.length < maxFiles ? (
        <DropZone.Area isDisabled={disabled} onDrop={handleDrop}>
          <DropZone.Icon />
          <DropZone.Label>{t('upload.dropTitle')}</DropZone.Label>
          <DropZone.Description>
            {hint ??
              t('upload.hint', {
                count: maxFiles,
                size: formatSize(maxSize),
              })}
          </DropZone.Description>
          <DropZone.Trigger>{t('upload.choose')}</DropZone.Trigger>
          <DropZone.Input
            accept={accept}
            multiple={maxFiles > 1}
            onSelect={(files) => handleFiles(files)}
          />
        </DropZone.Area>
      ) : null}

      {error ? <p className="text-xs text-danger">{error}</p> : null}

      {value.length > 0 ? (
        <DropZone.FileList>
          {value.map((item) => {
            const preview = item.preview || item.url
            return (
              <DropZone.FileItem
                key={item.id}
                status={
                  item.status === 'done'
                    ? 'complete'
                    : item.status === 'error'
                      ? 'failed'
                      : 'uploading'
                }
              >
                {preview ? (
                  <img
                    alt={item.name}
                    className="size-10 shrink-0 rounded-md border border-separator object-cover"
                    src={preview}
                  />
                ) : (
                  <DropZone.FileFormatIcon format={fileExtension(item.name)} />
                )}
                <DropZone.FileInfo>
                  <DropZone.FileName>{item.name}</DropZone.FileName>
                  <DropZone.FileMeta>
                    {item.size ? formatSize(item.size) : null}
                    {item.status === 'uploading' ? (
                      <span>· {item.progress ?? 0}%</span>
                    ) : null}
                  </DropZone.FileMeta>
                  {item.status === 'uploading' ? (
                    <DropZone.FileProgress
                      aria-label={t('upload.uploading')}
                      value={item.progress ?? 0}
                    >
                      <DropZone.FileProgressTrack>
                        <DropZone.FileProgressFill />
                      </DropZone.FileProgressTrack>
                    </DropZone.FileProgress>
                  ) : null}
                  {item.status === 'error' ? (
                    <span className="text-xs text-danger">
                      {item.error || t('upload.uploadFailed')}
                    </span>
                  ) : null}
                </DropZone.FileInfo>
                <DropZone.FileRemoveTrigger
                  aria-label={t('upload.remove')}
                  onPress={() => removeItem(item.id)}
                />
              </DropZone.FileItem>
            )
          })}
        </DropZone.FileList>
      ) : null}
    </DropZone>
  )
}
