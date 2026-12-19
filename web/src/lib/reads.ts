import type { Address, ReadContractReturnType } from 'viem'
import { OPEN_ALARM_ADDRESS, openAlarmAbi } from '../chain/contract'
import { publicClient } from './clients'

export type Sensor = ReadContractReturnType<typeof openAlarmAbi, 'getSensor'>
export type Incident = ReadContractReturnType<typeof openAlarmAbi, 'getIncident'>
export type IncidentWithId = Incident & { id: bigint }

export type LiveStatus = {
  incidentOpen: boolean
  /** `silenceAfter` süresi doldu: veri bayat. İşlem gerekmeden, okuma anında hesaplanır. */
  dataStale: boolean
  secondsSinceLastReading: bigint
  /** Kapatma koşulları sağlanıyor (veri güncel, yeterli güvenli ölçüm var). */
  canClose: boolean
}

export type SensorSnapshot = { sensor: Sensor; live: LiveStatus }

/** `CloseRejected` event'indeki neden kodları. */
export const REJECT_REASONS: Record<number, string> = {
  1: 'Veri bayat: sensörden güncel ölçüm gelmiyor.',
  2: 'Yeterli güvenli ölçüm yok: değer hâlâ güvenli aralığa dönmedi.',
}

const base = { address: OPEN_ALARM_ADDRESS, abi: openAlarmAbi } as const

export function readSensor(sensorId: bigint): Promise<Sensor> {
  return publicClient.readContract({ ...base, functionName: 'getSensor', args: [sensorId] })
}

export async function readLiveStatus(sensorId: bigint): Promise<LiveStatus> {
  const [incidentOpen, dataStale, secondsSinceLastReading, canClose] = await publicClient.readContract({
    ...base,
    functionName: 'liveStatus',
    args: [sensorId],
  })
  return { incidentOpen, dataStale, secondsSinceLastReading, canClose }
}

/** Sensör kaydı ve canlı durum birlikte. Pano ve izleyici saniyede bir bunu okur. */
export async function readSensorSnapshot(sensorId: bigint): Promise<SensorSnapshot> {
  const [sensor, live] = await Promise.all([readSensor(sensorId), readLiveStatus(sensorId)])
  return { sensor, live }
}

export function readIncident(incidentId: bigint): Promise<Incident> {
  return publicClient.readContract({ ...base, functionName: 'getIncident', args: [incidentId] })
}

/** Sensörün olayları, en yeni en üstte. Geçmiş log'dan değil depodan okunur (RPC log aralığı 100 blok). */
export async function readIncidents(sensorId: bigint, limit = 20): Promise<IncidentWithId[]> {
  const ids = await publicClient.readContract({ ...base, functionName: 'incidentIdsOf', args: [sensorId] })
  const latest = [...ids].reverse().slice(0, limit)
  const incidents = await Promise.all(latest.map((id) => readIncident(id)))
  return incidents.map((incident, i) => ({ ...incident, id: latest[i] }))
}

export function readSensorCount(): Promise<bigint> {
  return publicClient.readContract({ ...base, functionName: 'sensorCount' })
}

export type SensorListItem = SensorSnapshot & { id: bigint }

/** Zincirdeki sensörler ve canlı durumları, en yeni en üstte. Okumalar tek istekte birleşir (multicall). */
export async function readAllSensors(limit = 50): Promise<SensorListItem[]> {
  const count = await readSensorCount()
  const ids: bigint[] = []
  for (let id = count; id >= 1n && ids.length < limit; id--) ids.push(id)
  const snapshots = await Promise.all(ids.map((id) => readSensorSnapshot(id)))
  return snapshots.map((snapshot, i) => ({ ...snapshot, id: ids[i] }))
}

export function readBalance(address: Address): Promise<bigint> {
  return publicClient.getBalance({ address })
}

/** Değer sensörün güvenli aralığında mı. */
export function isSafeValue(sensor: Pick<Sensor, 'minValue' | 'maxValue'>, value: bigint): boolean {
  return value >= sensor.minValue && value <= sensor.maxValue
}
