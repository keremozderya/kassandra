import { formatValue } from '../../lib/format'

export type ChartPoint = { value: bigint; count: bigint }

type Props = {
  points: readonly ChartPoint[]
  minValue: bigint
  maxValue: bigint
  unit: string
}

const WIDTH = 720
const HEIGHT = 190
const PAD = { top: 12, right: 12, bottom: 12, left: 12 }

/**
 * Panonun kendi okumalarından çizilen canlı ölçüm grafiği. Güvenli aralık dışındaki bölge
 * taranır; çizgi o bölgeye girdiğinde alarmın nedenini gösterir. Geçmiş zincirden değil,
 * bu sayfa açıkken okunan değerlerden oluşur.
 */
export function ReadingChart({ points, minValue, maxValue, unit }: Props) {
  const span = Number(maxValue - minValue) || 1
  // Güvenli aralığın üstünde iki katı, altında çeyreği kadar pay: tehlike bölgesi de görünsün.
  let lo = Number(minValue) - span * 0.25
  let hi = Number(maxValue) + span * 2
  for (const p of points) {
    lo = Math.min(lo, Number(p.value))
    hi = Math.max(hi, Number(p.value))
  }

  const innerW = WIDTH - PAD.left - PAD.right
  const innerH = HEIGHT - PAD.top - PAD.bottom
  const y = (v: number) => PAD.top + innerH - ((v - lo) / (hi - lo)) * innerH
  const x = (i: number) => PAD.left + (points.length <= 1 ? innerW : (i / (points.length - 1)) * innerW)

  const yMax = y(Number(maxValue))
  const yMin = y(Number(minValue))
  const path = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(Number(p.value)).toFixed(1)}`).join(' ')
  const last = points[points.length - 1]

  return (
    <figure>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="block h-auto w-full"
        role="img"
        aria-label={`Son ${points.length} ölçümün grafiği. Güvenli aralık ${formatValue(minValue)} ile ${formatValue(maxValue)} ${unit} arası.`}
      >
        {/* Güvenli aralığın dışı */}
        <rect x={PAD.left} y={PAD.top} width={innerW} height={Math.max(0, yMax - PAD.top)} className="fill-alarm-dim" />
        <rect x={PAD.left} y={yMin} width={innerW} height={Math.max(0, PAD.top + innerH - yMin)} className="fill-alarm-dim" />
        {/* Eşik çizgileri */}
        <line x1={PAD.left} x2={PAD.left + innerW} y1={yMax} y2={yMax} className="stroke-alarm/70" strokeDasharray="5 5" />
        <line x1={PAD.left} x2={PAD.left + innerW} y1={yMin} y2={yMin} className="stroke-line-strong" strokeDasharray="5 5" />
        {points.length > 1 ? (
          <path d={path} fill="none" className="stroke-ink" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        ) : null}
        {last ? (
          <circle cx={x(points.length - 1)} cy={y(Number(last.value))} r="4.5" className="fill-ink stroke-canvas" strokeWidth="2" />
        ) : null}
      </svg>
      <figcaption className="mt-2 flex flex-wrap justify-between gap-x-6 gap-y-1 text-sm text-muted">
        <span>
          Kesikli kırmızı çizgi üst eşik: <span className="tabular text-ink">{formatValue(maxValue)} {unit}</span>
        </span>
        <span>Bu sayfa açıkken okunan son {points.length} ölçüm</span>
      </figcaption>
    </figure>
  )
}
