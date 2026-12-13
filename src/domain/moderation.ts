/**
 * Байгууллагын хүсэлтийн төлөвийн машин. Цэвэр функц: хадгалалт, нэвтрэлтээс хамаарахгүй.
 * Вэб апп одоогоор нийтэд бичих боломжгүй (backend, эрхийн шалгалт холбогдоогүй): үүнийг зөвхөн тест, ирээдүйн сервер ашиглана.
 */
export type Role = 'user' | 'venue_staff' | 'organizer' | 'admin'
export type RequestKind =
  | 'create-organization' | 'claim-venue' | 'edit-venue' | 'add-branch' | 'add-hall' | 'add-event' | 'import-seat-plan' | 'upload-image' | 'upload-model' | 'verify'
export type RequestStatus = 'draft' | 'submitted' | 'in-review' | 'needs-info' | 'approved' | 'rejected' | 'withdrawn'
export type RequestAction = 'submit' | 'start-review' | 'ask-info' | 'approve' | 'reject' | 'withdraw'

export interface Actor { id: string; role: Role; organizationIds: string[] }
export interface ChangeRequest {
  id: string
  kind: RequestKind
  organizationId?: string
  venueId?: string
  requestedBy: string
  payload: Record<string, unknown>
  evidence: string[]
  status: RequestStatus
  reviewedBy?: string
  reviewNote?: string
  createdAt: string
  updatedAt: string
}
export interface AuditEntry {
  id: string
  actorId: string
  action: string
  entityType: 'changeRequests'
  entityId: string
  before: { status: RequestStatus }
  after: { status: RequestStatus; note?: string }
  at: string
}

const TRANSITIONS: Record<RequestAction, { from: RequestStatus[]; to: RequestStatus; by: 'author' | 'admin' }> = {
  submit: { from: ['draft', 'needs-info'], to: 'submitted', by: 'author' },
  withdraw: { from: ['draft', 'submitted', 'needs-info'], to: 'withdrawn', by: 'author' },
  'start-review': { from: ['submitted'], to: 'in-review', by: 'admin' },
  'ask-info': { from: ['in-review'], to: 'needs-info', by: 'admin' },
  approve: { from: ['in-review'], to: 'approved', by: 'admin' },
  reject: { from: ['in-review'], to: 'rejected', by: 'admin' },
}
/** Шинээр байгууллага нээх, газар өмчлөхөөс бусад нь байгууллагын гишүүнчлэл шаардана. */
const OPEN_TO_ALL: RequestKind[] = ['create-organization', 'claim-venue']

export class WorkflowError extends Error {}

export function canCreate(actor: Actor, kind: RequestKind, organizationId?: string): boolean {
  if (actor.role === 'admin' || OPEN_TO_ALL.includes(kind)) return true
  if (!organizationId || !actor.organizationIds.includes(organizationId)) return false
  return actor.role === 'venue_staff' || (actor.role === 'organizer' && kind === 'add-event')
}

export function transition(request: ChangeRequest, action: RequestAction, actor: Actor, at: string, note?: string): { request: ChangeRequest; audit: AuditEntry } {
  const rule = TRANSITIONS[action]
  if (!rule.from.includes(request.status)) throw new WorkflowError(`«${request.status}» төлөвөөс «${action}» үйлдэл хийх боломжгүй`)
  if (rule.by === 'admin' && actor.role !== 'admin') throw new WorkflowError('Зөвхөн админ хянана')
  if (rule.by === 'author' && actor.id !== request.requestedBy) throw new WorkflowError('Зөвхөн илгээсэн хүн өөрчилнө')
  // Өөрийн хүсэлтийг өөрөө батлахгүй: админ ч мөн адил.
  if (rule.by === 'admin' && actor.id === request.requestedBy) throw new WorkflowError('Өөрийн хүсэлтийг хянах боломжгүй')
  if (action === 'submit' && request.kind === 'verify' && !request.evidence.length) throw new WorkflowError('Баталгаажуулах хүсэлтэд нотолгоо шаардлагатай')
  if ((action === 'reject' || action === 'ask-info') && !note?.trim()) throw new WorkflowError('Шалтгаан бичнэ үү')
  return {
    request: {
      ...request, status: rule.to, updatedAt: at,
      ...(rule.by === 'admin' && { reviewedBy: actor.id }), ...(note && rule.by === 'admin' && { reviewNote: note }),
    },
    audit: {
      id: `${request.id}:${at}:${action}`, actorId: actor.id, action, entityType: 'changeRequests', entityId: request.id,
      before: { status: request.status }, after: { status: rule.to, ...(note && { note }) }, at,
    },
  }
}

/** Хадгалалтын интерфэйс. Firestore хэрэгжүүлэлтийг security rules + emulator тесттэй хамт нэмнэ. */
export interface ModerationStore {
  get(id: string): Promise<ChangeRequest | undefined>
  list(status?: RequestStatus): Promise<ChangeRequest[]>
  /** Хүсэлт, audit хоёрыг нэг transaction-д бичнэ. */
  commit(request: ChangeRequest, audit: AuditEntry): Promise<void>
  history(requestId: string): Promise<AuditEntry[]>
}

export function memoryStore(initial: ChangeRequest[] = []): ModerationStore {
  const requests = new Map(initial.map((r) => [r.id, r]))
  const log: AuditEntry[] = []
  return {
    get: async (id) => requests.get(id),
    list: async (status) => [...requests.values()].filter((r) => !status || r.status === status),
    commit: async (request, audit) => { requests.set(request.id, request); log.push(audit) },
    history: async (id) => log.filter((a) => a.entityId === id),
  }
}
