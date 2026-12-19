import { useEffect, useRef, useState } from 'react'

export type Polled<T> = {
  /** Son başarılı sonuç; ilk cevap gelene kadar `undefined`. */
  data: T | undefined
  /** Son denemenin hatası; başarılı denemede `null` olur. */
  error: Error | null
}

/**
 * `fn`'i `intervalMs` aralıkla çağırır. Önceki çağrı bitmeden yenisini başlatmaz
 * (RPC sınırı yaklaşık 20 istek/sn). `enabled` false ise durur.
 */
export function usePolling<T>(fn: () => Promise<T>, intervalMs: number, enabled = true): Polled<T> {
  const [state, setState] = useState<Polled<T>>({ data: undefined, error: null })
  const fnRef = useRef(fn)
  useEffect(() => {
    fnRef.current = fn
  })

  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    let busy = false

    const tick = async () => {
      if (busy) return
      busy = true
      try {
        const data = await fnRef.current()
        if (!cancelled) setState({ data, error: null })
      } catch (e) {
        if (!cancelled) setState((prev) => ({ data: prev.data, error: e instanceof Error ? e : new Error(String(e)) }))
      } finally {
        busy = false
      }
    }

    void tick()
    const timer = setInterval(() => void tick(), intervalMs)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [intervalMs, enabled])

  return state
}
