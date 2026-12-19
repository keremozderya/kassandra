import { useId } from 'react'
import { formatValue } from '../../lib/format'

export type ChartPoint = { value: bigint; count: bigint }

type Props = {
  points: readonly ChartPoint[]
  minValue: bigint
  maxValue: bigint
  unit: string
}

const WIDTH = 720
const HEIGHT = 200
const PAD = { top: 12, right: 12, bottom: 12, left: 46 }

/**
 * Panonun kendi okumalarından çizilen canlı ölçüm grafiği. Güvenli aralığın dışı taranır;
 * çizgi o bölgeye girdiğinde alarmın nedenini gösterir. Geçmiş zincirden değil,
 * bu sayfa açıkken okunan değerlerden oluşur.
 */
export function ReadingChart({ points, minValue, maxValue, unit }: Props) {
  const hatchId = useId()
  const min = Number(minValue)
  const max = Number(maxValue)
  const span = max - min || 1

  // Güvenli aralığın üstünde iki katı, altında çeyreği kadar pay: tehlike bölgesi de görünsün.
  let lo = min - span * 0.25
  let hi = max + span * 2
  for (const p of points) {
    lo = Math.min(lo, Number(p.value))
    hi = Math.max(hi, Number(p.value))
  }

  const innerW = WIDTH - PAD.left - PAD.right
  const innerH = HEIGHT - PAD.top - PAD.bottom
  const right = PAD.left + innerW
  const bottom = PAD.top + innerH
  const y = (v: number) => PAD.top + innerH - ((v - lo) / (hi - lo)) * innerH
  const x = (i: number) => PAD.left + (points.length <= 1 ? innerW : (i / (points.length - 1)) * innerW)

  const yMax = y(max)
  const yMin = y(min)
  // Eksen etiketleri: alt eşik, üst eşik ve üstünde güvenli aralık kadar aralıklarla iki değer.
  const ticks = [min, max, max + span, max + span * 2].filter((v) => v >= lo && v <= hi)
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
        <defs>
          <pattern id={hatchId} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="8" className="stroke-alarm" strokeWidth="1.5" opacity="0.28" />
          </pattern>
        </defs>

        {/* Güvenli aralığın dışı: renk ve tarama birlikte, yalnızca renge bağlı kalmasın */}
        <rect x={PAD.left} y={PAD.top} width={innerW} height={Math.max(0, yMax - PAD.top)} className="fill-alarm-dim" />
        <rect x={PAD.left} y={PAD.top} width={innerW} height={Math.max(0, yMax - PAD.top)} fill={`url(#${hatchId})`} />
        <rect x={PAD.left} y={yMin} width={innerW} height={Math.max(0, bottom - yMin)} className="fill-alarm-dim" />
        <rect x={PAD.left} y={yMin} width={innerW} height={Math.max(0, bottom - yMin)} fill={`url(#${hatchId})`} />

        {/* Kılavuz çizgileri ve eksen değerleri */}
        {ticks.map((tick) => (
          <g key={tick}>
            <line
              x1={PAD.left}
              x2={right}
              y1={y(tick)}
              y2={y(tick)}
              className={tick === max ? 'stroke-alarm/70' : 'stroke-line-strong/60'}
              strokeDasharray={tick === max || tick === min ? '5 5' : undefined}
            />
            <text
              x={PAD.left - 8}
              y={y(tick)}
              textAnchor="end"
              dominantBaseline="middle"
              className={`tabular font-mono text-[11px] ${tick === max ? 'fill-alarm' : 'fill-muted'}`}
            >
              {formatValue(BigInt(Math.round(tick)))}
            </text>
          </g>
        ))}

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
        <span>
          {points.length < 2 && last
            ? `Yeni ölçüm bekleniyor; son bilinen değer ${formatValue(last.value)} ${unit}`
            : `Bu sayfa açıkken okunan son ${points.length} ölçüm`}
        </span>
      </figcaption>
    </figure>
  )
}
