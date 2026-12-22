import { useState } from 'react'
import { Alert, Button, Input, Label, Spinner } from '@heroui/react'
import { useTranslation } from 'react-i18next'
import IconArrowLeft from '~icons/solar/arrow-left-linear'
import IconEye from '~icons/solar/eye-linear'
import IconEyeClosed from '~icons/solar/eye-closed-linear'
import LanguageSwitch from '../../components/LanguageSwitch/LanguageSwitch'
import { login, register } from '../../api'

const metaItems = ['Secure Access', 'OMS® 2026', 'Authorized Only']

export default function LoginPage({ onLogin, onBack }) {
  const { t } = useTranslation()
  const [mode, setMode] = useState('login')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [fieldErrors, setFieldErrors] = useState({})
  const [errorKey, setErrorKey] = useState('')
  const [successKey, setSuccessKey] = useState('')
  const [isPending, setIsPending] = useState(false)

  const isRegister = mode === 'register'

  const clearFieldError = (field) => {
    setFieldErrors((previous) => {
      if (!previous[field]) return previous
      return { ...previous, [field]: '' }
    })
  }

  const switchMode = (nextMode) => {
    setMode(nextMode)
    setFieldErrors({})
    setErrorKey('')
    setSuccessKey('')
    setPassword('')
    setConfirmPassword('')
    setShowPassword(false)
    setShowConfirmPassword(false)
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (isPending) return

    setErrorKey('')
    setSuccessKey('')

    if (isRegister) {
      const errors = {}
      if (!username.trim()) errors.username = 'usernameRequired'
      if (!password) errors.password = 'passwordRequired'
      else if (password.length < 6) errors.password = 'passwordTooShort'
      if (!confirmPassword) errors.confirmPassword = 'confirmRequired'
      else if (confirmPassword !== password) errors.confirmPassword = 'confirmMismatch'
      if (Object.keys(errors).length > 0) {
        setFieldErrors(errors)
        return
      }

      setFieldErrors({})
      setIsPending(true)
      try {
        await register(username.trim(), password, confirmPassword)
        setMode('login')
        setPassword('')
        setConfirmPassword('')
        setSuccessKey('registerSuccess')
      } catch (error) {
        if (error.status === 400 && String(error.message).includes('已存在')) {
          setFieldErrors({ username: 'usernameExists' })
        } else if (error.status) {
          setErrorKey('registerGeneric')
        } else {
          setErrorKey('network')
        }
      } finally {
        setIsPending(false)
      }
      return
    }

    setFieldErrors({})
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

      <section className="login-form-panel relative lg:border-l lg:border-separator">
        <div className="absolute end-4 top-4 z-10 sm:end-8 sm:top-8">
          <LanguageSwitch />
        </div>
        <div className="w-full max-w-sm pt-10 lg:pt-0">
          <div className="flex items-center justify-between text-[0.65rem] uppercase tracking-[0.3em] text-foreground/40">
            <span>{t(isRegister ? 'login.registerSectionLabel' : 'login.sectionLabel')}</span>
            <span>{t(isRegister ? 'login.registerSectionIndex' : 'login.sectionIndex')}</span>
          </div>

          <div className="mt-8 border-t border-separator pt-8 sm:mt-10 sm:pt-10">
            <h2 className="text-3xl font-bold tracking-[-0.03em] sm:text-4xl">
              {t(isRegister ? 'login.registerTitle' : 'login.title')}
            </h2>
            <p className="mt-2 text-sm text-foreground/50">
              {t(isRegister ? 'login.registerSubtitle' : 'login.subtitle')}
            </p>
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
                onChange={(event) => {
                  setUsername(event.target.value)
                  clearFieldError('username')
                }}
              />
              {fieldErrors.username ? (
                <p className="text-xs text-danger">{t(`login.validation.${fieldErrors.username}`)}</p>
              ) : null}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label
                className="text-[0.65rem] uppercase tracking-[0.25em] text-foreground/50"
                htmlFor="password"
              >
                {t('login.passwordLabel')}
              </Label>
              <div className="relative">
                <Input
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  className="pe-11"
                  fullWidth
                  id="password"
                  placeholder={t('login.passwordPlaceholder')}
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value)
                    clearFieldError('password')
                  }}
                />
                <button
                  aria-label={t(showPassword ? 'login.hidePassword' : 'login.showPassword')}
                  className="absolute inset-y-0 end-0 flex items-center px-3 text-foreground/45 transition-colors hover:text-foreground"
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                >
                  {showPassword ? (
                    <IconEyeClosed className="size-4" />
                  ) : (
                    <IconEye className="size-4" />
                  )}
                </button>
              </div>
              {fieldErrors.password ? (
                <p className="text-xs text-danger">{t(`login.validation.${fieldErrors.password}`)}</p>
              ) : null}
            </div>

            {isRegister ? (
              <div className="flex flex-col gap-1.5">
                <Label
                  className="text-[0.65rem] uppercase tracking-[0.25em] text-foreground/50"
                  htmlFor="confirmPassword"
                >
                  {t('login.confirmPasswordLabel')}
                </Label>
                <div className="relative">
                  <Input
                    autoComplete="new-password"
                    className="pe-11"
                    fullWidth
                    id="confirmPassword"
                    placeholder={t('login.confirmPasswordPlaceholder')}
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(event) => {
                      setConfirmPassword(event.target.value)
                      clearFieldError('confirmPassword')
                    }}
                  />
                  <button
                    aria-label={t(
                      showConfirmPassword ? 'login.hidePassword' : 'login.showPassword',
                    )}
                    className="absolute inset-y-0 end-0 flex items-center px-3 text-foreground/45 transition-colors hover:text-foreground"
                    type="button"
                    onClick={() => setShowConfirmPassword((value) => !value)}
                  >
                    {showConfirmPassword ? (
                      <IconEyeClosed className="size-4" />
                    ) : (
                      <IconEye className="size-4" />
                    )}
                  </button>
                </div>
                {fieldErrors.confirmPassword ? (
                  <p className="text-xs text-danger">
                    {t(`login.validation.${fieldErrors.confirmPassword}`)}
                  </p>
                ) : null}
              </div>
            ) : null}

            {successKey ? (
              <Alert status="success">
                <Alert.Indicator />
                <Alert.Content>
                  <Alert.Description>{t(`login.${successKey}`)}</Alert.Description>
                </Alert.Content>
              </Alert>
            ) : null}

            {errorKey ? (
              <Alert status="danger">
                <Alert.Indicator />
                <Alert.Content>
                  <Alert.Title>
                    {t(isRegister ? 'login.registerErrorTitle' : 'login.errorTitle')}
                  </Alert.Title>
                  <Alert.Description>{t(`login.errors.${errorKey}`)}</Alert.Description>
                </Alert.Content>
              </Alert>
            ) : null}

            <Button
              className="mt-2 w-full uppercase tracking-[0.2em]"
              isPending={isPending}
              size="lg"
              type="submit"
            >
              {({ isPending: pending }) => (
                <>
                  {pending ? <Spinner color="current" size="sm" /> : null}
                  {t(isRegister ? 'login.registerSubmit' : 'login.submit')}
                </>
              )}
            </Button>

            <button
              className="self-center text-[0.65rem] uppercase tracking-[0.2em] text-foreground/50 transition-colors hover:text-foreground"
              type="button"
              onClick={() => switchMode(isRegister ? 'login' : 'register')}
            >
              {t(isRegister ? 'login.toLogin' : 'login.toRegister')}
            </button>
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
