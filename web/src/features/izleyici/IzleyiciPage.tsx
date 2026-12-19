import { useRef, useState } from 'react'
import { IS_CONTRACT_SET } from '../../chain/contract'
import { getBurnerAddress } from '../../lib/burner'
import { errorMessage, revertName, sendAndWait } from '../../lib/clients'
import { formatClock, formatDuration } from '../../lib/format'
import { readSensorSnapshot, type SensorSnapshot } from '../../lib/reads'
import { useActiveSensorId } from '../../lib/sensorId'
import {
  AddressLink,
  Button,
  DataList,
  DataRow,
  EmptyState,
  Mono,
  Notice,
  PageHeader,
  Panel,
  StatusLamp,
  TxLink,
  type Tone,
} from '../../lib/ui'
import { usePolling } from '../../lib/usePolling'

const READ_INTERVAL_MS = 1000
const MAX_FAILURES_IN_A_ROW = 3

type Report = {
  hash: string
  ms: number
  at: number
  incidentId: bigint | null
  secondsSilent: bigint | null
}

export default function IzleyiciPage() {
  const [sensorId] = useActiveSensorId()

  return (
    <>
      <PageHeader
        title="Bağımsız izleyici"
        description="Sensörün verisini kendi cüzdanıyla izler. Veri kesilirse kesintiyi zincire yazar; işletmenin izni gerekmez. Süreyi sözleşme ayrıca kendisi denetler."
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
          İzleyici kayıtlı bir sensörü izler. Kurulum sayfasında sensörü kaydet ya da var olan birini seç.
        </EmptyState>
      ) : (
        <Watcher key={sensorId.toString()} sensorId={sensorId} />
      )}
    </>
  )
}

function describe(running: boolean, data: SensorSnapshot | undefined): { tone: Tone; label: string } {
  if (!running) return { tone: 'neutral', label: 'İzleme kapalı' }
  if (!data) return { tone: 'neutral', label: 'Sensör okunuyor' }
  if (!data.live.dataStale) return { tone: 'ok', label: 'Veri akıyor' }
  if (data.sensor.silenceOpen) return { tone: 'warn', label: 'Veri yok: kesinti zincirde kayıtlı' }
  return { tone: 'warn', label: 'Veri yok: kesinti bildiriliyor' }
}

function Watcher(props: { sensorId: bigint }) {
  const { sensorId } = props
  const [running, setRunning] = useState(false)
  const [reports, setReports] = useState<Report[]>([])
  const [sendError, setSendError] = useState<string | null>(null)
  const [stoppedByErrors, setStoppedByErrors] = useState(false)
  const failuresRef = useRef(0)

  const report = async () => {
    try {
      const result = await sendAndWait('watcher', { functionName: 'reportSilence', args: [sensorId] })
      const event = result.events.find((e) => e.eventName === 'SilenceReported')
      failuresRef.current = 0
      setSendError(null)
      setReports((prev) => [
        {
          hash: result.hash,
          ms: result.ms,
          at: Date.now() / 1000,
          incidentId: event ? event.args.incidentId : null,
          secondsSilent: event ? event.args.secondsSilent : null,
        },
        ...prev,
      ])
    } catch (e) {
      // Okuma ile gönderim arasında veri geldi ya da başka biri bildirdi: hata değil, izlemeye devam.
      const name = revertName(e)
      if (name === 'NotSilent' || name === 'SilenceAlreadyReported') return
      failuresRef.current += 1
      setSendError(errorMessage(e))
      if (failuresRef.current >= MAX_FAILURES_IN_A_ROW) {
        setRunning(false)
        setStoppedByErrors(true)
      }
    }
  }

  // usePolling önceki tur bitmeden yenisini başlatmaz; bu yüzden aynı kesinti iki kez bildirilmez.
  const snapshot = usePolling(
    async () => {
      const data = await readSensorSnapshot(sensorId)
      if (!data.live.dataStale || data.sensor.silenceOpen) return data
      await report()
      return readSensorSnapshot(sensorId)
    },
    READ_INTERVAL_MS,
    running,
  )

  const start = () => {
    failuresRef.current = 0
    setSendError(null)
    setStoppedByErrors(false)
    setRunning(true)
  }

  const sensor = snapshot.data?.sensor
  const live = snapshot.data?.live
  const status = describe(running, snapshot.data)

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,4fr)_minmax(0,5fr)] lg:items-start">
      <Panel title="İzleme">
        <StatusLamp tone={status.tone} label={status.label} size="lg" />

        <div className="mt-5">
          {running ? (
            <Button variant="danger" onClick={() => setRunning(false)}>
              Durdur
            </Button>
          ) : (
            <Button variant="primary" onClick={start}>
              Başlat
            </Button>
          )}
        </div>

        <div className="mt-5">
          <DataList>
            <DataRow label="Sensör">{sensor ? `${sensor.name} (${sensorId})` : sensorId.toString()}</DataRow>
            <DataRow label="Son veriden bu yana">{live ? formatDuration(live.secondsSinceLastReading) : '—'}</DataRow>
            <DataRow label="Sessizlik sınırı">{sensor ? formatDuration(sensor.silenceAfter) : '—'}</DataRow>
            <DataRow label="Açık olay">
              {sensor ? (sensor.activeIncidentId > 0n ? `Olay ${sensor.activeIncidentId}` : 'Yok') : '—'}
            </DataRow>
            <DataRow label="İzleyici cüzdanı">
              <AddressLink address={getBurnerAddress('watcher')} />
            </DataRow>
          </DataList>
        </div>

        <div className="mt-5 grid gap-3">
          {stoppedByErrors ? (
            <Notice tone="alarm">
              Üst üste {MAX_FAILURES_IN_A_ROW} bildirim gönderilemediği için izleme durdu. {sendError} Sorunu giderip yeniden başlat.
            </Notice>
          ) : sendError ? (
            <Notice tone="warn">Bildirim gönderilemedi, yeniden denenecek. {sendError}</Notice>
          ) : null}
          {running && snapshot.error ? <Notice tone="warn">Sensör okunamadı: {errorMessage(snapshot.error)}</Notice> : null}
          <Notice>Bu sayfayı ayrı bir pencerede görünür tut. Tarayıcı arka plandaki sekmeleri yavaşlatır.</Notice>
        </div>
      </Panel>

      <Panel title="Gönderilen bildirimler">
        {reports.length === 0 ? (
          <p className="text-sm text-muted">
            Henüz bildirim yok. İzleme açıkken sensör sessizlik sınırını aşarsa kesinti buradan zincire yazılır.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="tabular w-full text-sm">
              <thead>
                <tr className="border-b border-line/70 text-left text-muted">
                  <th className="py-2 pr-3 font-medium">Saat</th>
                  <th className="py-2 pr-3 font-medium">Olay</th>
                  <th className="py-2 pr-3 text-right font-medium">Sessizlik</th>
                  <th className="py-2 pr-3 text-right font-medium">Onay</th>
                  <th className="py-2 font-medium">İşlem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/70">
                {reports.map((r) => (
                  <tr key={r.hash}>
                    <td className="py-2 pr-3">{formatClock(r.at)}</td>
                    <td className="py-2 pr-3">{r.incidentId?.toString() ?? '—'}</td>
                    <td className="py-2 pr-3 text-right">{r.secondsSilent !== null ? formatDuration(r.secondsSilent) : '—'}</td>
                    <td className="py-2 pr-3 text-right">{r.ms} ms</td>
                    <td className="py-2">
                      <TxLink hash={r.hash} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  )
}
