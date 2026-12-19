import { useState, type FormEvent } from 'react'
import { isAddress } from 'viem'
import { IS_CONTRACT_SET } from '../../chain/contract'
import { getBurnerAddress, ROLE_DESCRIPTIONS, ROLE_LABELS, ROLES, type Role } from '../../lib/burner'
import { errorMessage, sendAndWait, transferMon } from '../../lib/clients'
import { formatMon, toScaled } from '../../lib/format'
import { readBalance, readSensorCount } from '../../lib/reads'
import { useActiveSensorId } from '../../lib/sensorId'
import { AddressLink, Button, Field, Mono, Notice, PageHeader, Panel, TextInput, TxLink } from '../../lib/ui'
import { usePolling } from '../../lib/usePolling'

const MON = 1_000_000_000_000_000_000n
/** Dağıtımda İşletme cüzdanında bırakılan tutar: sensör kaydı ve kapatma onayları için. */
const OPERATOR_KEEPS = (4n * MON) / 10n
/** Temsilci ve İzleyici'ye giden sabit tutar: birkaç onay ya da kesinti bildirimi için yeter. */
const SMALL_SHARE = (3n * MON) / 10n
/** Dağıtım için İşletme cüzdanında bulunması gereken en düşük bakiye. */
const DISTRIBUTION_MIN = 2n * MON

/**
 * İşletme bakiyesini böler: Temsilci ve İzleyici sabit küçük pay alır, İşletme'de küçük bir pay kalır,
 * geri kalanın tamamı Sensör'e gider (ölçümler onun bakiyesinden harcanır).
 */
function planDistribution(operatorBalance: bigint): readonly { role: Role; amount: bigint }[] {
  return [
    { role: 'representative', amount: SMALL_SHARE },
    { role: 'watcher', amount: SMALL_SHARE },
    { role: 'reporter', amount: operatorBalance - OPERATOR_KEEPS - 2n * SMALL_SHARE },
  ]
}

/** Bir cüzdanın art arda işlem gönderebilmesi için gereken en düşük bakiye (rezerv kuralı payıyla). */
const LOW_BALANCE = 200_000_000_000_000_000n // 0,2 MON

type Balances = Record<Role, bigint>

async function readBalances(): Promise<Balances> {
  const values = await Promise.all(ROLES.map((role) => readBalance(getBurnerAddress(role))))
  return Object.fromEntries(ROLES.map((role, i) => [role, values[i]])) as Balances
}

export default function KurulumPage() {
  return (
    <>
      <PageHeader
        title="Kurulum"
        description="Demo cüzdanları bu tarayıcıda üretilir ve yalnızca testnet içindir. Önce cüzdanlara MON gönder, sonra sensörü kaydet."
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,4fr)]">
        <Wallets />
        <div className="grid content-start gap-6">
          <ActiveSensor />
          <RegisterSensor />
        </div>
      </div>
    </>
  )
}

function Wallets() {
  const balances = usePolling(readBalances, 4000)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const operatorBalance = balances.data?.operator
  const lowCount = balances.data ? ROLES.filter((role) => balances.data![role] < LOW_BALANCE).length : 0
  const canDistribute = operatorBalance !== undefined && operatorBalance >= DISTRIBUTION_MIN

  const distribute = async () => {
    setBusy(true)
    setError(null)
    try {
      const plan = planDistribution(await readBalance(getBurnerAddress('operator')))
      for (const [i, target] of plan.entries()) {
        setProgress(`${ROLE_LABELS[target.role]} cüzdanına gönderiliyor (${i + 1}/${plan.length})`)
        await transferMon('operator', getBurnerAddress(target.role), target.amount)
        // Monad rezerv bakiye kuralı: art arda değer gönderimleri arasında birkaç blok beklenir.
        await new Promise((resolve) => setTimeout(resolve, 2500))
      }
      setProgress('Dağıtım tamamlandı. Bakiyeler birkaç saniye içinde güncellenir.')
    } catch (e) {
      setProgress(null)
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Panel title="Demo cüzdanları">
      <p className="mb-4 max-w-[62ch] text-sm text-muted">
        Her rol ayrı bir cüzdanla imzalar. Adresi kopyalayıp MetaMask'ten MON gönder. Sensör saniyede bir işlem
        gönderdiği için en çok onun bakiyesi harcanır.
      </p>
      <ul className="divide-y divide-line/70">
        {ROLES.map((role) => (
          <WalletRow key={role} role={role} balance={balances.data?.[role]} />
        ))}
      </ul>
      {lowCount > 0 ? (
        <div className="mt-4">
          <Notice tone="warn">
            {lowCount} cüzdanın bakiyesi 0,2 MON'un altında; o cüzdanlar işlem gönderemez. Aşağıdan tek gönderimle
            fonlayabilirsin.
          </Notice>
        </div>
      ) : null}
      {balances.error ? (
        <div className="mt-4">
          <Notice tone="warn">Bakiyeler okunamadı: {errorMessage(balances.error)}</Notice>
        </div>
      ) : null}

      <div className="mt-5 border-t border-line/70 pt-5">
        <h3 className="font-medium">Tek gönderimle fonla</h3>
        <p className="mt-1 max-w-[62ch] text-sm text-muted">
          MetaMask'ten yalnızca İşletme adresine MON gönder (en az 2; bir prova ve bir çekim için 4 yeter). Bu düğme
          Temsilci ve İzleyici'ye 0,3'er MON aktarır, İşletme'de 0,4 MON bırakır, kalanı Sensör'e gönderir. Bir
          ölçüm yaklaşık 0,008 MON tutar.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-4">
          <Button onClick={() => void distribute()} loading={busy} disabled={!canDistribute}>
            Diğer cüzdanlara dağıt
          </Button>
          {!canDistribute && operatorBalance !== undefined ? (
            <span className="text-sm text-muted">İşletme cüzdanında en az 2 MON olmalı.</span>
          ) : null}
        </div>
        {progress ? (
          <div className="mt-3">
            <Notice tone={busy ? 'neutral' : 'ok'}>{progress}</Notice>
          </div>
        ) : null}
        {error ? (
          <div className="mt-3">
            <Notice tone="alarm">Dağıtım yarıda kaldı: {error} Bakiyeleri kontrol edip yeniden dene.</Notice>
          </div>
        ) : null}
      </div>
    </Panel>
  )
}

function WalletRow(props: { role: Role; balance: bigint | undefined }) {
  const address = getBurnerAddress(props.role)
  const [copied, setCopied] = useState(false)
  const low = props.balance !== undefined && props.balance < LOW_BALANCE

  const copy = async () => {
    await navigator.clipboard.writeText(address)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 py-3.5">
      <div>
        <div className="font-medium">{ROLE_LABELS[props.role]}</div>
        <div className="text-sm text-muted">{ROLE_DESCRIPTIONS[props.role]}</div>
        <div className="mt-1.5 break-all">
          <Mono className="text-muted">{address}</Mono>
        </div>
      </div>
      <div className="grid justify-items-end gap-2">
        <span className={`tabular font-mono text-sm ${low ? 'text-warn' : 'text-ink'}`}>
          {props.balance === undefined ? 'okunuyor' : formatMon(props.balance)}
          {low ? <span className="ml-2 font-sans">düşük</span> : null}
        </span>
        <Button onClick={() => void copy()} aria-label={`${ROLE_LABELS[props.role]} adresini kopyala`}>
          {copied ? 'Kopyalandı' : 'Adresi kopyala'}
        </Button>
      </div>
    </li>
  )
}

type FormState = {
  name: string
  unit: string
  min: string
  max: string
  silenceAfter: string
  cleanReadings: string
  representative: string
  reporter: string
}

/** Sık kullanılan sensör türleri için başlangıç ayarları. Adresler formda olduğu gibi kalır. */
const TEMPLATES: readonly { label: string; values: Partial<FormState> }[] = [
  {
    label: 'Metan',
    values: { name: 'Metan (benzetim)', unit: '% CH4', min: '0', max: '1', silenceAfter: '10', cleanReadings: '5' },
  },
  {
    label: 'Karbonmonoksit',
    values: { name: 'Karbonmonoksit', unit: 'ppm', min: '0', max: '35', silenceAfter: '30', cleanReadings: '5' },
  },
  {
    label: 'Soğuk depo',
    values: { name: 'Soğuk depo sıcaklığı', unit: '°C', min: '2', max: '8', silenceAfter: '60', cleanReadings: '3' },
  },
]

function RegisterSensor() {
  const [, setActiveId] = useActiveSensorId()
  const [form, setForm] = useState<FormState>(() => ({
    name: 'Metan (benzetim)',
    unit: '% CH4',
    min: '0',
    max: '1',
    silenceAfter: '10',
    cleanReadings: '5',
    representative: getBurnerAddress('representative'),
    reporter: getBurnerAddress('reporter'),
  }))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<{ id: bigint; hash: string } | null>(null)

  const set = (key: keyof FormState) => (e: { target: { value: string } }) =>
    setForm((prev) => ({ ...prev, [key]: e.target.value }))

  const validate = (): string | null => {
    const min = Number(form.min.replace(',', '.'))
    const max = Number(form.max.replace(',', '.'))
    if (!form.name.trim()) return 'Sensöre bir ad ver.'
    if (!Number.isFinite(min) || !Number.isFinite(max)) return 'Eşikler sayı olmalı (örnek: 1 ya da 1,5).'
    if (min >= max) return 'Alt eşik üst eşikten küçük olmalı.'
    if (!/^\d+$/.test(form.silenceAfter) || Number(form.silenceAfter) < 1) return 'Sessizlik süresi en az 1 saniye olmalı.'
    if (!/^\d+$/.test(form.cleanReadings) || Number(form.cleanReadings) < 1) return 'Güvenli ölçüm sayısı en az 1 olmalı.'
    if (!isAddress(form.representative)) return 'Temsilci adresi geçerli bir adres değil.'
    if (!isAddress(form.reporter)) return 'Sensör (gönderici) adresi geçerli bir adres değil.'
    if (form.representative.toLowerCase() === getBurnerAddress('operator').toLowerCase()) {
      return 'Temsilci işletmeden farklı bir adres olmalı.'
    }
    return null
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const problem = validate()
    setError(problem)
    setDone(null)
    if (problem) return

    setBusy(true)
    try {
      const result = await sendAndWait('operator', {
        functionName: 'registerSensor',
        args: [
          form.name.trim(),
          form.unit.trim(),
          toScaled(Number(form.min.replace(',', '.'))),
          toScaled(Number(form.max.replace(',', '.'))),
          Number(form.silenceAfter),
          Number(form.cleanReadings),
          form.representative,
          form.reporter,
        ],
      })
      const registered = result.events.find((event) => event.eventName === 'SensorRegistered')
      const id = registered ? registered.args.sensorId : await readSensorCount()
      setActiveId(id)
      setDone({ id, hash: result.hash })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Panel title="Sensör kaydet">
      <div className="mb-5">
        <div className="text-sm font-medium">Hazır ayar</div>
        <div className="mt-2 flex flex-wrap gap-2">
          {TEMPLATES.map((template) => (
            <Button key={template.label} onClick={() => setForm((prev) => ({ ...prev, ...template.values }))}>
              {template.label}
            </Button>
          ))}
        </div>
        <p className="mt-2 text-sm text-muted">Sözleşme sensör türünden bağımsızdır; eşik, birim ve süreler sensöre özeldir.</p>
      </div>
      <form onSubmit={(e) => void submit(e)} className="grid gap-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <Field label="Ad">
            <TextInput value={form.name} onChange={set('name')} maxLength={48} />
          </Field>
          <Field label="Birim">
            <TextInput value={form.unit} onChange={set('unit')} maxLength={16} />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Alt eşik" hint="Bunun altı alarmdır.">
            <TextInput inputMode="decimal" value={form.min} onChange={set('min')} />
          </Field>
          <Field label="Üst eşik" hint="Bunun üstü alarmdır.">
            <TextInput inputMode="decimal" value={form.max} onChange={set('max')} />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Sessizlik süresi (sn)" hint="Bu kadar süre veri gelmezse kesinti sayılır.">
            <TextInput inputMode="numeric" value={form.silenceAfter} onChange={set('silenceAfter')} />
          </Field>
          <Field label="Güvenli ölçüm sayısı" hint="Kapatmadan önce art arda gereken güvenli ölçüm.">
            <TextInput inputMode="numeric" value={form.cleanReadings} onChange={set('cleanReadings')} />
          </Field>
        </div>
        <Field label="Temsilci adresi" hint="İkinci onayı verecek bağımsız taraf. Varsayılan: bu tarayıcıdaki Temsilci cüzdanı.">
          <TextInput className="font-mono text-sm" value={form.representative} onChange={set('representative')} spellCheck={false} />
        </Field>
        <Field label="Sensör (gönderici) adresi" hint="Ölçümleri gönderecek anahtar. Varsayılan: bu tarayıcıdaki Sensör cüzdanı.">
          <TextInput className="font-mono text-sm" value={form.reporter} onChange={set('reporter')} spellCheck={false} />
        </Field>

        {error ? <Notice tone="alarm">{error}</Notice> : null}
        {done ? (
          <Notice tone="ok">
            Sensör {done.id.toString()} kaydedildi ve aktif sensör yapıldı. İşlem: <TxLink hash={done.hash} />
          </Notice>
        ) : null}

        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit" variant="primary" loading={busy} disabled={!IS_CONTRACT_SET}>
            İşletme olarak kaydet
          </Button>
          <span className="text-sm text-muted">
            İmzalayan: <AddressLink address={getBurnerAddress('operator')} />
          </span>
        </div>
      </form>
    </Panel>
  )
}

function ActiveSensor() {
  const [activeId, setActiveId] = useActiveSensorId()
  const count = usePolling(readSensorCount, 5000, IS_CONTRACT_SET)
  const [draft, setDraft] = useState('')
  const [error, setError] = useState<string | null>(null)

  const choose = (e: FormEvent) => {
    e.preventDefault()
    if (!/^\d+$/.test(draft) || Number(draft) < 1) {
      setError('Sensör numarası 1 ya da daha büyük bir tam sayı olmalı.')
      return
    }
    if (count.data !== undefined && BigInt(draft) > count.data) {
      setError(`Bu numarada sensör yok. Kayıtlı sensör sayısı: ${count.data.toString()}.`)
      return
    }
    setError(null)
    setActiveId(BigInt(draft))
    setDraft('')
  }

  return (
    <Panel title="Aktif sensör">
      <p className="text-sm text-muted">
        Pano, Sensör ve İzleyici sayfaları bu sensörü kullanır.{' '}
        {activeId === null ? 'Henüz sensör seçilmedi.' : `Şu an seçili: sensör ${activeId.toString()}.`}
        {count.data !== undefined ? ` Sözleşmede ${count.data.toString()} sensör kayıtlı.` : ''}
      </p>
      <form onSubmit={choose} className="mt-4 flex flex-wrap items-end gap-3" noValidate>
        <div className="w-40">
          <Field label="Sensör numarası">
            <TextInput inputMode="numeric" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="1" />
          </Field>
        </div>
        <Button type="submit">Bu sensöre geç</Button>
      </form>
      {error ? (
        <div className="mt-4">
          <Notice tone="alarm">{error}</Notice>
        </div>
      ) : null}
    </Panel>
  )
}
