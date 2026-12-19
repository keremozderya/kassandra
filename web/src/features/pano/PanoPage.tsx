import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { IS_CONTRACT_SET } from '../../chain/contract'
import { getBurnerAddress, type Role } from '../../lib/burner'
import { errorMessage, sendAndWait } from '../../lib/clients'
import { formatClock, formatDuration, formatValue } from '../../lib/format'
import {
  isSafeValue,
  readIncidents,
  readSensorCount,
  readSensorSnapshot,
  REJECT_REASONS,
  type IncidentWithId,
  type LiveStatus,
  type Sensor,
} from '../../lib/reads'
import { useActiveSensorId } from '../../lib/sensorId'
import {
  AddressLink,
  Button,
  DataList,
  DataRow,
  EmptyState,
  Notice,
  PageHeader,
  Panel,
  StatusLamp,
  TxLink,
  type Tone,
} from '../../lib/ui'
import { usePolling } from '../../lib/usePolling'
import { ReadingChart, type ChartPoint } from './ReadingChart'

const MAX_POINTS = 120

type ActionResult = { tone: Tone; text: string; hash?: string }

export default function PanoPage() {
  const [sensorId, setSensorId] = useActiveSensorId()
  const count = usePolling(readSensorCount, 5000, IS_CONTRACT_SET && sensorId === null)

  // İlk ziyaret: sensör seçilmemişse en son kaydedilen sensör açılır; ziyaretçi boş ekran görmez.
  useEffect(() => {
    if (sensorId === null && count.data !== undefined && count.data > 0n) setSensorId(count.data)
  }, [sensorId, count.data, setSensorId])

  if (!IS_CONTRACT_SET) {
    return <PageHeader title="Pano" description="Sözleşme adresi ayarlanınca sensörün canlı durumu burada görünür." />
  }
  if (sensorId === null) {
    if (count.data === undefined || count.data > 0n) {
      return (
        <>
          <PageHeader title="Pano" />
          {count.error ? (
            <Notice tone="alarm">Sözleşme okunamadı: {errorMessage(count.error)}</Notice>
          ) : (
            <Notice>Sensörler zincirden okunuyor.</Notice>
          )}
        </>
      )
    }
    return (
      <>
        <PageHeader title="Pano" />
        <EmptyState
          title="Henüz kayıtlı sensör yok"
          action={
            <Link to="/kurulum" className="underline decoration-line-strong hover:decoration-ink">
              Kurulum sayfasına git
            </Link>
          }
        >
          Pano bir sensörün canlı durumunu, açık olayını ve olay geçmişini gösterir. İlk sensörü Kurulum sayfasında
          kaydedebilirsin.
        </EmptyState>
      </>
    )
  }
  return <SensorBoard key={sensorId.toString()} sensorId={sensorId} />
}

function SensorBoard({ sensorId }: { sensorId: bigint }) {
  const snapshot = usePolling(() => readSensorSnapshot(sensorId), 1000)
  const incidents = usePolling(() => readIncidents(sensorId), 1500)
  const points = useReadingHistory(snapshot.data?.sensor)
  // Kapatma sonucu burada tutulur: olay kapanıp panel değişse de mesaj ekranda kalır.
  const [result, setResult] = useState<ActionResult | null>(null)

  if (!snapshot.data) {
    return (
      <>
        <PageHeader title={`Sensör ${sensorId.toString()}`} />
        {snapshot.error ? (
          <Notice tone="alarm">
            Sensör okunamadı: {errorMessage(snapshot.error)} Numara yanlışsa Kurulum sayfasından başka bir sensör seç.
          </Notice>
        ) : (
          <Notice>Sensör zincirden okunuyor.</Notice>
        )}
      </>
    )
  }

  const { sensor, live } = snapshot.data
  const active = incidents.data?.find((incident) => incident.id === sensor.activeIncidentId)

  return (
    <>
      <PageHeader
        title={sensor.name}
        description={
          <>
            Sensör {sensorId.toString()}. Güvenli aralık{' '}
            <span className="tabular text-ink">
              {formatValue(sensor.minValue)} – {formatValue(sensor.maxValue)} {sensor.unit}
            </span>
            . Bu sayfa cüzdan gerektirmez; herkes aynı kaydı görür.
          </>
        }
      />

      {snapshot.error ? (
        <div className="mb-6">
          <Notice tone="warn">Son okuma başarısız oldu, ekrandaki değerler eski olabilir: {errorMessage(snapshot.error)}</Notice>
        </div>
      ) : null}

      <div className="grid gap-6">
        <StatusBand sensor={sensor} live={live} />

        <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start">
          <Panel title="Ölçümler">
            {points.length === 0 ? (
              <p className="text-muted">Bu sensörden henüz ölçüm gelmedi. Sensör sayfasında benzetimi başlat.</p>
            ) : (
              <ReadingChart points={points} minValue={sensor.minValue} maxValue={sensor.maxValue} unit={sensor.unit} />
            )}
          </Panel>

          {sensor.activeIncidentId !== 0n ? (
            <OpenIncident sensorId={sensorId} sensor={sensor} live={live} incident={active} result={result} onResult={setResult} />
          ) : (
            <Panel title="Açık olay">
              <p className="text-muted">
                Açık olay yok. Değer güvenli aralığın dışına çıkarsa ya da sensör {formatDuration(sensor.silenceAfter)}{' '}
                boyunca susarsa burada bir olay açılır ve iki taraf onaylamadan kapanmaz.
              </p>
              {result ? (
                <div className="mt-4">
                  <ResultNotice result={result} />
                </div>
              ) : null}
            </Panel>
          )}
        </div>

        <IncidentHistory sensor={sensor} incidents={incidents.data} error={incidents.error} />
        <SensorParties sensor={sensor} />
      </div>
    </>
  )
}

/** Sayfa açıkken okunan ölçümleri biriktirir; zincirdeki ölçüm sayısı değiştikçe yeni nokta ekler. */
function useReadingHistory(sensor: Sensor | undefined): ChartPoint[] {
  const [points, setPoints] = useState<ChartPoint[]>([])
  const lastCount = useRef<bigint | null>(null)

  const count = sensor?.readingCount
  const value = sensor?.lastValue
  useEffect(() => {
    if (count === undefined || value === undefined || count === 0n) return
    if (lastCount.current === count) return
    lastCount.current = count
    setPoints((prev) => [...prev, { value, count }].slice(-MAX_POINTS))
  }, [count, value])

  return points
}

function StatusBand({ sensor, live }: { sensor: Sensor; live: LiveStatus }) {
  const hasReading = sensor.readingCount > 0n
  const safe = isSafeValue(sensor, sensor.lastValue)

  let tone: Tone = 'ok'
  let label = 'Normal'
  let detail = 'Veri geliyor, değer güvenli aralıkta.'
  if (live.incidentOpen) {
    tone = 'alarm'
    label = 'Alarm'
    detail = live.dataStale
      ? 'Olay açık ve sensörden veri gelmiyor.'
      : safe
        ? 'Olay açık. Değer güvenli aralığa döndü; kapatma iki tarafın onayını bekliyor.'
        : 'Olay açık. Değer güvenli aralığın dışında.'
  } else if (live.dataStale) {
    tone = 'warn'
    label = 'Veri yok'
    detail = 'Sensör sustu. Kesinti zincire bildirilince olay açılır; bunu herkes bildirebilir.'
  } else if (!hasReading) {
    tone = 'neutral'
    label = 'Ölçüm bekleniyor'
    detail = 'Sensör kayıtlı, henüz ölçüm göndermedi.'
  }

  return (
    <Panel tone={tone === 'neutral' ? undefined : tone}>
      <div className="grid gap-x-10 gap-y-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
        <div aria-live="polite">
          <StatusLamp tone={tone} label={label} size="lg" pulse={live.incidentOpen} />
          <p className="mt-2 max-w-[52ch] text-muted">{detail}</p>
          <p className={`tabular mt-4 text-sm ${live.dataStale ? 'text-warn' : 'text-muted'}`}>
            Son veri {formatDuration(live.secondsSinceLastReading)} önce
            {hasReading ? ` (${formatClock(sensor.lastReadingAt)})` : ''}. Sessizlik sınırı{' '}
            {formatDuration(sensor.silenceAfter)}.
          </p>
          <SilenceMeter seconds={Number(live.secondsSinceLastReading)} limit={sensor.silenceAfter} />
        </div>
        <div className="md:text-right">
          <div className="text-sm text-muted">Son değer</div>
          <div className="mt-1 flex items-baseline gap-3 md:justify-end">
            <span className={`tabular text-reading leading-none font-semibold tracking-tight ${hasReading && !safe ? 'text-alarm' : 'text-ink'}`}>
              {hasReading ? formatValue(sensor.lastValue) : '—'}
            </span>
            <span className="text-lg text-muted">{sensor.unit}</span>
          </div>
          {hasReading ? <ThresholdGauge sensor={sensor} /> : null}
          <div className="tabular mt-2 text-sm text-muted">
            Üst eşik {formatValue(sensor.maxValue)} · {sensor.readingCount.toString()} ölçüm
          </div>
        </div>
      </div>
    </Panel>
  )
}

/** Değerin güvenli aralığa göre yeri. Dikey çizgi üst eşiktir; dolgu eşiği geçince kırmızıya döner. */
function ThresholdGauge({ sensor }: { sensor: Sensor }) {
  const span = Number(sensor.maxValue - sensor.minValue) || 1
  const lo = Number(sensor.minValue)
  const hi = Number(sensor.maxValue) + span * 2
  const clamp = (v: number) => Math.min(100, Math.max(0, ((v - lo) / (hi - lo)) * 100))
  const value = clamp(Number(sensor.lastValue))
  const threshold = clamp(Number(sensor.maxValue))
  const safe = isSafeValue(sensor, sensor.lastValue)
  return (
    <div className="relative mt-3 ml-auto h-2 w-full max-w-72 rounded-full bg-canvas/70" aria-hidden="true">
      <div
        className={`h-full rounded-full transition-[width] duration-200 ${safe ? 'bg-ok' : 'bg-alarm'}`}
        style={{ width: `${Math.max(value, 2)}%` }}
      />
      <div className="absolute -top-1 h-4 w-px bg-ink" style={{ left: `${threshold}%` }} />
    </div>
  )
}

/** Son veriden bu yana geçen sürenin sessizlik sınırına oranı. Dolduğunda sensör "sessiz" sayılır. */
function SilenceMeter({ seconds, limit }: { seconds: number; limit: number }) {
  const ratio = Math.min(1, seconds / limit)
  return (
    <div
      className="mt-2 h-1.5 w-full max-w-72 rounded-full bg-canvas/70"
      role="progressbar"
      aria-label="Sessizlik sınırına kalan"
      aria-valuemin={0}
      aria-valuemax={limit}
      aria-valuenow={Math.min(seconds, limit)}
    >
      <div
        className={`h-full rounded-full transition-[width] duration-200 ${ratio >= 1 ? 'bg-warn' : 'bg-muted'}`}
        style={{ width: `${ratio * 100}%` }}
      />
    </div>
  )
}

/** Demonun ana anı: işletmenin tek başına kapatma denemesi reddedilir ve bu kayıt silinemez. */
function RejectedAttempts({ count }: { count: number }) {
  if (count === 0) {
    return <p className="mt-4 text-sm text-muted">Reddedilen kapatma denemesi yok.</p>
  }
  return (
    <p className="mt-4 rounded border border-alarm/70 bg-canvas/60 px-4 py-3">
      <span className="tabular font-semibold text-alarm">{count} kapatma denemesi reddedildi.</span>{' '}
      <span className="text-sm text-muted">Her deneme zincirde kayıtlı; silinemez.</span>
    </p>
  )
}

/** Küçük sayılar için parçalı ilerleme: kaç güvenli ölçüm doldu. */
function Segments({ filled, total }: { filled: number; total: number }) {
  if (total > 12) return null
  return (
    <span className="ml-1 inline-flex gap-1" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={`h-1.5 w-4 rounded-full ${i < filled ? 'bg-ok' : 'bg-line-strong'}`} />
      ))}
    </span>
  )
}

function ResultNotice({ result }: { result: ActionResult }) {
  return (
    <Notice tone={result.tone}>
      {result.text} {result.hash ? <TxLink hash={result.hash}>İşlemi gör</TxLink> : null}
    </Notice>
  )
}

function OpenIncident(props: {
  sensorId: bigint
  sensor: Sensor
  live: LiveStatus
  incident: IncidentWithId | undefined
  result: ActionResult | null
  onResult: (result: ActionResult | null) => void
}) {
  const { sensorId, sensor, live, incident, result, onResult: setResult } = props
  const [busy, setBusy] = useState<Role | null>(null)

  const approve = async (role: 'operator' | 'representative') => {
    setBusy(role)
    setResult(null)
    try {
      const sent = await sendAndWait(role, { functionName: 'approveClose', args: [sensorId] })
      const rejected = sent.events.find((event) => event.eventName === 'CloseRejected')
      const closed = sent.events.some((event) => event.eventName === 'IncidentClosed')
      if (rejected) {
        setResult({
          tone: 'alarm',
          text: `Sözleşme kapatmayı reddetti. ${REJECT_REASONS[rejected.args.reason] ?? ''} Deneme kayda geçti.`,
          hash: sent.hash,
        })
      } else if (closed) {
        setResult({ tone: 'ok', text: 'İki onay tamamlandı, olay kapandı. Kayıt geçmişte duruyor.', hash: sent.hash })
      } else {
        setResult({ tone: 'neutral', text: 'Onay kaydedildi. Olay, diğer taraf da onaylayınca kapanır.', hash: sent.hash })
      }
    } catch (e) {
      setResult({ tone: 'alarm', text: errorMessage(e) })
    } finally {
      setBusy(null)
    }
  }

  const isOperator = getBurnerAddress('operator') === sensor.operator
  const isRepresentative = getBurnerAddress('representative') === sensor.representative
  const cleanEnough = sensor.cleanStreak >= sensor.cleanReadingsToClose

  return (
    <Panel title={`Açık olay${incident ? ` #${incident.id.toString()}` : ''}`} tone="alarm">
      {incident ? (
        <DataList>
          <DataRow label="Açıldı">{formatClock(incident.openedAt)}</DataRow>
          <DataRow label="Neden">{incidentCause(incident)}</DataRow>
          <DataRow label="En kötü değer">
            {formatValue(incident.worstValue)} {sensor.unit}
          </DataRow>
          <DataRow label="İşletme onayı">{incident.operatorApproved ? 'Verdi' : 'Vermedi'}</DataRow>
          <DataRow label="Temsilci onayı">{incident.representativeApproved ? 'Verdi' : 'Vermedi'}</DataRow>
        </DataList>
      ) : (
        <p className="text-muted">Olay ayrıntıları okunuyor.</p>
      )}

      {incident ? <RejectedAttempts count={incident.rejectedCloseAttempts} /> : null}

      <h3 className="mt-6 text-sm font-medium">Kapatma koşulları</h3>
      <ul className="mt-2 grid gap-1.5 text-sm">
        <Condition met={!live.dataStale}>Veri güncel</Condition>
        <Condition met={cleanEnough}>
          Art arda güvenli ölçüm: {Math.min(sensor.cleanStreak, sensor.cleanReadingsToClose)} / {sensor.cleanReadingsToClose}
          <Segments filled={Math.min(sensor.cleanStreak, sensor.cleanReadingsToClose)} total={sensor.cleanReadingsToClose} />
        </Condition>
        <Condition met={incident?.operatorApproved ?? false}>İşletme onayı</Condition>
        <Condition met={incident?.representativeApproved ?? false}>Temsilci onayı</Condition>
      </ul>

      <div className="mt-5 flex flex-wrap gap-3">
        <Button variant="danger" loading={busy === 'operator'} disabled={busy !== null || !isOperator} onClick={() => void approve('operator')}>
          İşletme olarak kapatmayı onayla
        </Button>
        <Button loading={busy === 'representative'} disabled={busy !== null || !isRepresentative} onClick={() => void approve('representative')}>
          Temsilci olarak kapatmayı onayla
        </Button>
      </div>
      {!isOperator || !isRepresentative ? (
        <p className="mt-3 text-sm text-muted">
          Bu tarayıcıdaki cüzdan sensörün {!isOperator && !isRepresentative ? 'işletmesi ya da temsilcisi' : !isOperator ? 'işletmesi' : 'temsilcisi'} değil;
          o düğme kapalı. Onayı yalnızca sensöre kayıtlı adresler verebilir.
        </p>
      ) : null}

      {result ? (
        <div className="mt-4">
          <ResultNotice result={result} />
        </div>
      ) : null}
    </Panel>
  )
}

function Condition(props: { met: boolean; children: ReactNode }) {
  return (
    <li className="flex items-center gap-2.5">
      <svg viewBox="0 0 16 16" className={`size-4 shrink-0 ${props.met ? 'text-ok' : 'text-faint'}`} aria-hidden="true">
        {props.met ? (
          <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        ) : (
          <circle cx="8" cy="8" r="5" fill="none" stroke="currentColor" strokeWidth="1.5" />
        )}
      </svg>
      <span className={props.met ? 'text-ink' : 'text-muted'}>{props.children}</span>
      <span className="sr-only">{props.met ? '(sağlandı)' : '(sağlanmadı)'}</span>
    </li>
  )
}

function incidentCause(incident: IncidentWithId): string {
  if (incident.thresholdBreached && incident.silenceReported) return 'Eşik aşımı ve veri kesintisi'
  return incident.thresholdBreached ? 'Eşik aşımı' : 'Veri kesintisi'
}

function IncidentHistory(props: { sensor: Sensor; incidents: IncidentWithId[] | undefined; error: Error | null }) {
  const { sensor, incidents, error } = props
  return (
    <Panel title="Olay geçmişi">
      {error && !incidents ? <Notice tone="warn">Geçmiş okunamadı: {errorMessage(error)}</Notice> : null}
      {incidents && incidents.length === 0 ? (
        <p className="text-muted">Bu sensörde henüz olay olmadı. Açılan her olay, kapansa bile burada kalır.</p>
      ) : null}
      {incidents && incidents.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="tabular w-full min-w-[640px] text-left text-sm">
            <thead className="text-muted">
              <tr className="border-b border-line">
                <th scope="col" className="py-2 pr-4 font-medium">Olay</th>
                <th scope="col" className="py-2 pr-4 font-medium">Açıldı</th>
                <th scope="col" className="py-2 pr-4 font-medium">Kapandı</th>
                <th scope="col" className="py-2 pr-4 font-medium">Neden</th>
                <th scope="col" className="py-2 pr-4 text-right font-medium">En kötü değer</th>
                <th scope="col" className="py-2 text-right font-medium">Reddedilen deneme</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/70">
              {incidents.map((incident) => (
                <tr key={incident.id.toString()}>
                  <td className="py-2.5 pr-4 font-mono">#{incident.id.toString()}</td>
                  <td className="py-2.5 pr-4">{formatClock(incident.openedAt)}</td>
                  <td className="py-2.5 pr-4">
                    {incident.closedAt === 0n ? (
                      <StatusLamp tone="alarm" label="Açık" />
                    ) : (
                      `${formatClock(incident.closedAt)} (${formatDuration(incident.closedAt - incident.openedAt)} sürdü)`
                    )}
                  </td>
                  <td className="py-2.5 pr-4">{incidentCause(incident)}</td>
                  <td className="py-2.5 pr-4 text-right font-mono">
                    {formatValue(incident.worstValue)} {sensor.unit}
                  </td>
                  <td className={`py-2.5 text-right font-mono ${incident.rejectedCloseAttempts > 0 ? 'font-semibold text-alarm' : ''}`}>
                    {incident.rejectedCloseAttempts}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {!incidents && !error ? <p className="text-muted">Geçmiş okunuyor.</p> : null}
    </Panel>
  )
}

function SensorParties({ sensor }: { sensor: Sensor }) {
  return (
    <Panel title="Taraflar ve kurallar">
      <div className="grid gap-x-10 md:grid-cols-2">
        <DataList>
          <DataRow label="İşletme">
            <AddressLink address={sensor.operator} />
          </DataRow>
          <DataRow label="Bağımsız temsilci">
            <AddressLink address={sensor.representative} />
          </DataRow>
          <DataRow label="Veri gönderen anahtar">
            <AddressLink address={sensor.reporter} />
          </DataRow>
        </DataList>
        <DataList>
          <DataRow label="Sessizlik sınırı">{formatDuration(sensor.silenceAfter)}</DataRow>
          <DataRow label="Kapatmak için güvenli ölçüm">{sensor.cleanReadingsToClose} art arda</DataRow>
          <DataRow label="Kapatmak için onay">İşletme ve temsilci birlikte</DataRow>
        </DataList>
      </div>
    </Panel>
  )
}
