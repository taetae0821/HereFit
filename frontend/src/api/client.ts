/** 모든 API 호출이 지나는 곳: CSRF 헤더, 오류 형식, 네트워크 오류를 공통 처리한다. */
export class ApiError extends Error {
  status: number
  code: string
  fields: { field: string; message: string }[]
  constructor(status: number, code: string, message: string, fields: { field: string; message: string }[] = []) {
    super(message)
    this.status = status
    this.code = code
    this.fields = fields
  }
}

const cookie = (name: string) => document.cookie.split('; ').find((c) => c.startsWith(`${name}=`))?.slice(name.length + 1)

let onExpired: (() => void) | null = null
/** 로그인 상태로 알고 있었는데 401이 오면 호출된다. */
export function setSessionExpiredHandler(fn: () => void) { onExpired = fn }

async function send(method: string, path: string, body: unknown, signal: AbortSignal | undefined): Promise<Response> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (method !== 'GET') {
    // 토큰 쿠키가 아직 없으면 한 번 받아온다
    if (!cookie('XSRF-TOKEN')) await fetch('/api/auth/me', { credentials: 'same-origin' })
    const token = cookie('XSRF-TOKEN')
    if (token) headers['X-XSRF-TOKEN'] = decodeURIComponent(token)
  }
  return fetch(path, { method, headers, credentials: 'same-origin', signal, body: body === undefined ? undefined : JSON.stringify(body) })
}

export async function request<T>(method: string, path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  let res: Response
  try {
    res = await send(method, path, body, signal)
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw e
    throw new ApiError(0, 'NETWORK', '서버에 연결할 수 없습니다. 네트워크와 서버 상태를 확인해 주세요.')
  }
  if (res.status === 204) return undefined as T
  const text = await res.text()
  let data: unknown = null
  try { data = text ? JSON.parse(text) : null } catch { /* JSON이 아니면 아래에서 일반 오류로 처리 */ }
  if (res.ok && data !== null) return data as T
  const err = (data ?? {}) as { code?: string; message?: string; fields?: { field: string; message: string }[] }
  if (res.status === 401 && err.code === 'UNAUTHENTICATED') onExpired?.()
  throw new ApiError(res.status, err.code ?? 'UNKNOWN', err.message ?? '서버가 응답하지 않습니다. 잠시 후 다시 시도해 주세요.', err.fields)
}

export const errorMessage = (e: unknown) => (e instanceof ApiError ? e.message : '알 수 없는 오류가 발생했습니다.')
