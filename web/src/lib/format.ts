/** Zincirde değerler tam sayıdır: gerçek değer × SCALE. Örnek: %1,55 metan → 155. */
export const SCALE = 100

export function toScaled(value: number): bigint {
  return BigInt(Math.round(value * SCALE))
}

export function fromScaled(value: bigint): number {
  return Number(value) / SCALE
}

const valueFormat = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** Ölçeklenmiş değeri "1,55" biçiminde yazar. */
export function formatValue(value: bigint): string {
  return valueFormat.format(fromScaled(value))
}

/** "0x1234…cdef" */
export function shortAddress(address: string): string {
  return `${address.slice(0, 6)}…${address.slice(-4)}`
}

/** Saniyeyi "4 sn", "2 dk 05 sn", "1 sa 03 dk" biçiminde yazar. */
export function formatDuration(totalSeconds: number | bigint): string {
  const s = Math.max(0, Number(totalSeconds))
  if (s < 60) return `${s} sn`
  if (s < 3600) return `${Math.floor(s / 60)} dk ${String(s % 60).padStart(2, '0')} sn`
  return `${Math.floor(s / 3600)} sa ${String(Math.floor((s % 3600) / 60)).padStart(2, '0')} dk`
}

const clockFormat = new Intl.DateTimeFormat('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })

/** Zincir zaman damgasını (saniye) yerel saat olarak yazar: "14:02:11". */
export function formatClock(timestampSeconds: number | bigint): string {
  return clockFormat.format(new Date(Number(timestampSeconds) * 1000))
}

const monFormat = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 3, maximumFractionDigits: 3 })

/** wei cinsinden bakiyeyi "1,250 MON" biçiminde yazar. */
export function formatMon(wei: bigint): string {
  return `${monFormat.format(Number(wei) / 1e18)} MON`
}
