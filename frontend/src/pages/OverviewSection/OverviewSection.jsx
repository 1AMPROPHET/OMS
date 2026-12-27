import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, DateField, DateRangePicker, RangeCalendar } from '@heroui/react'
import { I18nProvider } from 'react-aria-components'
import IconArrowLeft from '~icons/solar/arrow-left-linear'
import { BarChart } from '@heroui-pro/react/bar-chart'
import { PieChart } from '@heroui-pro/react/pie-chart'
import {
  fetchOrderDailyStats,
  fetchOrderMonthlyStats,
  fetchOrderRangeStats,
} from '../../api'
import Loading from '../../components/Loading/Loading'

const SERIES = [
  { key: 'LY', color: '#1d4ed8' },
  { key: 'GS', color: '#3b82f6' },
  { key: 'KS', color: '#60a5fa' },
  { key: 'LS', color: '#93c5fd' },
]

const DOUBLE_CLICK_MS = 350

const pad2 = (value) => String(value).padStart(2, '0')

function getTodayString() {
  const now = new Date()
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`
}

// DateValue -> yyyy-MM-dd
function toDateString(value) {
  if (!value) return null
  return value.toString().slice(0, 10)
}

export default function OverviewSection() {
  const { t, i18n } = useTranslation()
  const isZh = i18n.language.startsWith('zh')
  const [stats, setStats] = useState([])
  const [selectedMonth, setSelectedMonth] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  // 下钻状态：drillMonth 非空表示正在查看该月的每日统计
  const [drillMonth, setDrillMonth] = useState(null)
  const [dailyStats, setDailyStats] = useState([])
  const [selectedDay, setSelectedDay] = useState(null)
  const [dailyLoading, setDailyLoading] = useState(false)
  const [dailyError, setDailyError] = useState(false)
  const lastMonthClickRef = useRef({ month: null, time: 0 })
  // 自定义时间范围：rangeData 为接口返回的 { granularity, start, end, items }
  const [rangeValue, setRangeValue] = useState(null)
  const [rangeData, setRangeData] = useState(null)
  const [selectedRangeDate, setSelectedRangeDate] = useState(null)
  const [rangeLoading, setRangeLoading] = useState(false)
  const [rangeError, setRangeError] = useState(false)

  const rangeStart = toDateString(rangeValue?.start)
  const rangeEnd = toDateString(rangeValue?.end)
  const isRangeActive = Boolean(rangeStart && rangeEnd)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(false)
    fetchOrderMonthlyStats()
      .then((result) => {
        if (cancelled) return
        const list = Array.isArray(result) ? result : []
        setStats(list)
        setSelectedMonth((current) =>
          current && list.some((item) => item.month === current)
            ? current
            : (list[list.length - 1]?.month ?? null),
        )
      })
      .catch(() => {
        if (cancelled) return
        setStats([])
        setError(true)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  // 进入某月后加载该月每日统计，并默认选中"当天"
  useEffect(() => {
    if (!drillMonth) return undefined
    let cancelled = false
    setDailyLoading(true)
    setDailyError(false)
    setDailyStats([])
    fetchOrderDailyStats(drillMonth)
      .then((result) => {
        if (cancelled) return
        const list = Array.isArray(result) ? result : []
        setDailyStats(list)
        const today = getTodayString()
        setSelectedDay((current) => {
          if (current && current.startsWith(drillMonth)) return current
          if (today.startsWith(drillMonth)) return today
          return list[0]?.date ?? `${drillMonth}-01`
        })
      })
      .catch(() => {
        if (cancelled) return
        setDailyStats([])
        setDailyError(true)
      })
      .finally(() => {
        if (!cancelled) setDailyLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [drillMonth])

  // 时间范围变化时加载统计数据：跨度 ≤ 30 天为按天，否则按月
  useEffect(() => {
    if (!rangeStart || !rangeEnd) {
      setRangeData(null)
      setRangeLoading(false)
      setRangeError(false)
      setSelectedRangeDate(null)
      return undefined
    }
    let cancelled = false
    setRangeLoading(true)
    setRangeError(false)
    setRangeData(null)
    fetchOrderRangeStats(rangeStart, rangeEnd)
      .then((result) => {
        if (cancelled) return
        const data =
          result && Array.isArray(result.items)
            ? result
            : { granularity: 'day', start: rangeStart, end: rangeEnd, items: [] }
        setRangeData(data)
        const today = getTodayString()
        if (data.granularity === 'day') {
          setSelectedRangeDate((current) => {
            if (
              current &&
              current >= rangeStart &&
              current <= rangeEnd &&
              data.items.some((item) => item.date === current)
            ) {
              return current
            }
            if (today >= rangeStart && today <= rangeEnd) return today
            return data.items[0]?.date ?? rangeStart
          })
        } else {
          setSelectedMonth((current) => {
            if (current && data.items.some((item) => item.month === current)) {
              return current
            }
            const todayMonth = today.slice(0, 7)
            if (data.items.some((item) => item.month === todayMonth)) return todayMonth
            return data.items[data.items.length - 1]?.month ?? current
          })
        }
      })
      .catch(() => {
        if (cancelled) return
        setRangeData(null)
        setRangeError(true)
      })
      .finally(() => {
        if (!cancelled) setRangeLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [rangeStart, rangeEnd])

  const formatMonthTick = (month) => {
    const monthNumber = Number(String(month).split('-')[1])
    if (isZh) return `${monthNumber}月`
    return new Intl.DateTimeFormat('en-US', { month: 'short' }).format(
      new Date(2000, monthNumber - 1, 1),
    )
  }

  const formatMonthFull = (month) => {
    const [year, monthNumber] = String(month).split('-')
    const date = new Date(Number(year), Number(monthNumber) - 1, 1)
    if (isZh) return `${year}年${Number(monthNumber)}月`
    return new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'long' }).format(date)
  }

  const formatDateFull = (date) => {
    const [year, month, day] = String(date).split('-').map(Number)
    if (isZh) return `${year}年${month}月${day}日`
    return new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(new Date(year, month - 1, day))
  }

  const formatShortDateTick = (date) => {
    const [, month, day] = String(date).split('-').map(Number)
    return `${month}/${day}`
  }

  const openDailyView = (month) => {
    lastMonthClickRef.current = { month: null, time: 0 }
    setDrillMonth(month)
    setSelectedMonth(month)
    setSelectedDay(null)
    setDailyLoading(true)
    setDailyError(false)
  }

  const backToMonthly = () => {
    lastMonthClickRef.current = { month: null, time: 0 }
    setDrillMonth(null)
    setDailyStats([])
    setDailyError(false)
    setSelectedDay(null)
  }

  // 点击月份柱段选中该月；快速双击同一月份进入每日视图
  const handleMonthlyBarClick = (entry) => {
    const month = entry?.payload?.month ?? entry?.month
    if (!month) return
    const now = Date.now()
    const last = lastMonthClickRef.current
    if (last.month === month && now - last.time <= DOUBLE_CLICK_MS) {
      openDailyView(month)
      return
    }
    lastMonthClickRef.current = { month, time: now }
    setSelectedMonth(month)
  }

  // 日视图中点击某天柱段，切换右侧饼图到该天
  const handleDailyBarClick = (entry) => {
    const date = entry?.payload?.date ?? entry?.date
    if (date) setSelectedDay(date)
  }

  // 范围按天视图中点击某天柱段，切换右侧饼图到该天
  const handleRangeDayBarClick = (entry) => {
    const date = entry?.payload?.date ?? entry?.date
    if (date) setSelectedRangeDate(date)
  }

  const handleRangeChange = (value) => {
    lastMonthClickRef.current = { month: null, time: 0 }
    setRangeValue(value)
    if (!value) {
      setSelectedMonth((current) =>
        current && stats.some((item) => item.month === current)
          ? current
          : (stats[stats.length - 1]?.month ?? current),
      )
    }
  }

  const clearRange = () => handleRangeChange(null)

  const showDrillDaily = Boolean(drillMonth)
  const rangeGranularity = rangeData?.granularity
  const isRangeDay = !showDrillDaily && isRangeActive && rangeGranularity === 'day'
  const isRangeMonth = !showDrillDaily && isRangeActive && rangeGranularity === 'month'
  const isDayChart = showDrillDaily || isRangeDay

  const monthlyItems = isRangeMonth ? rangeData.items : stats
  const rangeLabel = isRangeActive
    ? `${formatDateFull(rangeStart)} – ${formatDateFull(rangeEnd)}`
    : ''

  const dayChartConfig = showDrillDaily
    ? {
        key: `daily-${drillMonth}`,
        data: dailyStats,
        xKey: 'day',
        tickFormatter: (day) => String(day),
        tooltipLabel: (day) => formatDateFull(`${drillMonth}-${pad2(Number(day))}`),
        onBarClick: handleDailyBarClick,
      }
    : isRangeDay
      ? {
          key: `range-day-${rangeStart}-${rangeEnd}`,
          data: rangeData.items,
          xKey: 'date',
          tickFormatter: formatShortDateTick,
          tooltipLabel: formatDateFull,
          onBarClick: handleRangeDayBarClick,
        }
      : null

  const monthChartKey = isRangeMonth
    ? `range-month-${rangeStart}-${rangeEnd}`
    : 'monthly'

  const selectedStats =
    monthlyItems.find((item) => item.month === selectedMonth) ?? null
  const selectedDayStats = dailyStats.find((item) => item.date === selectedDay) ?? null
  const selectedRangeDayStats = isRangeDay
    ? (rangeData.items.find((item) => item.date === selectedRangeDate) ?? null)
    : null
  const breakdownStats = showDrillDaily
    ? selectedDayStats
    : isRangeDay
      ? selectedRangeDayStats
      : selectedStats
  const breakdownLabel = showDrillDaily
    ? selectedDay
      ? formatDateFull(selectedDay)
      : ''
    : isRangeDay
      ? selectedRangeDate
        ? formatDateFull(selectedRangeDate)
        : ''
      : selectedMonth
        ? formatMonthFull(selectedMonth)
        : ''
  const pieData = SERIES.map((series) => ({
    key: series.key,
    name: series.key,
    value: breakdownStats?.[series.key] ?? 0,
    color: series.color,
  }))
  const chartLoading = showDrillDaily
    ? dailyLoading
    : isRangeActive
      ? rangeLoading
      : loading
  const chartError = showDrillDaily ? dailyError : isRangeActive ? rangeError : error
  const hasChartData = showDrillDaily || !isRangeActive || Boolean(rangeData)

  let cardTitle = t('overview.orderTrendTitle')
  let cardSubtitle = t('overview.orderTrendSubtitle')
  if (showDrillDaily) {
    cardTitle = t('overview.dailyTrendTitle')
    cardSubtitle = `${formatMonthFull(drillMonth)} · ${t('overview.dailyTrendSubtitle')}`
  } else if (isRangeActive) {
    cardTitle = t('overview.rangeTrendTitle')
    if (isRangeDay) {
      cardSubtitle = `${rangeLabel} · ${t('overview.rangeDailySubtitle')}`
    } else if (isRangeMonth) {
      cardSubtitle = `${rangeLabel} · ${t('overview.rangeMonthlySubtitle')}`
    } else {
      cardSubtitle = rangeLabel
    }
  }

  return (
    <div className="mt-8 grid gap-6 lg:grid-cols-[3fr_1fr]">
      <div className="relative flex min-h-[22rem] flex-col rounded-2xl border border-separator bg-[var(--sidebar-surface)] p-6 shadow-[var(--card-shadow)]">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold tracking-[-0.02em]">{cardTitle}</h2>
            <p className="mt-1 text-xs text-foreground/50">{cardSubtitle}</p>
          </div>
          {showDrillDaily ? (
            <Button
              className="button--text button--text-accent"
              size="sm"
              variant="ghost"
              onPress={backToMonthly}
            >
              <IconArrowLeft className="size-4" />
              {t('overview.backToMonthly')}
            </Button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <I18nProvider locale={isZh ? 'zh-CN' : 'en-US'}>
                <DateRangePicker
                  aria-label={t('overview.selectDateRange')}
                  className="w-[19.5rem]"
                  value={rangeValue}
                  onChange={handleRangeChange}
                >
                  <DateField.Group>
                    <DateField.InputContainer>
                      <DateField.Input slot="start">
                        {(segment) => <DateField.Segment segment={segment} />}
                      </DateField.Input>
                      <DateRangePicker.RangeSeparator />
                      <DateField.Input slot="end">
                        {(segment) => <DateField.Segment segment={segment} />}
                      </DateField.Input>
                    </DateField.InputContainer>
                    <DateField.Suffix>
                      <DateRangePicker.Trigger>
                        <DateRangePicker.TriggerIndicator />
                      </DateRangePicker.Trigger>
                    </DateField.Suffix>
                  </DateField.Group>
                  <DateRangePicker.Popover>
                    <RangeCalendar aria-label={t('overview.selectDateRange')}>
                      <RangeCalendar.Header>
                        <RangeCalendar.YearPickerTrigger>
                          <RangeCalendar.YearPickerTriggerHeading />
                          <RangeCalendar.YearPickerTriggerIndicator />
                        </RangeCalendar.YearPickerTrigger>
                        <RangeCalendar.NavButton slot="previous" />
                        <RangeCalendar.NavButton slot="next" />
                      </RangeCalendar.Header>
                      <RangeCalendar.Grid>
                        <RangeCalendar.GridHeader>
                          {(day) => <RangeCalendar.HeaderCell>{day}</RangeCalendar.HeaderCell>}
                        </RangeCalendar.GridHeader>
                        <RangeCalendar.GridBody>
                          {(date) => <RangeCalendar.Cell date={date} />}
                        </RangeCalendar.GridBody>
                      </RangeCalendar.Grid>
                    </RangeCalendar>
                  </DateRangePicker.Popover>
                </DateRangePicker>
              </I18nProvider>
              {isRangeActive ? (
                <Button
                  className="button--text button--text-accent"
                  size="sm"
                  variant="ghost"
                  onPress={clearRange}
                >
                  {t('overview.backToLast12Months')}
                </Button>
              ) : (
                <span className="text-[0.65rem] uppercase tracking-[0.3em] text-foreground/40">
                  {t('overview.orderTrendMeta')}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-4">
          {SERIES.map((series) => (
            <span
              key={series.key}
              className="flex items-center gap-1.5 text-xs text-foreground/60"
            >
              <span
                className="size-2.5 rounded-sm"
                style={{ backgroundColor: series.color }}
              />
              {series.key}
            </span>
          ))}
        </div>

        {chartError ? (
          <p className="mt-8 text-sm text-danger">{t('overview.loadFailed')}</p>
        ) : !chartLoading && hasChartData ? (
          <div className="mt-4">
            {isDayChart ? (
              <BarChart
                key={dayChartConfig.key}
                data={dayChartConfig.data}
                height={320}
                margin={{ top: 8, right: 8, bottom: 0, left: -12 }}
              >
                <BarChart.Grid vertical={false} />
                <BarChart.XAxis
                  axisLine={false}
                  dataKey={dayChartConfig.xKey}
                  tickFormatter={dayChartConfig.tickFormatter}
                  tickLine={false}
                  tickMargin={8}
                />
                <BarChart.YAxis
                  allowDecimals={false}
                  axisLine={false}
                  tickLine={false}
                  width={36}
                />
                <BarChart.Tooltip
                  content={
                    <BarChart.TooltipContent
                      labelFormatter={dayChartConfig.tooltipLabel}
                      valueFormatter={(value) => `${value} ${t('overview.unit')}`}
                    />
                  }
                />
                {SERIES.map((series, index) => (
                  <BarChart.Bar
                    key={series.key}
                    dataKey={series.key}
                    fill={series.color}
                    maxBarSize={16}
                    name={series.key}
                    onClick={dayChartConfig.onBarClick}
                    radius={index === SERIES.length - 1 ? [3, 3, 0, 0] : [0, 0, 0, 0]}
                    stackId="order-type"
                  />
                ))}
              </BarChart>
            ) : (
              <BarChart
                key={monthChartKey}
                data={monthlyItems}
                height={320}
                margin={{ top: 8, right: 8, bottom: 0, left: -12 }}
              >
                <BarChart.Grid vertical={false} />
                <BarChart.XAxis
                  axisLine={false}
                  dataKey="month"
                  tickFormatter={formatMonthTick}
                  tickLine={false}
                  tickMargin={8}
                />
                <BarChart.YAxis
                  allowDecimals={false}
                  axisLine={false}
                  tickLine={false}
                  width={36}
                />
                <BarChart.Tooltip
                  content={
                    <BarChart.TooltipContent
                      labelFormatter={formatMonthFull}
                      valueFormatter={(value) => `${value} ${t('overview.unit')}`}
                    />
                  }
                />
                {SERIES.map((series, index) => (
                  <BarChart.Bar
                    key={series.key}
                    dataKey={series.key}
                    fill={series.color}
                    maxBarSize={40}
                    name={series.key}
                    onClick={handleMonthlyBarClick}
                    radius={index === SERIES.length - 1 ? [6, 6, 0, 0] : [0, 0, 0, 0]}
                    stackId="order-type"
                  />
                ))}
              </BarChart>
            )}
          </div>
        ) : null}

        {chartLoading ? <Loading label={t('table.loading')} overlay size="lg" /> : null}
      </div>

      <div className="relative flex min-h-[22rem] flex-col rounded-2xl border border-separator bg-[var(--sidebar-surface)] p-6 shadow-[var(--card-shadow)]">
        <div>
          <h2 className="text-lg font-semibold tracking-[-0.02em]">
            {t('overview.typeBreakdownTitle')}
          </h2>
          <p className="mt-1 text-xs text-foreground/50">
            {breakdownStats && breakdownLabel
              ? `${breakdownLabel} · ${breakdownStats.count} ${t('overview.unit')}`
              : t('overview.typeBreakdownSubtitle')}
          </p>
        </div>

        {chartError ? (
          <p className="mt-8 text-sm text-danger">{t('overview.loadFailed')}</p>
        ) : !chartLoading && breakdownStats ? (
          <>
            <div className="flex min-h-0 flex-1 items-center justify-center">
              <PieChart height={230}>
                <PieChart.Pie
                  cx="50%"
                  cy="50%"
                  data={pieData}
                  dataKey="value"
                  innerRadius={54}
                  nameKey="name"
                  outerRadius={88}
                  paddingAngle={2}
                  stroke="none"
                >
                  {pieData.map((entry) => (
                    <PieChart.Cell fill={entry.color} key={entry.key} />
                  ))}
                </PieChart.Pie>
                <PieChart.Tooltip
                  content={
                    <PieChart.TooltipContent
                      labelFormatter={() => breakdownLabel}
                      valueFormatter={(value) => `${value} ${t('overview.unit')}`}
                    />
                  }
                />
              </PieChart>
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-2 pt-3">
              {pieData.map((entry) => (
                <div
                  key={entry.key}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  <span className="flex items-center gap-1.5 text-foreground/60">
                    <span
                      className="size-2.5 rounded-sm"
                      style={{ backgroundColor: entry.color }}
                    />
                    {entry.name}
                  </span>
                  <span className="font-medium tabular-nums">{entry.value}</span>
                </div>
              ))}
            </div>
          </>
        ) : null}

        {chartLoading ? <Loading label={t('table.loading')} overlay size="lg" /> : null}
      </div>
    </div>
  )
}
