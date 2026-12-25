import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BarChart } from '@heroui-pro/react/bar-chart'
import { PieChart } from '@heroui-pro/react/pie-chart'
import { fetchOrderMonthlyStats } from '../../api'
import Loading from '../../components/Loading/Loading'

const SERIES = [
  { key: 'LY', color: '#1d4ed8' },
  { key: 'GS', color: '#3b82f6' },
  { key: 'KS', color: '#60a5fa' },
  { key: 'LS', color: '#93c5fd' },
]

export default function OverviewSection() {
  const { t, i18n } = useTranslation()
  const isZh = i18n.language.startsWith('zh')
  const [stats, setStats] = useState([])
  const [selectedMonth, setSelectedMonth] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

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

  // 点击柱状图任意类型柱段，联动右侧饼图展示对应月份的数据
  const handleBarClick = (entry) => {
    const month = entry?.payload?.month ?? entry?.month
    if (month) setSelectedMonth(month)
  }

  const selectedStats = stats.find((item) => item.month === selectedMonth) ?? null
  const pieData = SERIES.map((series) => ({
    key: series.key,
    name: series.key,
    value: selectedStats?.[series.key] ?? 0,
    color: series.color,
  }))

  return (
    <div className="mt-8 grid gap-6 lg:grid-cols-[3fr_1fr]">
      <div className="relative flex min-h-[22rem] flex-col rounded-2xl border border-separator bg-[var(--sidebar-surface)] p-6 shadow-[var(--card-shadow)]">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold tracking-[-0.02em]">
              {t('overview.orderTrendTitle')}
            </h2>
            <p className="mt-1 text-xs text-foreground/50">{t('overview.orderTrendSubtitle')}</p>
          </div>
          <span className="text-[0.65rem] uppercase tracking-[0.3em] text-foreground/40">
            {t('overview.orderTrendMeta')}
          </span>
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

        {error ? (
          <p className="mt-8 text-sm text-danger">{t('overview.loadFailed')}</p>
        ) : !loading ? (
          <div className="mt-4">
            <BarChart data={stats} height={320} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
              <BarChart.Grid vertical={false} />
              <BarChart.XAxis
                axisLine={false}
                dataKey="month"
                tickFormatter={formatMonthTick}
                tickLine={false}
                tickMargin={8}
              />
              <BarChart.YAxis allowDecimals={false} axisLine={false} tickLine={false} width={36} />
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
                  radius={index === SERIES.length - 1 ? [6, 6, 0, 0] : [0, 0, 0, 0]}
                  stackId="order-type"
                  onClick={handleBarClick}
                />
              ))}
            </BarChart>
          </div>
        ) : null}

        {loading ? <Loading label={t('table.loading')} overlay size="lg" /> : null}
      </div>

      <div className="relative flex min-h-[22rem] flex-col rounded-2xl border border-separator bg-[var(--sidebar-surface)] p-6 shadow-[var(--card-shadow)]">
        <div>
          <h2 className="text-lg font-semibold tracking-[-0.02em]">
            {t('overview.typeBreakdownTitle')}
          </h2>
          <p className="mt-1 text-xs text-foreground/50">
            {selectedStats && selectedMonth
              ? `${formatMonthFull(selectedMonth)} · ${selectedStats.count} ${t('overview.unit')}`
              : t('overview.typeBreakdownSubtitle')}
          </p>
        </div>

        {error ? (
          <p className="mt-8 text-sm text-danger">{t('overview.loadFailed')}</p>
        ) : !loading && selectedStats ? (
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
                      labelFormatter={() => (selectedMonth ? formatMonthFull(selectedMonth) : '')}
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

        {loading ? <Loading label={t('table.loading')} overlay size="lg" /> : null}
      </div>
    </div>
  )
}
