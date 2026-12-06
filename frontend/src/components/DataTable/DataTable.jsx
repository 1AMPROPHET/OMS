import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Button,
  Chip,
  Dropdown,
  Label,
  ListBox,
  Pagination,
  Popover,
  SearchField,
  Select,
  Separator,
  Spinner,
} from '@heroui/react'
import { DataGrid } from '@heroui-pro/react/data-grid'
import { useTranslation } from 'react-i18next'
import IconColumns from '~icons/solar/columns-3-linear'
import IconCheck from '~icons/solar/check-circle-bold'
import IconFilter from '~icons/solar/filter-linear'
import IconPinLeft from '~icons/solar/alt-arrow-left-linear'
import IconPinNone from '~icons/solar/close-circle-linear'
import IconPinRight from '~icons/solar/alt-arrow-right-linear'
import IconSort from '~icons/solar/sort-vertical-linear'
import IconRefresh from '~icons/solar/refresh-linear'

const ALL = '__all__'

function toText(value) {
  return value === null || value === undefined ? '' : String(value)
}

// 大小写不敏感的关键词包含匹配，支持空格分隔多个关键词
function fuzzyMatch(text, query) {
  const source = text.toLowerCase()
  return query
    .split(/\s+/)
    .filter(Boolean)
    .every((token) => source.includes(token))
}

function buildPageItems(current, total) {
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1)
  const items = [1]
  const start = Math.max(2, current - 1)
  const end = Math.min(total - 1, current + 1)
  if (start > 2) items.push('start-ellipsis')
  for (let page = start; page <= end; page += 1) items.push(page)
  if (end < total - 1) items.push('end-ellipsis')
  items.push(total)
  return items
}

function getSearchText(item, column) {
  if (typeof column.searchValue === 'function') return toText(column.searchValue(item))
  const accessor = column.accessorKey ?? column.id
  return toText(item?.[accessor])
}

function readFilterValue(item, key, columns) {
  const column = columns.find((candidate) => candidate.id === key)
  return toText(item?.[column?.accessorKey ?? key])
}

function normalizeAlign(align) {
  if (align === 'left') return 'start'
  if (align === 'right') return 'end'
  return align
}

function getColumnLabel(column) {
  return typeof column.header === 'string' ? column.header : column.id
}

export default function DataTable({
  ariaLabel,
  columns = [],
  rows = [],
  rowKey = (row) => row.id,
  loading = false,
  emptyContent,
  searchable = true,
  searchPlaceholder,
  filters = [],
  pageSizeOptions = [10, 20, 50],
  initialPageSize = 10,
  manual = false,
  page = 1,
  total,
  onPageChange,
  onPageSizeChange,
  onSearchChange,
  onFilterChange,
  enableColumnVisibility = true,
  enablePinning = true,
  enableSortingConfig = true,
  initialHiddenColumns = [],
  onRefresh,
  refreshing = false,
  selectable = false,
  sortDescriptor,
  onSortChange,
  showRowNumber = true,
  variant,
  contentClassName,
  scrollContainerClassName,
  className = '',
}) {
  const { t } = useTranslation()
  const [search, setSearch] = useState('')
  const [filterValues, setFilterValues] = useState(() => {
    const initial = {}
    filters.forEach((filter) => {
      if (filter.defaultValue !== undefined) initial[filter.key] = filter.defaultValue
    })
    return initial
  })
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(initialPageSize)
  const [hiddenKeys, setHiddenKeys] = useState(initialHiddenColumns)
  const [pins, setPins] = useState(() => {
    const initial = {}
    columns.forEach((column) => {
      if (column.pinned === 'start' || column.pinned === 'end') initial[column.id] = column.pinned
    })
    return initial
  })
  const [selectedKeys, setSelectedKeys] = useState(new Set())
  const [showSelectionColumn, setShowSelectionColumn] = useState(true)
  const [sortableOverrides, setSortableOverrides] = useState({})

  const callbacksRef = useRef({ onSearchChange, onFilterChange })
  useEffect(() => {
    callbacksRef.current = { onSearchChange, onFilterChange }
  })

  // manual 模式下由外部完成搜索，这里只做防抖回调
  useEffect(() => {
    if (!manual) return undefined
    const timer = setTimeout(() => {
      callbacksRef.current.onSearchChange?.(search.trim())
    }, 300)
    return () => clearTimeout(timer)
  }, [manual, search])

  useEffect(() => {
    if (manual) callbacksRef.current.onFilterChange?.(filterValues)
  }, [manual, filterValues])

  const isSortable = (column) =>
    Object.prototype.hasOwnProperty.call(sortableOverrides, column.id)
      ? sortableOverrides[column.id]
      : !!column.allowsSorting

  const visibleColumns = useMemo(() => {
    const visible = columns
      .filter((column) => !hiddenKeys.includes(column.id))
      .map((column) => ({
        ...column,
        pinned: Object.prototype.hasOwnProperty.call(pins, column.id)
          ? pins[column.id]
          : column.pinned,
        allowsSorting: Object.prototype.hasOwnProperty.call(sortableOverrides, column.id)
          ? sortableOverrides[column.id]
          : column.allowsSorting,
        align: normalizeAlign(column.align),
      }))
    const start = visible.filter((column) => column.pinned === 'start')
    const middle = visible.filter(
      (column) => column.pinned !== 'start' && column.pinned !== 'end',
    )
    const end = visible.filter((column) => column.pinned === 'end')
    return [...start, ...middle, ...end]
  }, [columns, hiddenKeys, pins, sortableOverrides])

  const searchableColumns = useMemo(
    () =>
      columns.filter(
        (column) =>
          column.searchable !== false &&
          (column.accessorKey !== undefined || typeof column.searchValue === 'function'),
      ),
    [columns],
  )

  const normalizedSearch = search.trim().toLowerCase()

  const processedRows = useMemo(() => {
    if (manual) return rows
    let result = rows
    if (normalizedSearch) {
      result = result.filter((row) =>
        searchableColumns.some((column) =>
          fuzzyMatch(getSearchText(row, column), normalizedSearch),
        ),
      )
    }
    filters.forEach((filter) => {
      const value = filterValues[filter.key]
      if (value === undefined || value === '') return
      result = result.filter((row) =>
        filter.predicate
          ? filter.predicate(row, value)
          : readFilterValue(row, filter.key, columns) === toText(value),
      )
    })
    return result
  }, [columns, filterValues, filters, manual, normalizedSearch, rows, searchableColumns])

  const effectiveTotal = manual ? (total ?? rows.length) : processedRows.length
  const totalPages = Math.max(1, Math.ceil(effectiveTotal / pageSize))
  const activePage = manual
    ? Math.min(Math.max(1, page), totalPages)
    : Math.min(currentPage, totalPages)

  const visibleRows = manual
    ? rows
    : processedRows.slice((activePage - 1) * pageSize, activePage * pageSize)

  useEffect(() => {
    if (!manual) setCurrentPage(1)
  }, [manual, normalizedSearch, filterValues])

  useEffect(() => {
    if (!manual && currentPage > totalPages) setCurrentPage(totalPages)
  }, [currentPage, manual, totalPages])

  const pageItems = buildPageItems(activePage, totalPages)

  const rowNumberMap = useMemo(() => {
    const map = new Map()
    visibleRows.forEach((row, index) => map.set(rowKey(row), index))
    return map
  }, [rowKey, visibleRows])

  const displayColumns = useMemo(() => {
    if (!showRowNumber) return visibleColumns
    const startIndex = (activePage - 1) * pageSize
    const rowNumberColumn = {
      id: '__row_number',
      header: '#',
      width: 64,
      align: 'center',
      pinned: 'start',
      cell: (item) => (
        <span className="text-foreground/50">
          {startIndex + (rowNumberMap.get(rowKey(item)) ?? 0) + 1}
        </span>
      ),
    }
    return [rowNumberColumn, ...visibleColumns]
  }, [activePage, pageSize, rowKey, rowNumberMap, showRowNumber, visibleColumns])

  const goToPage = (nextPage) => {
    const target = Math.min(Math.max(1, nextPage), totalPages)
    if (manual) onPageChange?.(target)
    else setCurrentPage(target)
  }

  const changePageSize = (nextSize) => {
    setPageSize(nextSize)
    if (manual) {
      onPageSizeChange?.(nextSize)
      onPageChange?.(1)
    } else {
      setCurrentPage(1)
    }
  }

  const changeFilter = (key, value) => {
    setFilterValues((previous) => ({ ...previous, [key]: value }))
  }

  const setPin = (id, side) => {
    setPins((previous) => ({ ...previous, [id]: side }))
  }

  const toggleSortable = (column) => {
    const next = !isSortable(column)
    setSortableOverrides((previous) => ({ ...previous, [column.id]: next }))
    if (!next && sortDescriptor?.column === column.id && onSortChange) {
      const fallback = columns.find((item) => item.id !== column.id && isSortable(item))
      if (fallback) onSortChange({ column: fallback.id, direction: 'descending' })
    }
  }

  const selectedCount = selectable
    ? selectedKeys === 'all'
      ? visibleRows.length
      : selectedKeys.size
    : 0

  const hasActiveFilters =
    !!search || filters.some((filter) => filterValues[filter.key] !== undefined)

  const isBusy = loading || refreshing

  return (
    <div className={`flex flex-col gap-4 ${className}`}>
      <div className="flex flex-wrap items-center gap-2">
        {searchable ? (
          <SearchField
            aria-label={searchPlaceholder ?? t('table.search')}
            className="w-full sm:w-64"
            value={search}
            onChange={setSearch}
          >
            <SearchField.Group>
              <SearchField.SearchIcon />
              <SearchField.Input placeholder={searchPlaceholder ?? t('table.search')} />
              <SearchField.ClearButton />
            </SearchField.Group>
          </SearchField>
        ) : null}

        {filters.map((filter) => {
          const selected = filterValues[filter.key]
          const selectedKey = selected === undefined ? ALL : String(selected)
          const selectedLabel = filter.options.find(
            (option) => String(option.value) === selectedKey,
          )?.label
          return (
            <Dropdown key={filter.key}>
              <Button size="sm" variant="secondary">
                <IconFilter className="size-4" />
                {filter.label}
                {selectedLabel ? <span className="text-foreground/50">· {selectedLabel}</span> : null}
              </Button>
              <Dropdown.Popover>
                <Dropdown.Menu
                  selectedKeys={new Set([selectedKey])}
                  selectionMode="single"
                  onSelectionChange={(keys) => {
                    const key = [...keys][0]
                    if (!key || key === ALL) {
                      changeFilter(filter.key, undefined)
                      return
                    }
                    const option = filter.options.find((item) => String(item.value) === key)
                    changeFilter(filter.key, option ? option.value : key)
                  }}
                >
                  <Dropdown.Item id={ALL} textValue={t('table.filterAll')}>
                    <Label>{t('table.filterAll')}</Label>
                    <Dropdown.ItemIndicator />
                  </Dropdown.Item>
                  {filter.options.map((option) => (
                    <Dropdown.Item
                      key={String(option.value)}
                      id={String(option.value)}
                      textValue={option.label}
                    >
                      <Label>{option.label}</Label>
                      <Dropdown.ItemIndicator />
                    </Dropdown.Item>
                  ))}
                </Dropdown.Menu>
              </Dropdown.Popover>
            </Dropdown>
          )
        })}

        {(onRefresh || enableColumnVisibility || enablePinning || enableSortingConfig) && (
          <div className="ml-auto flex items-center gap-1">
            {onRefresh ? (
              <Button isDisabled={refreshing} size="sm" variant="secondary" onPress={onRefresh}>
                <IconRefresh className={`size-4 ${refreshing ? 'animate-spin' : ''}`} />
                {t('table.refresh')}
              </Button>
            ) : null}

            {enablePinning ? (
              <Popover>
                <Popover.Trigger>
                  <Button size="sm" variant="secondary">
                    <IconPinLeft className="size-4" />
                    {t('table.pinColumns')}
                  </Button>
                </Popover.Trigger>
                <Popover.Content placement="bottom end">
                  <Popover.Dialog className="w-80 p-3">
                    <Popover.Heading className="mb-2 text-[0.65rem] uppercase tracking-[0.25em] text-foreground/50">
                      {t('table.pinColumns')}
                    </Popover.Heading>
                    <div className="flex max-h-80 flex-col gap-1 overflow-y-auto">
                      {columns.map((column) => {
                        const pinned = Object.prototype.hasOwnProperty.call(pins, column.id)
                          ? pins[column.id]
                          : column.pinned
                        return (
                          <div
                            key={column.id}
                            className="flex items-center justify-between gap-2 py-0.5"
                          >
                            <span className="min-w-0 truncate text-sm">
                              {getColumnLabel(column)}
                            </span>
                            <div className="flex shrink-0 items-center gap-1">
                              <Button
                                aria-label={t('table.pinLeft')}
                                size="sm"
                                title={t('table.pinLeft')}
                                variant={pinned === 'start' ? 'secondary' : 'ghost'}
                                onPress={() =>
                                  setPin(column.id, pinned === 'start' ? null : 'start')
                                }
                              >
                                <IconPinLeft className="size-4" />
                              </Button>
                              <Button
                                aria-label={t('table.pinNone')}
                                size="sm"
                                title={t('table.pinNone')}
                                variant={!pinned ? 'secondary' : 'ghost'}
                                onPress={() => setPin(column.id, null)}
                              >
                                <IconPinNone className="size-4" />
                              </Button>
                              <Button
                                aria-label={t('table.pinRight')}
                                size="sm"
                                title={t('table.pinRight')}
                                variant={pinned === 'end' ? 'secondary' : 'ghost'}
                                onPress={() =>
                                  setPin(column.id, pinned === 'end' ? null : 'end')
                                }
                              >
                                <IconPinRight className="size-4" />
                              </Button>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </Popover.Dialog>
                </Popover.Content>
              </Popover>
            ) : null}

            {enableSortingConfig ? (
              <Popover>
                <Popover.Trigger>
                  <Button size="sm" variant="secondary">
                    <IconSort className="size-4" />
                    {t('table.sortableColumns')}
                  </Button>
                </Popover.Trigger>
                <Popover.Content placement="bottom end">
                  <Popover.Dialog className="language-popover w-52 rounded-xl border border-separator p-1 shadow-xl">
                    {columns.map((column) => {
                      const sortable = isSortable(column)
                      return (
                        <button
                          key={column.id}
                          className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm text-foreground/70 transition-colors hover:bg-surface-secondary hover:text-foreground"
                          type="button"
                          onClick={() => toggleSortable(column)}
                        >
                          <span className="truncate">{getColumnLabel(column)}</span>
                          {sortable ? (
                            <IconCheck className="size-4 shrink-0 text-[var(--focus)]" />
                          ) : null}
                        </button>
                      )
                    })}
                  </Popover.Dialog>
                </Popover.Content>
              </Popover>
            ) : null}

            {enableColumnVisibility ? (
              <Popover>
                <Popover.Trigger>
                  <Button size="sm" variant="secondary">
                    <IconColumns className="size-4" />
                    {t('table.columns')}
                  </Button>
                </Popover.Trigger>
                <Popover.Content placement="bottom end">
                  <Popover.Dialog className="language-popover w-52 rounded-xl border border-separator p-1 shadow-xl">
                    {selectable ? (
                      <button
                        className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm text-foreground/70 transition-colors hover:bg-surface-secondary hover:text-foreground"
                        type="button"
                        onClick={() => {
                          const next = !showSelectionColumn
                          setShowSelectionColumn(next)
                          if (!next) setSelectedKeys(new Set())
                        }}
                      >
                        <span className="truncate">{t('table.selectionColumn')}</span>
                        {showSelectionColumn ? (
                          <IconCheck className="size-4 shrink-0 text-[var(--focus)]" />
                        ) : null}
                      </button>
                    ) : null}
                    {selectable ? <Separator className="my-1" /> : null}
                    {columns.map((column) => {
                      const isVisible = !hiddenKeys.includes(column.id)
                      const isLastVisible =
                        isVisible &&
                        columns.filter((item) => !hiddenKeys.includes(item.id)).length === 1
                      return (
                        <button
                          key={column.id}
                          className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm text-foreground/70 transition-colors hover:bg-surface-secondary hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
                          disabled={isLastVisible}
                          type="button"
                          onClick={() =>
                            setHiddenKeys((previous) =>
                              previous.includes(column.id)
                                ? previous.filter((item) => item !== column.id)
                                : [...previous, column.id],
                            )
                          }
                        >
                          <span className="truncate">{getColumnLabel(column)}</span>
                          {isVisible ? (
                            <IconCheck className="size-4 shrink-0 text-[var(--focus)]" />
                          ) : null}
                        </button>
                      )
                    })}
                  </Popover.Dialog>
                </Popover.Content>
              </Popover>
            ) : null}
          </div>
        )}
      </div>

      {hasActiveFilters ? (
        <div className="flex flex-wrap items-center gap-2">
          {search ? (
            <Chip size="sm" variant="secondary">
              <Chip.Label>{t('table.searchChip', { value: search })}</Chip.Label>
              <button
                aria-label={t('table.clearSearch')}
                className="ml-0.5 inline-flex items-center text-foreground/50 hover:text-foreground"
                onClick={() => setSearch('')}
              >
                ×
              </button>
            </Chip>
          ) : null}
          {filters.map((filter) => {
            const value = filterValues[filter.key]
            if (value === undefined) return null
            const label =
              filter.options.find((option) => String(option.value) === String(value))?.label ??
              value
            return (
              <Chip key={filter.key} size="sm" variant="secondary">
                <Chip.Label>
                  {filter.label}: {label}
                </Chip.Label>
                <button
                  aria-label={t('table.clearFilter')}
                  className="ml-0.5 inline-flex items-center text-foreground/50 hover:text-foreground"
                  onClick={() => changeFilter(filter.key, undefined)}
                >
                  ×
                </button>
              </Chip>
            )
          })}
          <Button
            size="sm"
            variant="ghost"
            onPress={() => {
              setSearch('')
              setFilterValues({})
            }}
          >
            {t('table.clearAll')}
          </Button>
        </div>
      ) : null}

      <div className="data-table relative">
        {isBusy && visibleRows.length > 0 ? (
          <div
            aria-busy="true"
            className="absolute inset-0 z-10 flex items-start justify-center rounded-xl bg-black/5 pt-24 backdrop-blur-[2px]"
          >
            <div
              className="flex items-center gap-2 rounded-full border border-separator bg-[var(--glass-pinned-surface)] px-4 py-2 text-sm text-foreground/70 shadow-lg"
              role="status"
            >
              <Spinner size="sm" />
              {t('table.loading')}
            </div>
          </div>
        ) : null}
      <DataGrid
        allowsColumnResize
        aria-label={ariaLabel ?? t('table.label')}
        columns={displayColumns}
        contentClassName={contentClassName}
        data={visibleRows}
        onSelectionChange={selectable ? setSelectedKeys : undefined}
        onSortChange={onSortChange}
        selectedKeys={selectable ? selectedKeys : undefined}
        selectionMode={selectable ? 'multiple' : undefined}
        showSelectionCheckboxes={selectable && showSelectionColumn}
        sortDescriptor={sortDescriptor}
        footer={
          <>
            <Pagination size="sm">
              <Pagination.Summary className="text-xs text-foreground/50">
                {t('table.total', { total: effectiveTotal })}
              </Pagination.Summary>
              <Pagination.Content>
                <Pagination.Item>
                  <Pagination.Previous
                    aria-label={t('table.previous')}
                    isDisabled={activePage <= 1}
                    onPress={() => goToPage(activePage - 1)}
                  >
                    <Pagination.PreviousIcon />
                  </Pagination.Previous>
                </Pagination.Item>
                {pageItems.map((item) =>
                  typeof item === 'number' ? (
                    <Pagination.Item key={item}>
                      <Pagination.Link isActive={item === activePage} onPress={() => goToPage(item)}>
                        {item}
                      </Pagination.Link>
                    </Pagination.Item>
                  ) : (
                    <Pagination.Item key={item}>
                      <Pagination.Ellipsis />
                    </Pagination.Item>
                  ),
                )}
                <Pagination.Item>
                  <Pagination.Next
                    aria-label={t('table.next')}
                    isDisabled={activePage >= totalPages}
                    onPress={() => goToPage(activePage + 1)}
                  >
                    <Pagination.NextIcon />
                  </Pagination.Next>
                </Pagination.Item>
              </Pagination.Content>
            </Pagination>

            <div className="flex items-center gap-3">
              <Select
                aria-label={t('table.pageSize')}
                className="w-28 text-sm"
                selectedKey={String(pageSize)}
                onSelectionChange={(key) => changePageSize(Number(key))}
              >
                <Select.Trigger className="h-8 text-sm">
                  <span className="text-foreground/50">{t('table.pageSize')}</span>
                  <Select.Value />
                  <Select.Indicator />
                </Select.Trigger>
                <Select.Popover>
                  <ListBox className="text-sm">
                    {pageSizeOptions.map((option) => (
                      <ListBox.Item key={option} id={String(option)} textValue={`${option}`}>
                        {option}
                      </ListBox.Item>
                    ))}
                  </ListBox>
                </Select.Popover>
              </Select>

              {selectable ? (
                <>
                  <Separator className="!h-4 self-center" orientation="vertical" />
                  <span className="text-foreground/50">
                    {t('table.selected', { count: selectedCount, total: effectiveTotal })}
                  </span>
                </>
              ) : null}

              <div className="flex gap-2">
                <Button
                  isDisabled={activePage <= 1}
                  size="sm"
                  variant="secondary"
                  onPress={() => goToPage(activePage - 1)}
                >
                  {t('table.previous')}
                </Button>
                <Button
                  isDisabled={activePage >= totalPages}
                  size="sm"
                  variant="secondary"
                  onPress={() => goToPage(activePage + 1)}
                >
                  {t('table.next')}
                </Button>
              </div>
            </div>
          </>
        }
        footerClassName="justify-between whitespace-nowrap text-xs"
        getRowId={rowKey}
        renderEmptyState={() => (
          <div className="flex flex-col items-center justify-center gap-2 py-12 text-sm text-foreground/50">
            {loading ? <Spinner size="sm" /> : null}
            <span>{loading ? t('table.loading') : emptyContent ?? t('table.empty')}</span>
          </div>
        )}
        scrollContainerClassName={scrollContainerClassName}
        variant={variant}
      />
      </div>
    </div>
  )
}
