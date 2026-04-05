import { startTransition, useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ShieldCheck, RadioTower, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '../lib/auth'
import { API_BASE_URL } from '../lib/config'
import { ApiError } from '../lib/http'
import { Button, Field, Input, Panel } from '../components/ui'

export function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setIsSubmitting(true)

    try {
      await login(email, password)
      toast.success('Модератор авторизован')

      const destination =
        (location.state as { from?: { pathname?: string } } | null)?.from
          ?.pathname ?? '/'

      startTransition(() => {
        navigate(destination, { replace: true })
      })
    } catch (error) {
      const message =
        error instanceof ApiError || error instanceof Error
          ? error.message
          : 'Не удалось выполнить вход.'

      toast.error(message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="login-shell">
      <div className="login-ornament" />
      <div className="login-layout">
        <section className="login-copy">
          <div className="eyebrow">Moderator control room</div>
          <h1>Пульт для поддержки, инцидентов и ручной модерации заказов</h1>
          <p>
            Вход для существующих учетных записей модераторов. После авторизации
            доступны low-rating очередь, live-чаты поддержки, полный реестр
            заказов и блокировка пользователей или курьеров.
          </p>

          <div className="feature-grid">
            <Panel className="feature-card">
              <ShieldCheck size={18} />
              <div>
                <strong>Инциденты под контролем</strong>
                <p>Быстрая отмена заказа и ручная блокировка прямо из интерфейса.</p>
              </div>
            </Panel>
            <Panel className="feature-card">
              <RadioTower size={18} />
              <div>
                <strong>Realtime-мониторинг</strong>
                <p>Подтягиваем обновления по чатам поддержки и выбранным заказам через WebSocket.</p>
              </div>
            </Panel>
            <Panel className="feature-card">
              <Sparkles size={18} />
              <div>
                <strong>Живой операторский UX</strong>
                <p>Фильтры, карта, таймлайн и желтый акцентный интерфейс для быстрого реагирования.</p>
              </div>
            </Panel>
          </div>
        </section>

        <Panel className="login-card">
          <div className="section-title">
            <div>
              <h3>Вход в кабинет</h3>
              <p>Авторизация идет через общий backend API.</p>
            </div>
          </div>

          <form className="form-stack" onSubmit={handleSubmit}>
            <Field label="Email">
              <Input
                autoComplete="email"
                placeholder="moderator@company.local"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </Field>

            <Field label="Пароль">
              <Input
                autoComplete="current-password"
                placeholder="Введите пароль"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </Field>

            <Button disabled={!email || !password || isSubmitting} type="submit">
              {isSubmitting ? 'Входим…' : 'Открыть кабинет'}
            </Button>
          </form>

          <div className="meta-banner">
            <span>API</span>
            <strong>{API_BASE_URL.replace(/\/$/, '')}</strong>
          </div>
        </Panel>
      </div>
    </div>
  )
}
