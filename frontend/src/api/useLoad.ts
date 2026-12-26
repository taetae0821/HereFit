import { useCallback, useEffect, useState } from 'react'
import { errorMessage } from './client.ts'

/** 조회용 훅. deps 가 바뀌면 이전 요청을 취소하고, 새 결과가 올 때까지 이전 데이터를 유지한다. */
export function useLoad<T>(load: (signal: AbortSignal) => Promise<T>, deps: unknown[]) {
  const [state, set] = useState<{ data: T | null; error: string | null; loading: boolean }>({ data: null, error: null, loading: true })
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const c = new AbortController()
    set((s) => ({ ...s, loading: true, error: null }))
    load(c.signal).then(
      (data) => { if (!c.signal.aborted) set({ data, error: null, loading: false }) },
      (e) => { if (!c.signal.aborted) set({ data: null, error: errorMessage(e), loading: false }) },
    )
    return () => c.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, attempt])
  const retry = useCallback(() => setAttempt((n) => n + 1), [])
  return { ...state, retry }
}
