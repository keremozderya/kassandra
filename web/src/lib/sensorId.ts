import { useCallback, useSyncExternalStore } from 'react'

/**
 * Aktif sensör kimliği. localStorage'da tutulur; adres çubuğunda `?sensor=3` varsa onu alır.
 * Tüm sayfalar aynı sensörü görsün diye tek yerden okunur.
 */
const STORAGE_KEY = 'acik-alarm:sensorId'
const CHANGE_EVENT = 'acik-alarm:sensorId'

const fromUrl = new URLSearchParams(window.location.search).get('sensor')
if (fromUrl && /^\d+$/.test(fromUrl)) localStorage.setItem(STORAGE_KEY, fromUrl)

function subscribe(onChange: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, onChange)
  window.addEventListener('storage', onChange)
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange)
    window.removeEventListener('storage', onChange)
  }
}

function getSnapshot(): string | null {
  return localStorage.getItem(STORAGE_KEY)
}

export function setActiveSensorId(id: bigint): void {
  localStorage.setItem(STORAGE_KEY, id.toString())
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

/** `[id, setId]`. Sensör seçilmediyse id `null`. */
export function useActiveSensorId(): [bigint | null, (id: bigint) => void] {
  const raw = useSyncExternalStore(subscribe, getSnapshot)
  const set = useCallback((id: bigint) => setActiveSensorId(id), [])
  return [raw ? BigInt(raw) : null, set]
}
