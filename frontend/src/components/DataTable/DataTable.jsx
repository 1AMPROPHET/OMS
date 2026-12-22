import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  Button,
  Chip,
  Dropdown,
  Input,
  Label,
  ListBox,
  Pagination,
  Popover,
  SearchField,
  Select,
  Separator,
} from '@heroui/react'
import { DataGrid } from '@heroui-pro/react/data-grid'
import { useTranslation } from 'react-i18next'
import IconColumns from '~icons/solar/columns-3-linear'
import IconCheck from '~icons/solar/check-circle-bold'
import IconFilter from '~icons/solar/filter-linear'
import IconSearch from '~icons/solar/magnifer-linear'
import IconChevronDown from '~icons/solar/alt-arrow-down-linear'
import IconChevronRight from '~icons/solar/alt-arrow-right-linear'
import IconPinLeft from '~icons/solar/alt-arrow-left-linear'
import IconPinNone from '~icons/solar/close-circle-linear'
import IconPinRight from '~icons/solar/alt-arrow-right-linear'
import IconRefresh from '~icons/solar/refresh-linear'
import Loading from '../Loading/Loading'

const ALL = '__all__'

// 空数据图标：打开的空盒子
function EmptyBoxIcon({ className }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="M12 22v-9m3.17-10.79a1.67 1.67 0 0 1 1.63 0L21 4.57a1.93 1.93 0 0 1 0 3.36L8.82 14.79a1.66 1.66 0 0 1-1.64 0L3 12.43a1.93 1.93 0 0 1 0-3.36z" />
      <path d="M20 13v3.87a2.06 2.06 0 0 1-1.11 1.83l-6 3.08a1.93 1.93 0 0 1-1.78 0l-6-3.08A2.06 2.06 0 0 1 4 16.87V13" />
      <path d="M21 12.43a1.93 1.93 0 0 0 0-3.36L8.83 2.2a1.64 1.64 0 0 0-1.63 0L3 4.57a1.93 1.93 0 0 0 0 3.36l12.18 6.86a1.64 1.64 0 0 0 1.63 0z" />
    </svg>
  )
}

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

// 筛选标签文案：按值筛选显示「属于：值1 值2」，条件筛选按 并且/或者 连接
function describeColumnFilter(t, column, filter) {
  const label = getColumnLabel(column)
  const format = (value) =>
    value ? (column.filterValueLabel?.(value) ?? value) : t('table.blankValue')
  if (filter.mode === 'values') {
    const values = (filter.values ?? []).map(format)
    return `${label} ${t('table.operators.in')}：${values.join(' ')}`
  }
  const logic = filter.logic === 'or' ? t('table.filterLogic.or') : t('table.filterLogic.and')
  const parts = (filter.conditions ?? []).map(
    (condition) => `${t(`table.operators.${condition.operator}`)} ${condition.value}`,
  )
  return `${label} ${parts.join(` ${logic} `)}`
}

const TEXT_FILTER_OPERATORS = ['contains', 'equals', 'startsWith', 'endsWith']
// 与飞书一致：等于、不等于、大于、大于等于、小于、小于等于
const NUMBER_FILTER_OPERATORS = ['eq', 'ne', 'gt', 'ge', 'lt', 'le']
const FILTER_TABS = ['values', 'condition']
const CONDITION_TYPES = ['number', 'text']
const FILTER_LOGIC = ['and', 'or']
const EMPTY_CONDITION = { type: '', operator: 'contains', value: '' }

// 按空格拆分为多个关键字
function splitFilterTokens(value) {
  return toText(value)
    .split(/\s+/)
    .filter(Boolean)
}

// 单个条件匹配：文本按空白拆成多个关键字（命中其一即可），数字按比较运算
function matchCondition(text, condition) {
  const tokens = splitFilterTokens(condition.value)
  if (tokens.length === 0) return true
  if (condition.type === 'number') {
    const source = Number.parseFloat(toText(text).replace(/[^\d.-]/g, ''))
    const target = Number.parseFloat(tokens[0])
    if (Number.isNaN(source) || Number.isNaN(target)) return false
    if (condition.operator === 'ne') return source !== target
    if (condition.operator === 'gt') return source > target
    if (condition.operator === 'ge') return source >= target
    if (condition.operator === 'lt') return source < target
    if (condition.operator === 'le') return source <= target
    return source === target
  }
  const source = toText(text).toLowerCase()
  return tokens.some((token) => {
    const target = token.toLowerCase()
    if (condition.operator === 'equals') return source === target
    if (condition.operator === 'startsWith') return source.startsWith(target)
    if (condition.operator === 'endsWith') return source.endsWith(target)
    return source.includes(target)
  })
}

// 与飞书表格一致的列筛选：按值多选命中其一即可；条件筛选按 并且/或者 组合两个条件
function matchColumnFilter(text, filter) {
  if (filter.mode === 'values') {
    const source = toText(text).toLowerCase()
    return filter.values.some((value) => toText(value).toLowerCase() === source)
  }
  const conditions = filter.conditions ?? []
  if (conditions.length === 0) return true
  if (filter.logic === 'or') {
    return conditions.some((condition) => matchCondition(text, condition))
  }
  return conditions.every((condition) => matchCondition(text, condition))
}

// 汇总已设置的列筛选（去掉空值），供本地过滤与手动请求复用
function buildColumnFilters(filters) {
  const result = {}
  Object.entries(filters).forEach(([key, filter]) => {
    if (filter?.mode === 'values') {
      const values = (filter.values ?? []).map((item) => toText(item))
      if (values.length === 0) return
      result[key] = {
        mode: 'values',
        type: 'text',
        operator: 'in',
        values,
        value: values.join(' '),
      }
      return
    }
    const conditions = (filter?.conditions ?? [])
      .map((condition) => ({
        type: condition.type === 'number' ? 'number' : 'text',
        operator: condition.operator ?? 'contains',
        value: toText(condition.value).trim(),
      }))
      .filter((condition) => !!condition.value)
    if (conditions.length === 0) return
    result[key] = {
      mode: 'condition',
      logic: filter.logic === 'or' ? 'or' : 'and',
      conditions,
    }
  })
  return result
}

// 表头筛选：按文本 / 按条件两个 Tab，点击「确定」后才应用
function FilterValueRow({ checked, count, label, onToggle }) {
  return (
    <button
      className="flex w-full items-center gap-2 rounded px-1 py-1.5 text-start text-sm transition-colors hover:bg-surface-secondary"
      type="button"
      onClick={onToggle}
    >
      <span
        className={`flex size-4 shrink-0 items-center justify-center rounded-[4px] border text-[10px] leading-none transition-colors ${
          checked ? 'border-[var(--focus)] bg-[var(--focus)] text-white' : 'border-separator'
        }`}
      >
        {checked ? '✓' : null}
      </span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
      <span className="shrink-0 text-xs text-foreground/40">{count}</span>
    </button>
  )
}

// 条件筛选的单个条件：飞书式「类型 → 运算符」级联下拉 + 值输入
function FilterConditionField({ ariaLabel, condition, onChange }) {
  const { t } = useTranslation()
  const [menuOpen, setMenuOpen] = useState(false)
  const [submenuType, setSubmenuType] = useState(null)

  const operatorsOf = (type) =>
    type === 'number' ? NUMBER_FILTER_OPERATORS : TEXT_FILTER_OPERATORS

  const closeMenu = () => {
    setMenuOpen(false)
    setSubmenuType(null)
  }

  const chooseType = (type) => {
    closeMenu()
    if (!type) {
      onChange({ type: '', operator: 'contains', value: '' })
      return
    }
    onChange({ ...condition, type, operator: type === 'number' ? 'eq' : 'contains' })
  }

  const chooseOperator = (type, operator) => {
    closeMenu()
    onChange({ ...condition, type, operator })
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="relative">
        <button
          aria-label={ariaLabel}
          className="flex h-9 w-full items-center justify-between rounded-md border border-separator px-3 text-sm transition-colors hover:bg-surface-secondary"
          type="button"
          onClick={() => (menuOpen ? closeMenu() : setMenuOpen(true))}
        >
          <span className={condition.type ? '' : 'text-foreground/40'}>
            {condition.type
              ? t(`table.operators.${condition.operator}`)
              : t('table.filterNone')}
          </span>
          <IconChevronDown className="size-3.5 shrink-0 text-foreground/40" />
        </button>
        {menuOpen ? (
          <div className="filter-menu absolute inset-x-0 top-full z-20 mt-1 rounded-md border border-separator py-1 shadow-lg">
            <button
              className="flex w-full items-center px-3 py-1.5 text-start text-sm text-foreground/40 transition-colors hover:bg-surface-secondary"
              type="button"
              onClick={() => chooseType('')}
            >
              {t('table.filterNone')}
            </button>
            {CONDITION_TYPES.map((type) => (
              <div key={type} className="relative" onMouseEnter={() => setSubmenuType(type)}>
                <button
                  className="flex w-full items-center justify-between px-3 py-1.5 text-start text-sm transition-colors hover:bg-surface-secondary"
                  type="button"
                  onClick={() => setSubmenuType(type)}
                >
                  <span>{t(`table.filterTypes.${type}`)}</span>
                  <IconChevronRight className="size-3.5 shrink-0 text-foreground/40" />
                </button>
                {submenuType === type ? (
                  <div className="filter-menu absolute start-full top-0 z-30 ms-1 w-36 rounded-md border border-separator py-1 shadow-lg">
                    {operatorsOf(type).map((operator) => (
                      <button
                        key={operator}
                        className="flex w-full items-center px-3 py-1.5 text-start text-sm transition-colors hover:bg-surface-secondary"
                        type="button"
                        onClick={() => chooseOperator(type, operator)}
                      >
                        {t(`table.operators.${operator}`)}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        ) : null}
      </div>
      {condition.type ? (
        <Input
          aria-label={ariaLabel}
          fullWidth
          value={condition.value}
          onChange={(event) => onChange({ ...condition, value: event.target.value })}
        />
      ) : null}
    </div>
  )
}

function ColumnFilterControl({
  label,
  filter,
  formatValue,
  sortDirection,
  onApply,
  onClear,
  onLoadValues,
  onSort,
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [draftMode, setDraftMode] = useState('values')
  const [valueKeyword, setValueKeyword] = useState('')
  const [values, setValues] = useState([])
  const [selectedValues, setSelectedValues] = useState([])
  const [draftConditions, setDraftConditions] = useState([
    { ...EMPTY_CONDITION },
    { ...EMPTY_CONDITION },
  ])
  const [draftLogic, setDraftLogic] = useState('and')

  const loadValuesRef = useRef(onLoadValues)
  useEffect(() => {
    loadValuesRef.current = onLoadValues
  })

  // 打开弹层时用已生效的筛选回填草稿
  useEffect(() => {
    if (!open) return
    setValueKeyword('')
    if (filter?.mode === 'values') {
      setDraftMode('values')
      setSelectedValues(filter.values ?? [])
    } else if (filter?.mode === 'condition') {
      const conditions = filter.conditions ?? []
      setDraftMode('condition')
      setDraftLogic(filter.logic === 'or' ? 'or' : 'and')
      setDraftConditions([
        conditions[0] ? { ...conditions[0] } : { ...EMPTY_CONDITION },
        conditions[1] ? { ...conditions[1] } : { ...EMPTY_CONDITION },
      ])
    } else {
      setDraftMode('values')
      setSelectedValues([])
      setDraftLogic('and')
      setDraftConditions([{ ...EMPTY_CONDITION }, { ...EMPTY_CONDITION }])
    }
  }, [open, filter])

  // 按值筛选需要该列去重后的值与出现次数
  useEffect(() => {
    if (!open || draftMode !== 'values') return undefined
    const load = loadValuesRef.current
    if (!load) return undefined
    let active = true
    load()
      .then((list) => {
        if (active) setValues(Array.isArray(list) ? list : [])
      })
      .catch(() => {
        if (active) setValues([])
      })
    return () => {
      active = false
    }
  }, [draftMode, open])

  const valueRows = useMemo(
    () =>
      (values ?? []).map((item) => ({
        value: toText(item?.value ?? item?.VALUE),
        count: Number(item?.total ?? item?.count ?? 0),
      })),
    [values],
  )

  const valueTokens = splitFilterTokens(valueKeyword).map((token) => token.toLowerCase())
  const visibleRows = valueRows.filter(
    (row) =>
      valueTokens.length === 0 ||
      valueTokens.some((token) => row.value.toLowerCase().includes(token)),
  )
  const allCount = visibleRows.reduce((total, row) => total + row.count, 0)
  const allSelected =
    visibleRows.length > 0 && visibleRows.every((row) => selectedValues.includes(row.value))

  const toggleAll = () => {
    if (allSelected) {
      setSelectedValues((prev) =>
        prev.filter((value) => !visibleRows.some((row) => row.value === value)),
      )
      return
    }
    setSelectedValues((prev) => [...new Set([...prev, ...visibleRows.map((row) => row.value)])])
  }

  const toggleValue = (value) => {
    setSelectedValues((prev) =>
      prev.includes(value) ? prev.filter((item) => item !== value) : [...prev, value],
    )
  }

  const hasFilter =
    filter?.mode === 'values'
      ? (filter.values ?? []).length > 0
      : (filter?.conditions ?? []).length > 0

  const apply = () => {
    if (draftMode === 'values') {
      if (selectedValues.length === 0) onClear()
      else onApply({ mode: 'values', values: selectedValues })
      setOpen(false)
      return
    }
    const conditions = draftConditions
      .filter((condition) => condition.type && toText(condition.value).trim())
      .map((condition) => ({
        type: condition.type,
        operator: condition.operator,
        value: toText(condition.value).trim(),
      }))
    if (conditions.length === 0) onClear()
    else
      onApply({
        mode: 'condition',
        logic: conditions.length > 1 ? draftLogic : 'and',
        conditions,
      })
    setOpen(false)
  }

  const clear = () => {
    onClear()
    setOpen(false)
  }

  const sort = (direction) => {
    onSort?.(direction)
    setOpen(false)
  }

  return (
    <Popover isOpen={open} onOpenChange={setOpen}>
      <Popover.Trigger>
        <Button
          aria-label={`${t('table.columnFilter')}: ${label}`}
          className="size-5 min-w-5 shrink-0"
          isIconOnly
          size="sm"
          variant={hasFilter ? 'secondary' : 'ghost'}
        >
          <IconFilter className="size-3.5" />
        </Button>
      </Popover.Trigger>
      <Popover.Content className="filter-popover rounded-xl" placement="bottom start">
        <Popover.Dialog className="flex w-80 flex-col rounded-xl p-3">
          <div className="grid grid-cols-2 overflow-hidden rounded-md border border-separator">
            <button
              className={`h-9 text-sm transition-colors hover:bg-surface-secondary ${
                sortDirection === 'ascending' ? 'text-[var(--focus)]' : 'text-foreground/80'
              }`}
              type="button"
              onClick={() => sort('ascending')}
            >
              {t('table.sortAscending')}
            </button>
            <button
              className={`h-9 border-s border-separator text-sm transition-colors hover:bg-surface-secondary ${
                sortDirection === 'descending' ? 'text-[var(--focus)]' : 'text-foreground/80'
              }`}
              type="button"
              onClick={() => sort('descending')}
            >
              {t('table.sortDescending')}
            </button>
          </div>
          <div className="flex items-center" role="tablist">
            {FILTER_TABS.map((key) => (
              <button
                key={key}
                aria-selected={draftMode === key}
                className={`flex-1 border-b-2 pb-2 pt-3 text-sm transition-colors ${
                  draftMode === key
                    ? 'border-[var(--focus)] text-[var(--focus)]'
                    : 'border-transparent text-foreground/70 hover:text-foreground'
                }`}
                role="tab"
                type="button"
                onClick={() => setDraftMode(key)}
              >
                {t(`table.filterTabs.${key}`)}
              </button>
            ))}
          </div>
          {draftMode === 'values' ? (
            <div className="mt-2">
              <div className="relative">
                <IconSearch className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-foreground/40" />
                <Input
                  aria-label={t('table.filterValueSearch')}
                  className="ps-8"
                  fullWidth
                  placeholder={t('table.filterValueSearchPlaceholder')}
                  value={valueKeyword}
                  onChange={(event) => setValueKeyword(event.target.value)}
                />
              </div>
              <div className="mt-1 max-h-56 overflow-y-auto">
                <FilterValueRow
                  checked={allSelected}
                  count={allCount}
                  label={t('table.selectAll')}
                  onToggle={toggleAll}
                />
                {visibleRows.map((row) => (
                  <FilterValueRow
                    key={row.value || '__blank__'}
                    checked={selectedValues.includes(row.value)}
                    count={row.count}
                    label={
                      row.value
                        ? formatValue?.(row.value) ?? row.value
                        : t('table.blankValue')
                    }
                    onToggle={() => toggleValue(row.value)}
                  />
                ))}
              </div>
            </div>
          ) : (
            <div className="mt-2 flex flex-col gap-2">
              <FilterConditionField
                ariaLabel={label}
                condition={draftConditions[0]}
                onChange={(next) => setDraftConditions((prev) => [next, prev[1]])}
              />
              <div className="flex items-center justify-center gap-6 py-0.5 text-sm">
                {FILTER_LOGIC.map((logic) => {
                  const active = draftLogic === logic
                  return (
                    <button
                      key={logic}
                      aria-checked={active}
                      className="flex items-center gap-2 text-foreground/80"
                      role="radio"
                      type="button"
                      onClick={() => setDraftLogic(logic)}
                    >
                      <span
                        className={`flex size-4 shrink-0 items-center justify-center rounded-full border transition-colors ${
                          active
                            ? 'border-[var(--focus)] bg-[var(--focus)]'
                            : 'border-foreground/30'
                        }`}
                      >
                        {active ? <span className="size-1.5 rounded-full bg-white" /> : null}
                      </span>
                      {t(`table.filterLogic.${logic}`)}
                    </button>
                  )
                })}
              </div>
              <FilterConditionField
                ariaLabel={label}
                condition={draftConditions[1]}
                onChange={(next) => setDraftConditions((prev) => [prev[0], next])}
              />
            </div>
          )}
          <div className="mt-3 flex items-center justify-between gap-2 border-t border-separator pt-2">
            <Button
              className="button--text rounded-md"
              isDisabled={!hasFilter}
              size="sm"
              onPress={clear}
            >
              {t('table.clearFilter')}
            </Button>
            <Button
              className="button--text button--text-accent rounded-md"
              size="sm"
              onPress={apply}
            >
              {t('table.confirmFilter')}
            </Button>
          </div>
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  )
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
  virtualRowHeight = 61,
  virtualHeadingHeight = 36,
  manual = false,
  page = 1,
  total,
  onPageChange,
  onPageSizeChange,
  onPaginationChange,
  onSearchChange,
  onFilterChange,
  enableHeaderFilters = true,
  onColumnFiltersChange,
  onLoadColumnValues,
  enableColumnVisibility = true,
  enablePinning = true,
  initialHiddenColumns = [],
  onRefresh,
  refreshing = false,
  selectable = false,
  sortDescriptor,
  onSortChange,
  defaultSortDescriptor,
  showRowNumber = true,
  variant,
  contentClassName,
  scrollContainerClassName,
  toolbarActions,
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
  // 分页开关：关闭后不分页，使用虚拟滚动或全部加载
  const [paginated, setPaginated] = useState(true)
  // 虚拟滚动开关：不分页时控制只渲染可视区域行或全部加载
  const [virtualScroll, setVirtualScroll] = useState(true)
  // 切换虚拟滚动 / 全部加载时的渲染 loading 状态
  const [virtualSwitching, setVirtualSwitching] = useState(false)
  const pendingVirtualToggleRef = useRef(false)
  // 切换分页 / 不分页时的 loading 状态
  const [paginationSwitching, setPaginationSwitching] = useState(false)
  const pendingPaginationToggleRef = useRef(false)
  // 虚拟滚动：当前渲染的行区间
  const [virtualRange, setVirtualRange] = useState({ start: 0, end: 60 })
  // 表头筛选开关：关闭时不渲染表头筛选控件，并清空已设置的列筛选
  const [headerFiltersEnabled, setHeaderFiltersEnabled] = useState(false)
  // 表头筛选：{ [列id]: { mode, type, operator, value } }，点击确定后才写入
  const [columnFilters, setColumnFilters] = useState({})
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
  const tableRef = useRef(null)

  const callbacksRef = useRef({ onSearchChange, onFilterChange, onColumnFiltersChange })
  useEffect(() => {
    callbacksRef.current = { onSearchChange, onFilterChange, onColumnFiltersChange }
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

  // 已生效的列筛选（本地过滤与手动请求共用）
  const appliedColumnFilters = useMemo(() => buildColumnFilters(columnFilters), [columnFilters])

  const visibleColumns = useMemo(() => {
    const visible = columns
      .filter((column) => !hiddenKeys.includes(column.id))
      .map((column) => ({
        ...column,
        pinned: Object.prototype.hasOwnProperty.call(pins, column.id)
          ? pins[column.id]
          : column.pinned,
        // 排序统一由表头筛选弹层触发，列头不再支持点击排序
        allowsSorting: false,
        align: normalizeAlign(column.align),
      }))
    const start = visible.filter((column) => column.pinned === 'start')
    const middle = visible.filter(
      (column) => column.pinned !== 'start' && column.pinned !== 'end',
    )
    const end = visible.filter((column) => column.pinned === 'end')
    return [...start, ...middle, ...end]
  }, [columns, hiddenKeys, pins])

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
    // 表头筛选为本地模式时，按列配置的匹配方式（包含/等于/开头/结尾）过滤
    Object.entries(appliedColumnFilters).forEach(([id, filter]) => {
      const column = columns.find((candidate) => candidate.id === id)
      if (!column) return
      result = result.filter((row) => matchColumnFilter(getSearchText(row, column), filter))
    })
    return result
  }, [
    appliedColumnFilters,
    columns,
    filterValues,
    filters,
    manual,
    normalizedSearch,
    rows,
    searchableColumns,
  ])

  const effectiveTotal = manual ? (total ?? rows.length) : processedRows.length
  const totalPages = Math.max(1, Math.ceil(effectiveTotal / pageSize))
  const activePage = manual
    ? Math.min(Math.max(1, page), totalPages)
    : Math.min(currentPage, totalPages)

  const visibleRows = manual
    ? rows
    : paginated
      ? processedRows.slice((activePage - 1) * pageSize, activePage * pageSize)
      : processedRows

  useEffect(() => {
    if (!manual) setCurrentPage(1)
  }, [appliedColumnFilters, manual, normalizedSearch, filterValues])

  useEffect(() => {
    if (!manual && currentPage > totalPages) setCurrentPage(totalPages)
  }, [currentPage, manual, totalPages])

  const pageItems = buildPageItems(activePage, totalPages)

  const rowNumberMap = useMemo(() => {
    const map = new Map()
    visibleRows.forEach((row, index) => map.set(rowKey(row), index))
    return map
  }, [rowKey, visibleRows])

  // 表头筛选依赖列上可取值（accessorKey 或 searchValue），可通过 filterable: false 关闭
  const supportsColumnFilter = (column) =>
    enableHeaderFilters &&
    headerFiltersEnabled &&
    column.filterable !== false &&
    (column.accessorKey !== undefined || typeof column.searchValue === 'function')

  const hasFilterableColumn =
    enableHeaderFilters &&
    columns.some(
      (column) =>
        column.filterable !== false &&
        (column.accessorKey !== undefined || typeof column.searchValue === 'function'),
    )

  // 统一的提交出口：更新本地状态，并通知外部发起带参请求
  const commitColumnFilters = (next) => {
    setColumnFilters(next)
    if (manual) callbacksRef.current.onColumnFiltersChange?.(buildColumnFilters(next))
  }

  // 应用某一列的筛选（空值视为清除该列）
  const applyColumnFilter = (id, filter) => {
    const next = { ...columnFilters }
    const active =
      filter?.mode === 'values'
        ? (filter.values ?? []).length > 0
        : (filter?.conditions ?? []).length > 0
    if (active) next[id] = filter
    else delete next[id]
    commitColumnFilters(next)
  }

  const clearAllColumnFilters = () => commitColumnFilters({})

  // 取消筛选时回到默认排序，保证重新请求的数据不带任何筛选与排序条件
  const resetSort = () => {
    if (defaultSortDescriptor) onSortChange?.(defaultSortDescriptor)
  }

  // 清除全部：搜索、列筛选、排序一起重置，触发一次全新请求
  const resetAllFilters = () => {
    setSearch('')
    setFilterValues({})
    clearAllColumnFilters()
    resetSort()
  }

  // 关闭筛选时立即清空列筛选与排序，并通知外部恢复默认数据
  const toggleHeaderFilters = () => {
    const next = !headerFiltersEnabled
    setHeaderFiltersEnabled(next)
    if (next) return
    clearAllColumnFilters()
    resetSort()
  }

  const displayColumns = useMemo(() => {
    const spacerHostId = showRowNumber ? '__row_number' : visibleColumns[0]?.id
    const renderCell = (column) => (item, col) => {
      if (item?.__virtualSpacer) {
        return column.id === spacerHostId ? (
          <div className="virtual-spacer" style={{ height: item.height }} />
        ) : null
      }
      const text = column.tooltipText
        ? toText(column.tooltipText(item))
        : toText(item?.[column.accessorKey ?? column.id])
      if (column.cell) {
        return (
          <span className="table-cell-content" data-tooltip-text={text || undefined}>
            {column.cell(item, col)}
          </span>
        )
      }
      return (
        <span className="table-cell-content" data-tooltip-text={text || undefined}>
          {text}
        </span>
      )
    }
    const filteredColumns = visibleColumns.map((column) => {
      const base = { ...column, cell: renderCell(column) }
      if (!supportsColumnFilter(column)) return base
      const label = getColumnLabel(column)
      const renderHeader = typeof column.header === 'function' ? column.header : () => column.header
      const filter = appliedColumnFilters[column.id]
      return {
        ...base,
        header: (info) => (
          <>
            <span className="block truncate pe-9">{renderHeader(info)}</span>
            <span className="absolute end-3 top-1/2 -translate-y-1/2">
              <ColumnFilterControl
                filter={filter}
                formatValue={column.filterValueLabel}
                label={label}
                onApply={(nextFilter) => applyColumnFilter(column.id, nextFilter)}
                onClear={() => applyColumnFilter(column.id, null)}
                onLoadValues={onLoadColumnValues ? () => onLoadColumnValues(column.id) : undefined}
                onSort={
                  onSortChange ? (direction) => onSortChange({ column: column.id, direction }) : undefined
                }
                sortDirection={
                  sortDescriptor?.column === column.id ? sortDescriptor.direction : undefined
                }
              />
            </span>
          </>
        ),
      }
    })
    if (!showRowNumber) return filteredColumns
    const startIndex = paginated ? (activePage - 1) * pageSize : 0
    const rowNumberColumn = {
      id: '__row_number',
      header: '#',
      width: 75,
      minWidth: 75,
      align: 'center',
      pinned: 'start',
      cell: (item) => {
        if (item?.__virtualSpacer) {
          return <div className="virtual-spacer" style={{ height: item.height }} />
        }
        return (
          <span className="text-foreground/50">
            {startIndex + (rowNumberMap.get(rowKey(item)) ?? 0) + 1}
          </span>
        )
      },
    }
    return [rowNumberColumn, ...filteredColumns]
  }, [
    activePage,
    appliedColumnFilters,
    columnFilters,
    enableHeaderFilters,
    headerFiltersEnabled,
    onLoadColumnValues,
    onSortChange,
    pageSize,
    paginated,
    rowKey,
    rowNumberMap,
    showRowNumber,
    sortDescriptor,
    visibleColumns,
  ])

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

  // 切换分页 / 不分页：先展示 loading，等待绘制一帧后再切换并请求数据
  const togglePagination = () => {
    if (paginationSwitching || pendingPaginationToggleRef.current) return
    const next = !paginated
    pendingPaginationToggleRef.current = true
    setPaginationSwitching(true)
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        pendingPaginationToggleRef.current = false
        setPaginated(next)
        onPaginationChange?.(next)
      })
    })
  }

  // 切换虚拟滚动 / 全部加载（仅不分页时生效）
  // 先显示 loading 并等待浏览器绘制一帧，再执行全量渲染，避免切换时卡顿无反馈
  const toggleVirtualScroll = () => {
    if (virtualSwitching || pendingVirtualToggleRef.current) return
    pendingVirtualToggleRef.current = true
    setVirtualSwitching(true)
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        pendingVirtualToggleRef.current = false
        setVirtualScroll((value) => !value)
      })
    })
  }

  const setPin = (id, side) => {
    setPins((previous) => ({ ...previous, [id]: side }))
  }

  const selectedCount = selectable
    ? selectedKeys === 'all'
      ? visibleRows.length
      : selectedKeys.size
    : 0

  const activeColumnFilters = columns
    .map((column) => ({ column, filter: appliedColumnFilters[column.id] }))
    .filter((item) => item.filter)

  const hasActiveFilters =
    !!search ||
    filters.some((filter) => filterValues[filter.key] !== undefined) ||
    activeColumnFilters.length > 0

  // 不分页且开启虚拟滚动时只渲染可视区域附近的行，配合上下占位行实现虚拟滚动；
  // 使用原生表格结构，列固定与表头吸顶继续由 sticky 处理，避免抖动与重叠。
  useEffect(() => {
    if (paginated || !virtualScroll) return undefined
    const scroller = tableRef.current?.querySelector('.table__scroll-container')
    if (!scroller) return undefined
    const overscan = 4
    const measure = () => {
      const totalRows = visibleRows.length
      const firstVisible = Math.floor(
        Math.max(0, scroller.scrollTop - virtualHeadingHeight) / virtualRowHeight,
      )
      const start = Math.max(0, Math.min(firstVisible - overscan, Math.max(0, totalRows - 1)))
      const visibleCount = Math.ceil(scroller.clientHeight / virtualRowHeight) + overscan * 2
      const end = Math.min(totalRows, start + visibleCount)
      setVirtualRange((previous) =>
        previous.start === start && previous.end === end ? previous : { start, end },
      )
    }
    let frame = null
    const onScroll = () => {
      if (frame !== null) return
      frame = requestAnimationFrame(() => {
        frame = null
        measure()
      })
    }
    measure()
    scroller.addEventListener('scroll', onScroll, { passive: true })
    const observer = new ResizeObserver(measure)
    observer.observe(scroller)
    return () => {
      if (frame !== null) cancelAnimationFrame(frame)
      scroller.removeEventListener('scroll', onScroll)
      observer.disconnect()
    }
  }, [paginated, virtualHeadingHeight, virtualRowHeight, virtualScroll, visibleRows.length])

  const rangeStart = Math.min(virtualRange.start, visibleRows.length)
  const rangeEnd = Math.min(Math.max(virtualRange.end, rangeStart), visibleRows.length)
  const renderedRows = useMemo(() => {
    if (paginated || !virtualScroll) return visibleRows
    const result = []
    if (rangeStart > 0) {
      result.push({
        __virtualSpacer: true,
        id: '__virtual_top_spacer',
        height: rangeStart * virtualRowHeight,
      })
    }
    result.push(...visibleRows.slice(rangeStart, rangeEnd))
    if (rangeEnd < visibleRows.length) {
      result.push({
        __virtualSpacer: true,
        id: '__virtual_bottom_spacer',
        height: (visibleRows.length - rangeEnd) * virtualRowHeight,
      })
    }
    return result
  }, [paginated, rangeEnd, rangeStart, virtualRowHeight, virtualScroll, visibleRows])
  const spacerKeys = renderedRows
    .filter((item) => item?.__virtualSpacer)
    .map((item) => item.id)

  // 虚拟滚动模式切换渲染完成并绘制后，关闭 loading（保留最短展示时间）
  useEffect(() => {
    if (!virtualSwitching || pendingVirtualToggleRef.current) return undefined
    let timer = null
    const frame = requestAnimationFrame(() => {
      timer = window.setTimeout(() => setVirtualSwitching(false), 120)
    })
    return () => {
      cancelAnimationFrame(frame)
      if (timer !== null) window.clearTimeout(timer)
    }
  }, [renderedRows, virtualSwitching])

  // 分页切换：等待数据请求结束（loading/refreshing 结束）并完成渲染后再关闭 loading
  useEffect(() => {
    if (!paginationSwitching || pendingPaginationToggleRef.current) return undefined
    if (loading || refreshing) return undefined
    let timer = null
    const frame = requestAnimationFrame(() => {
      timer = window.setTimeout(() => setPaginationSwitching(false), 120)
    })
    return () => {
      cancelAnimationFrame(frame)
      if (timer !== null) window.clearTimeout(timer)
    }
  }, [loading, paginated, paginationSwitching, refreshing, visibleRows])

  // 单元格文字省略时的悬浮提示（表格内单例，避免为每个单元格创建 Tooltip）
  const [cellTooltip, setCellTooltip] = useState(null)

  const handleTableMouseOver = (event) => {
    const target =
      event.target instanceof Element ? event.target.closest('[data-tooltip-text]') : null
    if (!target) {
      setCellTooltip(null)
      return
    }
    const text = target.getAttribute('data-tooltip-text')
    if (!text || target.scrollWidth <= target.clientWidth + 1) {
      setCellTooltip(null)
      return
    }
    const rect = target.getBoundingClientRect()
    const maxWidth = 320
    const placeAbove = rect.bottom + 80 > window.innerHeight
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - maxWidth - 8))
    setCellTooltip({
      text,
      left,
      top: placeAbove ? rect.top - 8 : rect.bottom + 8,
      above: placeAbove,
    })
  }

  const handleTableMouseOut = (event) => {
    const target =
      event.target instanceof Element ? event.target.closest('[data-tooltip-text]') : null
    if (!target) return
    const related = event.relatedTarget
    if (related instanceof Node && target.contains(related)) return
    setCellTooltip(null)
  }

  useEffect(() => {
    if (!cellTooltip) return undefined
    const hide = () => setCellTooltip(null)
    window.addEventListener('scroll', hide, true)
    window.addEventListener('resize', hide)
    return () => {
      window.removeEventListener('scroll', hide, true)
      window.removeEventListener('resize', hide)
    }
  }, [cellTooltip])

  // 调用接口期间（首次加载、刷新、筛选、排序、翻页等）表格显示 loading 遮罩
  const isBusy = loading || refreshing

  return (
    <div className={`flex min-h-0 flex-1 flex-col gap-4 ${className}`}>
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

        {toolbarActions}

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

        {(hasFilterableColumn ||
          onRefresh ||
          enableColumnVisibility ||
          enablePinning) && (
          <div className="ml-auto flex items-center gap-1">
            <Button
              aria-pressed={paginated}
              isDisabled={paginationSwitching}
              size="sm"
              variant={paginated ? 'primary' : 'secondary'}
              onPress={togglePagination}
            >
              {t('table.pagination')}
            </Button>

            <Button
              aria-pressed={virtualScroll}
              isDisabled={paginated || virtualSwitching}
              size="sm"
              title={paginated ? t('table.virtualScrollDisabled') : undefined}
              variant={virtualScroll ? 'primary' : 'secondary'}
              onPress={toggleVirtualScroll}
            >
              {t('table.virtualScroll')}
            </Button>

            {hasFilterableColumn ? (
              <Button
                aria-pressed={headerFiltersEnabled}
                size="sm"
                variant={headerFiltersEnabled ? 'primary' : 'secondary'}
                onPress={toggleHeaderFilters}
              >
                <IconFilter className="size-4" />
                {t('table.filters')}
              </Button>
            ) : null}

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
          {activeColumnFilters.map(({ column, filter }) => (
            <Chip key={column.id} size="sm" variant="secondary">
              <Chip.Label>
                {describeColumnFilter(t, column, filter)}
              </Chip.Label>
              <button
                aria-label={t('table.clearFilter')}
                className="ml-0.5 inline-flex items-center text-foreground/50 hover:text-foreground"
                onClick={() => applyColumnFilter(column.id, null)}
              >
                ×
              </button>
            </Chip>
          ))}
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
            onPress={resetAllFilters}
          >
            {t('table.clearAll')}
          </Button>
        </div>
      ) : null}

      <div
        ref={tableRef}
        className={`data-table relative ${!paginated && virtualScroll ? 'data-table--virtual' : ''}`}
        onMouseOut={handleTableMouseOut}
        onMouseOver={handleTableMouseOver}
      >
        {(isBusy || virtualSwitching || paginationSwitching) && visibleRows.length > 0 ? (
          <Loading label={t('table.loading')} overlay />
        ) : null}
      <DataGrid
        allowsColumnResize
        aria-label={ariaLabel ?? t('table.label')}
        columns={displayColumns}
        contentClassName={contentClassName}
        data={renderedRows}
        disabledKeys={spacerKeys}
        stickyHeader
        onSelectionChange={selectable ? setSelectedKeys : undefined}
        selectedKeys={selectable ? selectedKeys : undefined}
        selectionMode={selectable ? 'multiple' : undefined}
        showSelectionCheckboxes={selectable && showSelectionColumn}
        footer={
          <>
            {paginated ? (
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
            ) : (
              <span className="text-xs text-foreground/50">
                {t('table.total', { total: effectiveTotal })}
              </span>
            )}

            <div className="flex items-center gap-3">
              {paginated ? (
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
              ) : null}

              {selectable ? (
                <>
                  <Separator className="!h-4 self-center" orientation="vertical" />
                  <span className="text-foreground/50">
                    {t('table.selected', { count: selectedCount, total: effectiveTotal })}
                  </span>
                </>
              ) : null}

              {paginated ? (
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
              ) : null}
            </div>
          </>
        }
        footerClassName="justify-between whitespace-nowrap text-xs"
        getRowId={(item) => (item?.__virtualSpacer ? item.id : rowKey(item))}
        renderEmptyState={() => (
          <div className="flex flex-col items-center justify-center gap-2 py-12 text-sm text-foreground/50">
            {loading ? <Loading size="sm" /> : <EmptyBoxIcon className="size-6 text-foreground/25" />}
            <span>{loading ? t('table.loading') : emptyContent ?? t('table.empty')}</span>
          </div>
        )}
        scrollContainerClassName={scrollContainerClassName}
        variant={variant}
      />
      {cellTooltip
        ? createPortal(
            <div
              className="table-cell-tooltip"
              role="tooltip"
              style={{
                left: cellTooltip.left,
                top: cellTooltip.top,
                transform: cellTooltip.above ? 'translateY(-100%)' : undefined,
              }}
            >
              {cellTooltip.text}
            </div>,
            document.body,
          )
        : null}
      </div>
    </div>
  )
}
