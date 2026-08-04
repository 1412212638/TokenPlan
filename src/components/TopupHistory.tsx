import { CreditCard } from 'lucide-preact'
import { formatUsd } from '../lib/format'
import type { TopupRecord } from '../types'

interface TopupHistoryProps {
  records: TopupRecord[]
}

export function TopupHistory({ records }: TopupHistoryProps) {
  return (
    <section className="topup-history-card" aria-labelledby="topup-history-title">
      <div className="section-card-heading">
        <div>
          <span className="eyebrow">ORDERS</span>
          <h2 id="topup-history-title">充值记录</h2>
        </div>
        <span className="section-count">最近 {records.length} 笔</span>
      </div>

      {records.length ? (
        <div className="topup-history-list">
          {records.map((record) => (
            <article className="topup-history-row" key={record.id}>
              <span className="history-method-icon" aria-hidden="true">
                <CreditCard size={17} />
              </span>
              <div className="history-order-meta">
                <strong>{formatPaymentMethod(record.payment_method)}</strong>
                <span>{formatDate(record.create_time)}</span>
              </div>
              <span className={`record-status is-${record.status}`}>
                {statusLabel(record.status)}
              </span>
              <strong className="history-amount">
                {formatUsd(Number(record.money || record.amount || 0))}
              </strong>
            </article>
          ))}
        </div>
      ) : (
        <div className="section-empty">还没有充值记录。</div>
      )}
    </section>
  )
}

function formatDate(timestamp: number): string {
  if (!timestamp) return '—'
  const milliseconds = timestamp < 10_000_000_000 ? timestamp * 1000 : timestamp
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(milliseconds)
}

function statusLabel(status: TopupRecord['status']): string {
  return {
    pending: '处理中',
    success: '已到账',
    failed: '失败',
    expired: '已过期',
  }[status]
}

function formatPaymentMethod(method: string): string {
  const labels: Record<string, string> = {
    stripe: 'Stripe',
    alipay: '支付宝',
    wxpay: '微信支付',
    epay: '易支付',
  }
  return labels[method] || method || '在线支付'
}
