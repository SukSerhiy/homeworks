import { useEffect, useState } from 'react'
import './App.css'

type CurrencyCode = 'USD' | 'EUR' | 'PLN'

type ExchangeRate = {
  r030: number
  txt: string
  rate: number
  cc: CurrencyCode
  exchangedate: string
}

const currencies: { code: CurrencyCode; country: string }[] = [
  { code: 'USD', country: 'США' },
  { code: 'EUR', country: 'Єврозона' },
  { code: 'PLN', country: 'Польща' },
]

function isExchangeRate(value: unknown): value is ExchangeRate {
  if (typeof value !== 'object' || value === null) return false

  const rate = value as Record<string, unknown>
  return (
    typeof rate.r030 === 'number' &&
    typeof rate.txt === 'string' &&
    typeof rate.rate === 'number' &&
    typeof rate.cc === 'string' &&
    currencies.some(({ code }) => code === rate.cc) &&
    typeof rate.exchangedate === 'string'
  )
}

function formatRate(rate: number) {
  return new Intl.NumberFormat('uk-UA', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(rate)
}

function App() {
  const [rates, setRates] = useState<ExchangeRate[]>([])
  const [selectedCurrency, setSelectedCurrency] = useState<CurrencyCode>('USD')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadId, setReloadId] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    async function loadRates() {
      setLoading(true)
      setError('')

      try {
        const response = await fetch(
          'https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange?json',
          { signal: controller.signal },
        )

        if (!response.ok) throw new Error('Не вдалося отримати дані від НБУ.')

        const payload: unknown = await response.json()
        if (!Array.isArray(payload)) throw new Error('НБУ повернув дані у невідомому форматі.')

        const availableRates = payload.filter(isExchangeRate)
        const requestedRates = currencies
          .map(({ code }) => availableRates.find(({ cc }) => cc === code))
          .filter((rate): rate is ExchangeRate => rate !== undefined)

        if (requestedRates.length !== currencies.length) {
          throw new Error('Не вдалося знайти всі потрібні валюти у відповіді НБУ.')
        }

        setRates(requestedRates)
      } catch (caughtError) {
        if (controller.signal.aborted) return
        setError(caughtError instanceof Error ? caughtError.message : 'Сталася невідома помилка.')
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    void loadRates()
    return () => controller.abort()
  }, [reloadId])

  const selectedRate = rates.find(({ cc }) => cc === selectedCurrency)
  const updatedDate = selectedRate?.exchangedate ?? rates[0]?.exchangedate

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="Курс валют НБУ, на головну">
          <span className="brand-mark" aria-hidden="true">₴</span>
          <span>Фінансовий огляд</span>
        </a>
        <div className="source-label">
          <span className="source-dot" />
          Офіційні дані НБУ
        </div>
      </header>

      <section className="intro" id="top">
        <div>
          <p className="eyebrow">Валюта · гривня</p>
          <h1>Курс валют</h1>
          <p className="intro-copy">Офіційний курс гривні до іноземних валют</p>
        </div>
        <button
          className="refresh-button"
          type="button"
          onClick={() => setReloadId((current) => current + 1)}
          disabled={loading}
        >
          <span className={loading ? 'refresh-glyph is-spinning' : 'refresh-glyph'} aria-hidden="true">↻</span>
          Оновити
        </button>
      </section>

      <section className="rate-section" aria-labelledby="rate-heading">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Офіційний курс</p>
            <h2 id="rate-heading">Обрана валюта</h2>
          </div>
          <p className="update-date">
            <span>Дата оновлення</span>
            <strong>{updatedDate ?? (loading ? 'Завантаження…' : '—')}</strong>
          </p>
        </div>

        <div className="currency-switch" role="group" aria-label="Оберіть валюту">
          {currencies.map(({ code, country }) => (
            <button
              key={code}
              type="button"
              className={selectedCurrency === code ? 'currency-option is-selected' : 'currency-option'}
              aria-pressed={selectedCurrency === code}
              onClick={() => setSelectedCurrency(code)}
            >
              <span className="currency-code">{code}</span>
              <span className="currency-country">{country}</span>
            </button>
          ))}
        </div>

        <div className="featured-rate" aria-live="polite">
          <div className="featured-copy">
            <span className="rate-caption">1 {selectedRate?.cc ?? selectedCurrency} дорівнює</span>
            <h3>{selectedRate?.txt ?? currencies.find(({ code }) => code === selectedCurrency)?.country}</h3>
          </div>
          <p className="rate-value">
            {loading && !selectedRate
              ? <span className="loading-value">Завантаження…</span>
              : selectedRate ? formatRate(selectedRate.rate) : '—'}
            <span className="rate-unit">₴</span>
          </p>
        </div>

        {error && (
          <div className="error-message" role="alert">
            <span>{error}</span>
            <button type="button" onClick={() => setReloadId((current) => current + 1)}>Спробувати ще</button>
          </div>
        )}
      </section>

      <section className="all-rates" aria-labelledby="all-rates-heading">
        <div className="section-heading list-heading">
          <div>
            <p className="eyebrow">Порівняння</p>
            <h2 id="all-rates-heading">Популярні валюти</h2>
          </div>
          <span className="list-unit">за 1 одиницю</span>
        </div>
        <div className="rate-list" aria-live="polite">
          {currencies.map(({ code, country }) => {
            const rate = rates.find((item) => item.cc === code)
            return (
              <button
                className="rate-row"
                key={code}
                type="button"
                onClick={() => setSelectedCurrency(code)}
                aria-label={`Обрати ${code}, курс ${rate ? formatRate(rate.rate) : 'завантажується'} гривень`}
              >
                <span className={`currency-symbol symbol-${code.toLowerCase()}`} aria-hidden="true">{code.slice(0, 1)}</span>
                <span className="row-name">
                  <strong>{rate?.txt ?? code}</strong>
                  <span>{country} · {code}</span>
                </span>
                <strong className="row-value">
                  {rate ? `${formatRate(rate.rate)} ₴` : loading ? '…' : '—'}
                </strong>
                <span className="row-arrow" aria-hidden="true">↗</span>
              </button>
            )
          })}
        </div>
      </section>

      <footer className="footer-note">
        <span>Джерело: Національний банк України</span>
        <span>Курси наведені за 1 одиницю валюти</span>
      </footer>
    </main>
  )
}

export default App