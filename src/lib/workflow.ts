import type { ApiKey, TopupRecord, User, WorkspaceMode } from '../types'

export type WorkflowStep = 'auth' | 'topup' | 'key' | 'ready'

export function hasSuccessfulTopup(records: TopupRecord[]): boolean {
  return records.some((record) => record.status === 'success')
}

export function deriveWorkflowStep(
  user: User | null,
  records: TopupRecord[],
  keys: ApiKey[],
  mode: WorkspaceMode = 'auto',
): WorkflowStep {
  if (!user) return 'auth'
  if (mode === 'topup') return 'topup'
  if (mode === 'keys') return keys.length > 0 ? 'ready' : 'key'
  if (keys.length > 0) return 'ready'
  if (!hasSuccessfulTopup(records)) return 'topup'
  return 'key'
}

