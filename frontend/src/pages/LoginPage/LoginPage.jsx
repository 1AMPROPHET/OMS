import { useState } from 'react'
import { Alert, Button, Input, Label, Spinner } from '@heroui/react'
import { useTranslation } from 'react-i18next'
import IconArrowLeft from '~icons/solar/arrow-left-linear'
import { login } from '../../api'

const metaItems = ['Secure Access', 'OMS® 2026', 'Authorized Only']

export default function LoginPage({ onLogin, onBack }) {
  const { t } = useTranslation()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [errorKey, setErrorKey] = useState('')
  const [isPending, setIsPending] = useState(false)

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (isPending) return

    setErrorKey('')
    setIsPending(true)
    try {
      const user = await login(username, password)
      onLogin(user)
    } catch (error) {
      if (error.status === 400) {
        setErrorKey('invalid')
      } else if (error.status) {
        setErrorKey('generic')
      } else {
        setErrorKey('network')
      }
    } finally {
      setIsPending(false)
    }
  }

  return (
    <div className="login-screen">
      <aside className="login-visual">
        <img
          alt="Abstract 3D visual placeholder"
          className="absolute inset-0 h-full w-full object-cover"
          src="https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1600&q=80"
        />
        <div className="absolute inset-0 bg-linear-to-t from-black/85 via-black/45 to-black/25" />
        <div className="relative z-10 flex flex-1 flex-col justify-between gap-10 p-6 sm:p-10">
          <div className="flex items-center justify-between text-[0.65rem] uppercase tracking-[0.3em] text-white/60">
            <span>
              OMS<span className="text-white/30">®</span>
            </span>
            <span>Est. 2026 / CN</span>
          </div>

          <div>
            <p className="text-[0.65rem] uppercase tracking-[0.3em] text-white/50">
              {t('login.membersArea')}
            </p>
            <h1 className="mt-4 text-[clamp(2.75rem,6vw,6.5rem)] font-black uppercase leading-[0.86] tracking-[-0.05em] text-white">
              {t('login.welcomeLine1')}
              <br />
              <span className="text-white/35">{t('login.welcomeLine2')}</span>
            </h1>
            <p className="mt-6 hidden max-w-sm text-sm leading-relaxed text-white/60 lg:block">
              {t('login.description')}
            </p>
          </div>

          <div className="hidden flex-wrap gap-x-8 gap-y-2 text-[0.6rem] uppercase tracking-[0.3em] text-white/40 lg:flex">
            {metaItems.map((item) => (
              <span key={item}>{item}</span>
            ))}
          </div>
        </div>
      </aside>

      <section className="login-form-panel lg:border-l lg:border-separator">
        <div className="w-full max-w-sm">
          <div className="flex items-center justify-between text-[0.65rem] uppercase tracking-[0.3em] text-foreground/40">
            <span>{t('login.sectionLabel')}</span>
            <span>{t('login.sectionIndex')}</span>
          </div>

          <div className="mt-8 border-t border-separator pt-8 sm:mt-10 sm:pt-10">
            <h2 className="text-3xl font-bold tracking-[-0.03em] sm:text-4xl">{t('login.title')}</h2>
            <p className="mt-2 text-sm text-foreground/50">{t('login.subtitle')}</p>
          </div>

          <form className="mt-8 flex flex-col gap-5" onSubmit={handleSubmit}>
            <div className="flex flex-col gap-1.5">
              <Label
                className="text-[0.65rem] uppercase tracking-[0.25em] text-foreground/50"
                htmlFor="username"
              >
                {t('login.accountLabel')}
              </Label>
              <Input
                autoComplete="username"
                autoFocus
                fullWidth
                id="username"
                placeholder={t('login.accountPlaceholder')}
                value={username}
                onChange={(event) => setUsername(event.target.value)}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label
                className="text-[0.65rem] uppercase tracking-[0.25em] text-foreground/50"
                htmlFor="password"
              >
                {t('login.passwordLabel')}
              </Label>
              <Input
                autoComplete="current-password"
                fullWidth
                id="password"
                placeholder={t('login.passwordPlaceholder')}
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </div>

            {errorKey ? (
              <Alert status="danger">
                <Alert.Indicator />
                <Alert.Content>
                  <Alert.Title>{t('login.errorTitle')}</Alert.Title>
                  <Alert.Description>{t(`login.errors.${errorKey}`)}</Alert.Description>
                </Alert.Content>
              </Alert>
            ) : null}

            <Button
              className="mt-2 w-full uppercase tracking-[0.2em]"
              isPending={isPending}
              size="lg"
              type="submit"
              variant="secondary"
            >
              {({ isPending: pending }) => (
                <>
                  {pending ? <Spinner color="current" size="sm" /> : null}
                  {t('login.submit')}
                </>
              )}
            </Button>
          </form>

          <div className="mt-8 flex items-center justify-between gap-4 text-[0.65rem] uppercase tracking-[0.25em] text-foreground/40">
            <button
              className="flex items-center gap-1.5 transition-colors hover:text-foreground"
              type="button"
              onClick={onBack}
            >
              <IconArrowLeft className="size-3.5" />
              {t('login.backHome')}
            </button>
            <span>{t('login.copyright')}</span>
          </div>
        </div>
      </section>
    </div>
  )
}
