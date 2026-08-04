import { useMemo, useState } from 'preact/hooks'
import {
  ArrowUpRight,
  Check,
  CreditCard,
  Landmark,
  LoaderCircle,
  RefreshCw,
} from 'lucide-preact'
import { createEpayPayment, createStripePayment } from '../api'
import type { PaymentMethod, TopupInfo } from '../types'

interface TopupPanelProps {
  info: TopupInfo | null
  balance: number
  pending: boolean
  onPaymentStarted: () => void
  onRefresh: () => Promise<void>
  onNotice: (message: string, tone?: 'success' | 'error') => void
}

export function TopupPanel({
  info,
  balance,
  pending,
  onPaymentStarted,
  onRefresh,
  onNotice,
}: TopupPanelProps) {
  const [amount, setAmount] = useState('10')
  const [method, setMethod] = useState('')
  const [busy, setBusy] = useState(false)

  const methods = useMemo(() => getPaymentMethods(info), [info])
  const selectedType = method || methods[0]?.type || ''
  const selectedMethod = methods.find(
    (paymentMethod) => paymentMethod.type === selectedType,
  )
  const amountNumber = Number(amount)
  const minimum = getMinimum(info, selectedMethod)
  const validAmount =
    Number.isInteger(amountNumber) && amountNumber >= Math.max(1, minimum)

  const handlePayment = async (event: Event) => {
    event.preventDefault()
    if (!validAmount || !selectedType) {
      onNotice(
        selectedType
          ? `请输入不小于 $${minimum} 的整数金额。`
          : '当前没有可用的支付渠道。',
        'error',
      )
      return
    }

    const windowName = 'tokenplan-payment'
    const paymentWindow = window.open('about:blank', windowName)
    setBusy(true)
    try {
      if (selectedType === 'stripe') {
        const payLink = await createStripePayment(amountNumber)
        if (paymentWindow) paymentWindow.location.href = payLink
        else window.open(payLink, '_blank')
      } else {
        const payment = await createEpayPayment(amountNumber, selectedType)
        submitPaymentForm(payment.url, payment.params, windowName)
      }
      onPaymentStarted()
      onNotice('收银台已打开，正在等待到账。')
    } catch (error) {
      paymentWindow?.close()
      onNotice(getErrorMessage(error), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="task-panel topup-panel" aria-labelledby="topup-title">
      <div className="panel-kicker">
        <span>STEP 02</span>
        <span>USD BALANCE</span>
      </div>

      <div className="panel-heading">
        <div>
          <h2 id="topup-title">充值余额</h2>
          <p>选择支付渠道并输入充值金额。</p>
        </div>
        <div className="topup-current-balance">
          <span>当前余额</span>
          <strong>${balance.toFixed(6)}</strong>
        </div>
      </div>

      <form onSubmit={handlePayment} className="topup-form">
        <label className="amount-field">
          <span>充值金额 / USD</span>
          <div className="amount-input">
            <span aria-hidden="true">$</span>
            <input
              type="number"
              min={Math.max(1, minimum)}
              step="1"
              inputMode="numeric"
              value={amount}
              onInput={(event) => setAmount(event.currentTarget.value)}
              aria-describedby="amount-note"
              required
            />
            <span>USD</span>
          </div>
          <small id="amount-note">仅支持整数，当前最低 ${minimum}</small>
        </label>

        <fieldset className="payment-methods">
          <legend>支付渠道</legend>
          {methods.length === 0 ? (
            <p className="empty-inline">暂时没有可用渠道</p>
          ) : (
            methods.map((paymentMethod, index) => {
              const active = selectedType === paymentMethod.type
              const isStripe = paymentMethod.type === 'stripe'
              return (
                <label className={`payment-option ${active ? 'is-active' : ''}`}>
                  <input
                    type="radio"
                    name="payment"
                    value={paymentMethod.type}
                    checked={active}
                    onChange={() => setMethod(paymentMethod.type)}
                  />
                  <span className="payment-icon">
                    {isStripe ? (
                      <CreditCard size={19} aria-hidden="true" />
                    ) : (
                      <Landmark size={19} aria-hidden="true" />
                    )}
                  </span>
                  <span>
                    <strong>{paymentMethod.name}</strong>
                    <small>{isStripe ? '国际卡支付' : '易支付'}</small>
                  </span>
                  {active && <Check size={17} aria-hidden="true" />}
                  {index === 0 && !method && (
                    <span className="sr-only">默认选择</span>
                  )}
                </label>
              )
            })
          )}
        </fieldset>

        <div className="topup-actions">
          {pending ? (
            <button
              type="button"
              className="secondary-button"
              onClick={() => void onRefresh()}
            >
              <RefreshCw size={17} aria-hidden="true" />
              检查到账
            </button>
          ) : (
            <span className="security-note">订单与入账由 OmniRouters 验证</span>
          )}
          <button
            type="submit"
            className="primary-button"
            disabled={busy || methods.length === 0}
          >
            {busy ? (
              <LoaderCircle className="spin" size={18} aria-hidden="true" />
            ) : (
              <ArrowUpRight size={18} aria-hidden="true" />
            )}
            前往支付
          </button>
        </div>
      </form>
    </section>
  )
}

function getPaymentMethods(info: TopupInfo | null): PaymentMethod[] {
  if (!info) return []
  return (info.pay_methods || []).filter((method) => {
    if (method.type === 'stripe') return info.enable_stripe_topup
    return info.enable_online_topup
  })
}

function getMinimum(
  info: TopupInfo | null,
  method?: PaymentMethod,
): number {
  const methodMin = Number(method?.min_topup)
  if (Number.isFinite(methodMin) && methodMin > 0) return methodMin
  if (method?.type === 'stripe') return Math.max(1, info?.stripe_min_topup || 1)
  return Math.max(1, info?.min_topup || 1)
}

function submitPaymentForm(
  url: string,
  params: Record<string, unknown>,
  target: string,
): void {
  const form = document.createElement('form')
  form.action = url
  form.method = 'POST'
  form.target = target
  for (const [name, value] of Object.entries(params)) {
    const input = document.createElement('input')
    input.type = 'hidden'
    input.name = name
    input.value = String(value ?? '')
    form.appendChild(input)
  }
  document.body.appendChild(form)
  form.submit()
  form.remove()
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : '支付请求失败，请稍后重试。'
}
