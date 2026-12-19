import { Link, useNavigate } from 'react-router-dom'
import { IS_CONTRACT_SET } from '../../chain/contract'
import { getBurnerAddress } from '../../lib/burner'
import { errorMessage } from '../../lib/clients'
import { formatDuration, formatValue } from '../../lib/format'
import { isSafeValue, readAllSensors, type SensorListItem } from '../../lib/reads'
import { useActiveSensorId } from '../../lib/sensorId'
import { AddressLink, Button, EmptyState, Notice, PageHeader, Panel, StatusLamp, type Tone } from '../../lib/ui'
import { usePolling } from '../../lib/usePolling'

function statusOf(item: SensorListItem): { tone: Tone; label: string } {
  if (item.live.incidentOpen) return { tone: 'alarm', label: 'Alarm' }
  if (item.sensor.readingCount === 0n) return { tone: 'neutral', label: 'Ölçüm bekleniyor' }
  if (item.live.dataStale) return { tone: 'warn', label: 'Veri yok' }
  return { tone: 'ok', label: 'Normal' }
}

const registerLink = (
  <Link to="/kurulum" className="underline decoration-line-strong hover:decoration-ink">
    Sensör kaydet
  </Link>
)

export default function SensorlerPage() {
  const sensors = usePolling(() => readAllSensors(), 3000, IS_CONTRACT_SET)
  const [activeId, setActiveId] = useActiveSensorId()
  const navigate = useNavigate()
  const myOperator = getBurnerAddress('operator')

  const open = (id: bigint) => {
    setActiveId(id)
    void navigate('/')
  }

  return (
    <>
      <PageHeader
        title="Sensörler"
        description="Sözleşmeye kayıtlı bütün sensörler. Sensörü kaydeden adres o sensörün işletmesidir; izin ya da üyelik gerekmez, yönetici yoktur."
        actions={registerLink}
      />

      {sensors.error && !sensors.data ? (
        <Notice tone="alarm">Sensörler okunamadı: {errorMessage(sensors.error)}</Notice>
      ) : null}
      {!sensors.data && !sensors.error ? <Notice>Sensörler zincirden okunuyor.</Notice> : null}

      {sensors.data && sensors.data.length === 0 ? (
        <EmptyState title="Henüz kayıtlı sensör yok" action={registerLink}>
          İlk sensörü Kurulum sayfasından kaydedebilirsin. Kaydeden cüzdan o sensörün işletmesi olur; kapatma için ikinci
          onayı verecek bağımsız temsilcinin adresini kayıt sırasında sen belirlersin.
        </EmptyState>
      ) : null}

      {sensors.data && sensors.data.length > 0 ? (
        <Panel>
          <div className="overflow-x-auto">
            <table className="tabular w-full min-w-[760px] text-left text-sm">
              <thead className="text-muted">
                <tr className="border-b border-line">
                  <th scope="col" className="py-2 pr-4 font-medium">No</th>
                  <th scope="col" className="py-2 pr-4 font-medium">Sensör</th>
                  <th scope="col" className="py-2 pr-4 font-medium">Durum</th>
                  <th scope="col" className="py-2 pr-4 text-right font-medium">Son değer</th>
                  <th scope="col" className="py-2 pr-4 text-right font-medium">Son veri</th>
                  <th scope="col" className="py-2 pr-4 text-right font-medium">Ölçüm</th>
                  <th scope="col" className="py-2 pr-4 font-medium">İşletme</th>
                  <th scope="col" className="py-2 font-medium">
                    <span className="sr-only">Panoda aç</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/70">
                {sensors.data.map((item) => {
                  const status = statusOf(item)
                  const { sensor, live } = item
                  const hasReading = sensor.readingCount > 0n
                  const mine = sensor.operator === myOperator
                  return (
                    <tr key={item.id.toString()}>
                      <td className="py-3 pr-4 font-mono">{item.id.toString()}</td>
                      <td className="py-3 pr-4">
                        <div className="font-medium">{sensor.name}</div>
                        <div className="text-muted">
                          Güvenli aralık {formatValue(sensor.minValue)} – {formatValue(sensor.maxValue)} {sensor.unit}
                        </div>
                      </td>
                      <td className="py-3 pr-4">
                        <StatusLamp tone={status.tone} label={status.label} pulse={live.incidentOpen} />
                      </td>
                      <td className={`py-3 pr-4 text-right font-mono ${hasReading && !isSafeValue(sensor, sensor.lastValue) ? 'text-alarm' : ''}`}>
                        {hasReading ? `${formatValue(sensor.lastValue)} ${sensor.unit}` : '—'}
                      </td>
                      <td className="py-3 pr-4 text-right">
                        {hasReading ? `${formatDuration(live.secondsSinceLastReading)} önce` : '—'}
                      </td>
                      <td className="py-3 pr-4 text-right font-mono">{sensor.readingCount.toString()}</td>
                      <td className="py-3 pr-4">
                        <AddressLink address={sensor.operator} />
                        {mine ? <div className="text-muted">bu tarayıcıdaki işletme</div> : null}
                      </td>
                      <td className="py-3 text-right">
                        <Button onClick={() => open(item.id)} aria-label={`Sensör ${item.id.toString()} panosunu aç`}>
                          {activeId === item.id ? 'Panoda açık' : 'Panoda aç'}
                        </Button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {sensors.error ? (
            <div className="mt-4">
              <Notice tone="warn">Son okuma başarısız oldu, liste eski olabilir: {errorMessage(sensors.error)}</Notice>
            </div>
          ) : null}
        </Panel>
      ) : null}
    </>
  )
}
