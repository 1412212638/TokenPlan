import { Check } from 'lucide-preact'
import type { WorkflowStep } from '../lib/workflow'

const steps: Array<{ id: WorkflowStep; label: string; number: string }> = [
  { id: 'auth', label: '注册 / 登录', number: '01' },
  { id: 'topup', label: '充值余额', number: '02' },
  { id: 'key', label: '创建 Key', number: '03' },
  { id: 'ready', label: '复制使用', number: '04' },
]

const order: Record<WorkflowStep, number> = {
  auth: 0,
  topup: 1,
  key: 2,
  ready: 3,
}

export function WorkflowRail({ current }: { current: WorkflowStep }) {
  return (
    <ol className="workflow-rail" aria-label="开通进度">
      {steps.map((step) => {
        const completed = order[step.id] < order[current]
        const active = step.id === current
        return (
          <li
            className={`${completed ? 'is-complete' : ''} ${active ? 'is-active' : ''}`}
            key={step.id}
            aria-current={active ? 'step' : undefined}
          >
            <span className="step-number" aria-hidden="true">
              {completed ? <Check size={14} strokeWidth={2.5} /> : step.number}
            </span>
            <span>{step.label}</span>
          </li>
        )
      })}
    </ol>
  )
}

