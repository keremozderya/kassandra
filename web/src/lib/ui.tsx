import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react'
import { addressUrl, IS_TESTNET, txUrl } from '../chain/monad'
import { shortAddress } from './format'

/*
 * Ortak arayüz bileşenleri. Bütün sayfalar bunları kullanır; aynı iş için yeni bileşen yazma.
 * Kurallar: renk yalnızca durum içindir (ok / alarm / warn). Panel içine panel konmaz.
 * Başlığın üstüne küçük etiket konmaz. Simge için emoji kullanılmaz.
 */

export type Tone = 'neutral' | 'ok' | 'alarm' | 'warn'

const toneText: Record<Tone, string> = {
  neutral: 'text-muted',
  ok: 'text-ok',
  alarm: 'text-alarm',
  warn: 'text-warn',
}

const toneSurface: Record<Tone, string> = {
  neutral: 'border-line bg-panel',
  ok: 'border-ok/35 bg-ok-dim',
  alarm: 'border-alarm/45 bg-alarm-dim',
  warn: 'border-warn/40 bg-warn-dim',
}

/** Sayfa başlığı. Her sayfanın en üstünde bir tane olur. */
export function PageHeader(props: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
      <div className="max-w-[68ch]">
        <h1 className="text-2xl font-semibold tracking-tight">{props.title}</h1>
        {props.description ? <p className="mt-2 text-muted">{props.description}</p> : null}
      </div>
      {props.actions ? <div className="flex flex-wrap items-center gap-3">{props.actions}</div> : null}
    </header>
  )
}

/** Bölüm kabı. İç içe kullanılmaz. `tone` yalnızca bölümün kendisi bir durum bildiriyorsa verilir. */
export function Panel(props: {
  title?: string
  actions?: ReactNode
  tone?: Tone
  className?: string
  children: ReactNode
}) {
  return (
    <section className={`min-w-0 rounded-md border ${toneSurface[props.tone ?? 'neutral']} ${props.className ?? ''}`}>
      {props.title || props.actions ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line/70 px-5 py-3">
          {props.title ? <h2 className="text-lg font-medium">{props.title}</h2> : <span />}
          {props.actions ? <div className="flex items-center gap-2">{props.actions}</div> : null}
        </div>
      ) : null}
      <div className="p-5">{props.children}</div>
    </section>
  )
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'danger'
  /** İşlem sürerken true ver: düğme kilitlenir ve bekleme göstergesi çıkar. */
  loading?: boolean
}

const buttonVariant: Record<NonNullable<ButtonProps['variant']>, string> = {
  primary: 'bg-ink text-canvas hover:bg-white active:bg-muted',
  secondary: 'border border-line-strong text-ink hover:bg-raised active:bg-line',
  danger: 'border border-alarm/60 text-alarm hover:bg-alarm-dim active:bg-alarm/25',
}

export function Button({ variant = 'secondary', loading = false, className, children, disabled, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`inline-flex min-h-10 items-center justify-center gap-2 rounded px-4 text-sm font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-45 ${buttonVariant[variant]} ${className ?? ''}`}
    >
      {loading ? <Spinner /> : null}
      {children}
    </button>
  )
}

function Spinner() {
  return (
    <svg className="size-4 animate-spin" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="8" cy="8" r="6" stroke="currentColor" strokeOpacity="0.3" strokeWidth="2" />
      <path d="M14 8a6 6 0 0 0-6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

/** Uyarı lambası: durumun tek cümlelik göstergesi. `pulse` yalnızca alarm sürerken açılır. */
export function StatusLamp(props: { tone: Tone; label: string; pulse?: boolean; size?: 'sm' | 'lg' }) {
  const large = props.size === 'lg'
  return (
    <span className={`inline-flex items-center ${large ? 'gap-3 text-xl font-semibold' : 'gap-2 text-sm font-medium'} ${toneText[props.tone]}`}>
      <span
        aria-hidden="true"
        className={`rounded-full bg-current ${large ? 'size-3.5' : 'size-2.5'} ${props.pulse ? 'animate-lamp' : ''}`}
      />
      <span className={props.tone === 'neutral' ? 'text-muted' : 'text-ink'}>{props.label}</span>
    </span>
  )
}

/** Satır içi bilgi ya da hata kutusu. Hata metni sorunu ve çözümü söylemeli. */
export function Notice(props: { tone?: Tone; children: ReactNode }) {
  const tone = props.tone ?? 'neutral'
  return (
    <div role={tone === 'alarm' ? 'alert' : 'status'} className={`rounded border px-4 py-3 text-sm ${toneSurface[tone]}`}>
      {props.children}
    </div>
  )
}

/** Henüz veri yokken gösterilir; ne yapılacağını söyler. */
export function EmptyState(props: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-md border border-dashed border-line-strong px-6 py-10">
      <h2 className="text-lg font-medium">{props.title}</h2>
      {props.children ? <div className="mt-2 max-w-[62ch] text-muted">{props.children}</div> : null}
      {props.action ? <div className="mt-5">{props.action}</div> : null}
    </div>
  )
}

/** Etiket-değer listesi. İçine `DataRow` konur. */
export function DataList(props: { children: ReactNode }) {
  return <dl className="divide-y divide-line/70">{props.children}</dl>
}

export function DataRow(props: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-2.5">
      <dt className="text-sm text-muted">{props.label}</dt>
      <dd className="tabular text-right">{props.children}</dd>
    </div>
  )
}

/** Form alanı: etiket, giriş, isteğe bağlı açıklama. */
export function Field(props: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium">{props.label}</span>
      {props.children}
      {props.hint ? <span className="mt-1.5 block text-sm text-muted">{props.hint}</span> : null}
    </label>
  )
}

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`block min-h-10 w-full rounded border border-line-strong bg-canvas px-3 text-ink placeholder:text-faint disabled:opacity-45 ${props.className ?? ''}`}
    />
  )
}

/** Ölçüm, adres, işlem özeti gibi veri için eş aralıklı yazı. */
export function Mono(props: { children: ReactNode; className?: string }) {
  return <span className={`tabular font-mono text-sm ${props.className ?? ''}`}>{props.children}</span>
}

/** Kısaltılmış adres; testnet'te gezgine bağlanır. */
export function AddressLink(props: { address: string }) {
  const text = <Mono>{shortAddress(props.address)}</Mono>
  if (!IS_TESTNET) return <span title={props.address}>{text}</span>
  return (
    <a href={addressUrl(props.address)} target="_blank" rel="noreferrer" title={props.address} className="underline decoration-line-strong hover:decoration-ink">
      {text}
    </a>
  )
}

/** Kısaltılmış işlem özeti; testnet'te gezgine bağlanır. */
export function TxLink(props: { hash: string; children?: ReactNode }) {
  const text = props.children ?? <Mono>{shortAddress(props.hash)}</Mono>
  if (!IS_TESTNET) return <span title={props.hash}>{text}</span>
  return (
    <a href={txUrl(props.hash)} target="_blank" rel="noreferrer" title={props.hash} className="underline decoration-line-strong hover:decoration-ink">
      {text}
    </a>
  )
}
