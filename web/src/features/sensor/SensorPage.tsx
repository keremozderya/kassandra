import { useEffect, useRef, useState } from 'react'
import { IS_CONTRACT_SET } from '../../chain/contract'
import { getBurnerAddress } from '../../lib/burner'
import { errorMessage, readingGas, sendAndWait } from '../../lib/clients'
import { formatClock, formatValue, toScaled } from '../../lib/format'
import { isSafeValue, readSensorSnapshot, type Sensor } from '../../lib/reads'
import { useActiveSensorId } from '../../lib/sensorId'
import {
  AddressLink,
  Button,
  DataList,
  DataRow,
  EmptyState,
  Field,
  Mono,
  Notice,
  PageHeader,
  Panel,
  StatusLamp,
  TxLink,
} from '../../lib/ui'
import { usePolling } from '../../lib/usePolling'

const SEND_INTERVAL_MS = 1000
const MAX_FAILURES_IN_A_ROW = 3
const MAX_LIST = 12
const MEDIAN_WINDOW = 50

const SLIDER_MIN = 0
const SLIDER_MAX = 3
const PRESET_SAFE = 0.4
const PRESET_DANGER = 2

const RAMP_STEPS = 7
const RAMP_HIGH = 1.6
const RAMP_LOW = 0.4

type SentReading = {
  n: number
  value: bigint
  hash: string
  ms: number
  at: number
  safe: boolean
}

/** Başlangıçtan hedefe yumuşak geçiş: yavaş başlar, ortada hızlanır, hedefte yavaşlar. Son adım tam hedeftir. */
function rampValues(from: number, to: number): number[] {
  return Array.from({ length: RAMP_STEPS }, (_, i) => {
    const t = (i + 1) / RAMP_STEPS
    return Math.round((from + (to - from) * t * t * (3 - 2 * t)) * 100) / 100
  })
}

function median(values: number[]): number | null {
  if (values.length === 0) return null
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2)
}

export default function SensorPage() {
  const [sensorId] = useActiveSensorId()

  return (
    <>
      <PageHeader
        title="Sensör benzetimi"
        description="Gerçek sensör yerine geçer: sürgüdeki değeri saniyede bir zincire yazar. Sürgüyü güvenli aralığın üstüne çıkarınca alarm açılır."
      />
      {!IS_CONTRACT_SET ? (
        <Notice tone="warn">
          Sözleşme adresi henüz ayarlı değil. Yerelde denemek için <Mono>web/.env.example</Mono> içindeki anvil adımlarını izle.
        </Notice>
      ) : sensorId === null ? (
        <EmptyState
          title="Önce bir sensör seç"
          action={
            <a href="#/kurulum" className="text-sm underline decoration-line-strong hover:decoration-ink">
              Kurulum sayfasına git
            </a>
          }
        >
          Benzetim kayıtlı bir sensöre veri gönderir. Kurulum sayfasında sensörü kaydet ya da var olan birini seç.
        </EmptyState>
      ) : (
        <Simulator key={sensorId.toString()} sensorId={sensorId} />
      )}
    </>
  )
}

function Simulator(props: { sensorId: bigint }) {
  const { sensorId } = props
  const [value, setValue] = useState(PRESET_SAFE)
  const [running, setRunning] = useState(false)
  const [sent, setSent] = useState<SentReading[]>([])
  const [total, setTotal] = useState(0)
  const [failed, setFailed] = useState(0)
  const [lastError, setLastError] = useState<string | null>(null)
  const [stoppedByErrors, setStoppedByErrors] = useState(false)
  const [rampTarget, setRampTarget] = useState<number | null>(null)

  // Zamanlayıcı içinden güncel değerlere erişmek için.
  const valueRef = useRef(value)
  const sensorRef = useRef<Sensor | null>(null)
  const counterRef = useRef(0)
  const failuresRef = useRef(0)
  const busyRef = useRef(false)
  /** Senaryonun kalan adımları. Her gönderimde bir adım ilerler; böylece hiçbir adım atlanmaz. */
  const rampRef = useRef<number[]>([])

  const snapshot = usePolling(() => readSensorSnapshot(sensorId), 1000)
  const sensor = snapshot.data?.sensor
  const live = snapshot.data?.live

  useEffect(() => {
    valueRef.current = value
  }, [value])
  useEffect(() => {
    sensorRef.current = sensor ?? null
  }, [sensor])

  useEffect(() => {
    if (!running) return
    const tick = async () => {
      const current = sensorRef.current
      if (busyRef.current || !current) return
      busyRef.current = true
      const step = rampRef.current.shift()
      if (step !== undefined) {
        valueRef.current = step
        setValue(step)
        if (rampRef.current.length === 0) setRampTarget(null)
      }
      const scaled = toScaled(valueRef.current)
      const n = ++counterRef.current
      try {
        const result = await sendAndWait('reporter', {
          functionName: 'submitReading',
          args: [sensorId, scaled],
          gas: readingGas(current, scaled),
        })
        failuresRef.current = 0
        setLastError(null)
        setSent((prev) =>
          [{ n, value: scaled, hash: result.hash, ms: result.ms, at: Date.now() / 1000, safe: isSafeValue(current, scaled) }, ...prev].slice(
            0,
            MEDIAN_WINDOW,
          ),
        )
      } catch (e) {
        failuresRef.current += 1
        setFailed((f) => f + 1)
        setLastError(errorMessage(e))
        if (failuresRef.current >= MAX_FAILURES_IN_A_ROW) {
          rampRef.current = []
          setRampTarget(null)
          setRunning(false)
          setStoppedByErrors(true)
        }
      } finally {
        setTotal((t) => t + 1)
        busyRef.current = false
      }
    }
    void tick()
    const timer = setInterval(() => void tick(), SEND_INTERVAL_MS)
    return () => clearInterval(timer)
  }, [running, sensorId])

  const start = () => {
    failuresRef.current = 0
    setStoppedByErrors(false)
    cancelRamp()
    setRunning(true)
  }

  const cancelRamp = () => {
    rampRef.current = []
    setRampTarget(null)
  }

  const stop = () => {
    cancelRamp()
    setRunning(false)
  }

  /** Sürgü ve hazır değerler: süren senaryoyu keser. */
  const setManually = (next: number) => {
    cancelRamp()
    setValue(next)
  }

  const startRamp = (target: number) => {
    rampRef.current = rampValues(value, target)
    setRampTarget(target)
  }

  const reporterAddress = getBurnerAddress('reporter')
  const wrongReporter = sensor !== undefined && sensor.reporter.toLowerCase() !== reporterAddress.toLowerCase()
  const scaledValue = toScaled(value)
  const safe = sensor ? isSafeValue(sensor, scaledValue) : true
  const median50 = median(sent.map((s) => s.ms))

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,4fr)_minmax(0,5fr)] lg:items-start">
      <div className="grid content-start gap-6">
        <Panel
          title="Değer"
          actions={
            <StatusLamp
              tone={running ? 'ok' : 'neutral'}
              label={running ? 'Gönderiyor' : 'Durdu'}
              pulse={false}
            />
          }
        >
          <div className="tabular text-5xl font-semibold tracking-tight">
            {formatValue(scaledValue)} <span className="text-lg font-normal text-muted">{sensor?.unit ?? ''}</span>
          </div>
          <div className="mt-2 text-sm">
            {sensor ? (
              <span className={safe ? 'text-ok' : 'text-alarm'}>
                {safe ? 'Güvenli aralıkta' : 'Güvenli aralığın dışında: alarm açılır'}
              </span>
            ) : (
              <span className="text-muted">Sensör okunuyor…</span>
            )}
          </div>

          <div className="mt-6">
            <Field label="Ölçüm değeri">
              <input
                type="range"
                min={SLIDER_MIN}
                max={SLIDER_MAX}
                step={0.01}
                value={value}
                onChange={(e) => setManually(Number(e.target.value))}
                className="block w-full"
                aria-valuetext={formatValue(scaledValue)}
              />
            </Field>
            <div className="tabular mt-1 flex justify-between text-sm text-muted">
              <span>{SLIDER_MIN.toFixed(2).replace('.', ',')}</span>
              {sensor ? (
                <span>
                  güvenli: {formatValue(sensor.minValue)} – {formatValue(sensor.maxValue)}
                </span>
              ) : null}
              <span>{SLIDER_MAX.toFixed(2).replace('.', ',')}</span>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            {running ? (
              <Button variant="danger" onClick={stop}>
                Durdur
              </Button>
            ) : (
              <Button variant="primary" onClick={start} disabled={!sensor || wrongReporter}>
                Başlat
              </Button>
            )}
            <Button onClick={() => setManually(PRESET_SAFE)}>Normal ({PRESET_SAFE.toFixed(2).replace('.', ',')})</Button>
            <Button onClick={() => setManually(PRESET_DANGER)}>Tehlike ({PRESET_DANGER.toFixed(2).replace('.', ',')})</Button>
          </div>

          <div className="mt-3 flex flex-wrap gap-3">
            <Button onClick={() => startRamp(RAMP_HIGH)} disabled={!running || rampTarget === RAMP_HIGH || value >= RAMP_HIGH}>
              Kademeli yükselt ({formatValue(toScaled(RAMP_HIGH))})
            </Button>
            <Button onClick={() => startRamp(RAMP_LOW)} disabled={!running || rampTarget === RAMP_LOW || value <= RAMP_LOW}>
              Kademeli düşür ({formatValue(toScaled(RAMP_LOW))})
            </Button>
          </div>
          <p className="mt-2 text-sm text-muted">
            {rampTarget !== null
              ? `Değer ${formatValue(toScaled(rampTarget))} hedefine ${RAMP_STEPS} ölçümde ilerliyor.`
              : `Kademeli geçiş ${RAMP_STEPS} ölçüm sürer ve yalnızca gönderim açıkken çalışır.`}
          </p>

          <div className="mt-5 grid gap-3">
            {wrongReporter ? (
              <Notice tone="alarm">
                Bu tarayıcıdaki sensör cüzdanı bu sensörün veri göndericisi değil. Kurulum sayfasında sensörü bu cüzdanla kaydet ya da
                başka bir sensör seç.
              </Notice>
            ) : null}
            {stoppedByErrors ? (
              <Notice tone="alarm">
                Üst üste {MAX_FAILURES_IN_A_ROW} gönderim başarısız olduğu için benzetim durdu. {lastError} Sorunu giderip yeniden başlat.
              </Notice>
            ) : lastError ? (
              <Notice tone="warn">Son gönderim başarısız: {lastError}</Notice>
            ) : null}
            {snapshot.error && !sensor ? <Notice tone="warn">Sensör okunamadı: {errorMessage(snapshot.error)}</Notice> : null}
            <Notice>Her ölçüm bir işlemdir ve MON harcar. İşin bitince durdur.</Notice>
          </div>
        </Panel>

        <Panel title="Sensör">
          <DataList>
            <DataRow label="Ad">{sensor?.name ?? '…'}</DataRow>
            <DataRow label="Sensör numarası">
              <Mono>{sensorId.toString()}</Mono>
            </DataRow>
            <DataRow label="Gönderici cüzdan">
              <AddressLink address={reporterAddress} />
            </DataRow>
            <DataRow label="Zincirdeki son değer">
              {sensor && sensor.readingCount > 0n ? `${formatValue(sensor.lastValue)} ${sensor.unit}` : '—'}
            </DataRow>
            <DataRow label="Zincirdeki ölçüm sayısı">{sensor ? sensor.readingCount.toString() : '…'}</DataRow>
            <DataRow label="Açık olay">{live ? (live.incidentOpen ? 'Var' : 'Yok') : '…'}</DataRow>
          </DataList>
        </Panel>
      </div>

      <Panel title="Gönderilen ölçümler">
        <DataList>
          <DataRow label="Bu oturumda gönderim">
            {total} ({total - failed} başarılı{failed > 0 ? `, ${failed} hatalı` : ''})
          </DataRow>
          <DataRow label="Son onay süresi">{sent[0] ? `${sent[0].ms} ms` : '—'}</DataRow>
          <DataRow label={`Medyan onay süresi (son ${Math.min(sent.length, MEDIAN_WINDOW) || MEDIAN_WINDOW})`}>
            {median50 !== null ? `${median50} ms` : '—'}
          </DataRow>
        </DataList>

        {sent.length === 0 ? (
          <p className="mt-4 text-sm text-muted">Henüz ölçüm gönderilmedi. Başlat'a basınca saniyede bir ölçüm gider.</p>
        ) : (
          <table className="tabular mt-4 w-full text-sm">
            <thead>
              <tr className="border-b border-line/70 text-left text-muted">
                <th className="py-2 pr-3 font-medium">#</th>
                <th className="py-2 pr-3 font-medium">Saat</th>
                <th className="py-2 pr-3 text-right font-medium">Değer</th>
                <th className="py-2 pr-3 text-right font-medium">Onay</th>
                <th className="py-2 font-medium">İşlem</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/70">
              {sent.slice(0, MAX_LIST).map((s) => (
                <tr key={s.n}>
                  <td className="py-2 pr-3 text-muted">{s.n}</td>
                  <td className="py-2 pr-3">{formatClock(s.at)}</td>
                  <td className={`py-2 pr-3 text-right ${s.safe ? '' : 'text-alarm'}`}>{formatValue(s.value)}</td>
                  <td className="py-2 pr-3 text-right">{s.ms} ms</td>
                  <td className="py-2">
                    <TxLink hash={s.hash} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>
    </div>
  )
}
