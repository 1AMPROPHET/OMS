import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BarChart } from '@heroui-pro/react/bar-chart'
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
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(false)
    fetchOrderMonthlyStats()
      .then((result) => {
        if (cancelled) return
        setStats(Array.isArray(result) ? result : [])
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

  return (
    <div className="relative mt-8 min-h-[22rem] rounded-2xl border border-separator bg-[var(--sidebar-surface)] p-6 shadow-[var(--card-shadow)]">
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
              />
            ))}
          </BarChart>
        </div>
      ) : null}

      {loading ? <Loading label={t('table.loading')} overlay size="lg" /> : null}
    </div>
  )
}
