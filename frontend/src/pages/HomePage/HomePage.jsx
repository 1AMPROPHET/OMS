import { useEffect } from 'react'
import { Button } from '@heroui/react'
import { useTranslation } from 'react-i18next'
import IconArrowUpRight from '~icons/solar/arrow-right-up-linear'
import TopBar from '../../components/TopBar/TopBar'

const featureDefs = [
  {
    no: '01',
    label: 'ORDER FLOW',
    key: 'orderFlow',
    image:
      'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=1200&q=80',
  },
  {
    no: '02',
    label: 'WAREHOUSE',
    key: 'warehouse',
    image:
      'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=1200&q=80',
  },
  {
    no: '03',
    label: 'ANALYTICS',
    key: 'analytics',
    image:
      'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=1200&q=80',
  },
]

const marqueeItems = ['ORDER FLOW', 'INVENTORY', 'ANALYTICS', 'FULFILLMENT', 'WORKSPACE', 'REAL-TIME']
// 单组内容重复多次，确保在 4K 宽屏下轨道也长于视口；再整体复制一份用于无缝循环
const marqueeLoop = Array.from({ length: 4 }, () => marqueeItems).flat()

export default function HomePage({ user, onLogin, onLogout, onWorkspace }) {
  const { t, i18n } = useTranslation()
  const isZh = i18n.language.startsWith('zh')
  const capabilityItems = t('home.capabilities', { returnObjects: true })

  // 首页保留滚动能力，仅隐藏页面滚动条
  useEffect(() => {
    const root = document.documentElement
    root.classList.add('hide-page-scrollbar')
    return () => root.classList.remove('hide-page-scrollbar')
  }, [])

  return (
    <div className="app-shell">
      <TopBar onLogin={onLogin} onLogout={onLogout} user={user} />

      <main className="flex-1">
        <section className="app-container pt-10 sm:pt-16">
          <div className="flex items-center justify-between text-[0.65rem] uppercase tracking-[0.3em] text-foreground/40">
            <span>Order Management System</span>
            <span>Est. 2026 / CN</span>
          </div>

          <div className="mt-6 grid gap-8 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-7">
              <h1
                className={`hero-title-enter font-black uppercase leading-[0.86] tracking-[-0.05em] ${
                  isZh
                    ? 'text-[clamp(3.25rem,9vw,8.5rem)] lg:text-[clamp(2.75rem,min(8vw,11vh),8.5rem)]'
                    : 'text-[clamp(2rem,min(4vw,7vh),5rem)]'
                }`}
              >
                {t('home.heroLine1')}
                <br />
                <span className="text-foreground/35">{t('home.heroLine2')}</span>
              </h1>
              <p className="mt-6 max-w-xl text-base leading-relaxed text-foreground/60 sm:text-lg">
                {t('home.description')}
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Button
                  className="uppercase tracking-[0.15em]"
                  size="lg"
                  variant="secondary"
                  onPress={user ? onWorkspace : onLogin}
                >
                  {user ? t('home.ctaWorkspace') : t('home.ctaLogin')}
                </Button>
                <Button
                  className="uppercase tracking-[0.15em]"
                  size="lg"
                  variant="outline"
                >
                  {t('home.ctaOrders')}
                </Button>
              </div>
            </div>

            <div className="lg:col-span-5">
              <figure className="group relative overflow-hidden rounded-2xl border border-separator">
                <img
                  alt="Abstract 3D visual placeholder"
                  className="aspect-[4/5] w-full object-cover transition duration-[900ms] ease-out group-hover:scale-[1.04] lg:max-h-[calc(100vh_-_15rem)]"
                  src="https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1200&q=80"
                />
                <figcaption className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-linear-to-t from-black/60 to-transparent p-4 text-[0.65rem] uppercase tracking-[0.25em] text-white/80">
                  <span>Featured Visual</span>
                  <span>2026</span>
                </figcaption>
              </figure>
            </div>
          </div>
        </section>

        <div className="marquee mt-12 border-y border-separator py-4 sm:mt-16">
          <div className="marquee-track items-center">
            {[...marqueeLoop, ...marqueeLoop].map((item, index) => (
              <span
                key={`${item}-${index}`}
                className="flex items-center gap-10 pr-10 text-xs uppercase tracking-[0.3em] text-foreground/50"
              >
                {item}
                <span className="text-foreground/20">—</span>
              </span>
            ))}
          </div>
        </div>

        <section className="app-container py-16 sm:py-24">
          <div className="flex items-end justify-between gap-6 border-b border-separator pb-5">
            <h2 className="text-2xl font-bold tracking-[-0.03em] sm:text-4xl">
              {t('home.featureTitle')}
            </h2>
            <span className="text-[0.65rem] uppercase tracking-[0.3em] text-foreground/40">
              {t('home.featureMeta')}
            </span>
          </div>

          <div className="mt-8 grid gap-8 md:grid-cols-3">
            {featureDefs.map((feature) => (
              <article key={feature.no} className="group">
                <div className="overflow-hidden rounded-xl border border-separator">
                  <img
                    alt={`${t(`home.features.${feature.key}.title`)} visual`}
                    className="aspect-[4/3] w-full object-cover transition duration-700 ease-out group-hover:scale-105"
                    loading="lazy"
                    src={feature.image}
                  />
                </div>
                <div className="mt-4 flex items-start justify-between gap-4">
                  <div>
                    <p className="text-[0.65rem] uppercase tracking-[0.3em] text-foreground/40">
                      {feature.label}
                    </p>
                    <h3 className="mt-2 text-lg font-semibold">
                      {t(`home.features.${feature.key}.title`)}
                    </h3>
                    <p className="mt-1 text-sm leading-relaxed text-foreground/60">
                      {t(`home.features.${feature.key}.description`)}
                    </p>
                  </div>
                  <span className="text-xs text-foreground/30">{feature.no}</span>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="app-container pb-16 sm:pb-24">
          <div className="grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <p className="text-[0.65rem] uppercase tracking-[0.3em] text-foreground/40">
                {t('home.capabilitiesMeta')}
              </p>
              <h2 className="mt-3 text-2xl font-bold tracking-[-0.03em] sm:text-4xl">
                {t('home.capabilitiesTitle')}
              </h2>
            </div>
            <div className="lg:col-span-8">
              <div className="divide-y divide-separator border-y border-separator">
                {(Array.isArray(capabilityItems) ? capabilityItems : []).map((item, index) => (
                  <div key={item} className="group flex items-center justify-between gap-6 py-5">
                    <div className="flex items-baseline gap-6">
                      <span className="text-xs text-foreground/30">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <span className="text-base font-medium transition-transform duration-300 group-hover:translate-x-2 sm:text-lg">
                        {item}
                      </span>
                    </div>
                    <IconArrowUpRight className="size-4 shrink-0 text-foreground/30 transition-transform duration-300 group-hover:-translate-y-1 group-hover:translate-x-1" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-separator">
        <div className="app-container py-10">
          <p className="text-[clamp(3rem,10vw,9rem)] font-black leading-none tracking-[-0.06em] text-foreground/10">
            OMS®
          </p>
          <div className="mt-6 flex flex-col justify-between gap-2 text-[0.65rem] uppercase tracking-[0.3em] text-foreground/40 sm:flex-row">
            <span>{t('home.footerCopyright')}</span>
            <span>{t('home.footerDesign')}</span>
          </div>
        </div>
      </footer>
    </div>
  )
}
