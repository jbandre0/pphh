// Speed (up) by stability (across) map. Each disc is a dot in its own color.
// In bag mode, empty spots are shaded so holes jump out. Past a few dozen
// discs the collection chart switches to one circle per spot, sized by how
// many are on it: 450 separate dots is confetti, not a shape.
import { useMemo } from 'react'
import {
  CHART_X,
  CHART_Y,
  cellKey,
  clusterPoints,
  coverage,
  inBand,
  SPEED_BAND_LABEL,
  SPEED_BANDS,
  SPEED_ROW,
  STABILITY_BANDS,
  STABILITY_COL,
  toPoints,
  type ChartPoint,
} from '../domain/bags/analysis'
import { discTitle, fmtFlightNum } from '../domain/discs'
import type { Disc } from '../domain/types'

const W = 360
const H = 440
const PAD = { left: 64, right: 12, top: 14, bottom: 46 }
const [X_MIN, X_MAX] = CHART_X
const [Y_MIN, Y_MAX] = CHART_Y
// The bands and their visual edges live with the gap math, so the chart and
// the clustering agree on where a disc goes.
const ROW = SPEED_ROW
const COL = STABILITY_COL

/** Above this many, one dot per disc stops being something you can read. */
const DENSE_AT = 80

const x = (s: number) => PAD.left + ((Math.max(X_MIN, Math.min(X_MAX, s)) - X_MIN) / (X_MAX - X_MIN)) * (W - PAD.left - PAD.right)
const y = (v: number) => PAD.top + (1 - (Math.max(Y_MIN, Math.min(Y_MAX, v)) - Y_MIN) / (Y_MAX - Y_MIN)) * (H - PAD.top - PAD.bottom)

/**
 * Heavier spots draw bigger, but only up to a point. Neighbouring whole
 * numbers sit about 26px apart on this chart, so a circle past 12 would
 * swallow the one next door and trade one unreadable picture for another.
 * The count is written inside, which is where the real precision lives.
 */
const clusterRadius = (n: number) => Math.min(12, 6.5 + 2.2 * Math.sqrt(n - 1))

/** Spread dots that land on the same spot into a small ring. */
function layout(points: ChartPoint[]): Array<ChartPoint & { cx: number; cy: number }> {
  const groups = new Map<string, ChartPoint[]>()
  const clamp = inBand
  for (const p of points) {
    // Keep each dot inside the band the gap math puts it in (a speed 4
    // putter stays in the putter row).
    const k = `${clamp(p.speed, ROW[p.speedBand])}|${clamp(p.stability, COL[p.stabilityBand])}`
    groups.set(k, [...(groups.get(k) ?? []), p])
  }
  const out: Array<ChartPoint & { cx: number; cy: number }> = []
  for (const g of groups.values()) {
    g.forEach((p, i) => {
      const r = g.length === 1 ? 0 : 8 + Math.floor(i / 6) * 8
      const a = (i % 6) * (Math.PI / 3) + Math.floor(i / 6) * 0.5
      const sx = clamp(p.stability, COL[p.stabilityBand])
      const sy = clamp(p.speed, ROW[p.speedBand])
      out.push({ ...p, cx: x(sx) + r * Math.cos(a), cy: y(sy) + r * Math.sin(a) })
    })
  }
  return out
}

export function FlightChart({
  discs,
  mode = 'bag',
  selectedId,
  onSelect,
  showLabels,
}: {
  discs: Disc[]
  mode?: 'bag' | 'collection'
  selectedId?: string | null
  onSelect?: (d: Disc) => void
  showLabels?: boolean
}) {
  const { points, unplotted } = useMemo(() => toPoints(discs), [discs])
  const cov = useMemo(() => coverage(points), [points])
  const dense = mode === 'collection' && points.length > DENSE_AT
  const dots = useMemo(() => (dense ? [] : layout(points)), [points, dense])
  const clusters = useMemo(() => (dense ? clusterPoints(points) : []), [points, dense])
  const labels = !dense && (showLabels ?? (mode === 'bag' && points.length <= 24))
  const r = mode === 'bag' ? 9 : 7
  // Greedy label placement: skip a label that would overlap one already
  // placed or run off the chart. Tapping a dot still shows its name.
  const labeled = useMemo(() => {
    const out = new Set<string>()
    if (!labels) return out
    const boxes: Array<[number, number, number, number]> = []
    const dotBoxes = dots.map((p) => [p.cx - r, p.cy - r, p.cx + r, p.cy + r] as [number, number, number, number])
    const hit = (a: [number, number, number, number], b: [number, number, number, number]) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]
    for (const p of [...dots].sort((a, b) => a.cy - b.cy)) {
      const w = discTitle(p.disc).length * 5.9
      const box: [number, number, number, number] = [p.cx + r + 2, p.cy - 6, p.cx + r + 4 + w, p.cy + 6]
      if (box[2] > W) continue
      if (boxes.some((b) => hit(b, box))) continue
      if (dotBoxes.some((b) => hit(b, box))) continue
      boxes.push(box)
      out.add(p.disc.id)
    }
    return out
  }, [dots, labels, r])

  return (
    <figure className="flight-chart">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={
          dense
            ? `Flight chart of ${points.length} discs grouped into ${clusters.length} spots. ${unplotted.length} without flight numbers.`
            : `Flight chart with ${points.length} discs. ${unplotted.length} without flight numbers.`
        }
      >
        {/* Cells */}
        {SPEED_BANDS.map((sb) =>
          STABILITY_BANDS.map((tb) => {
            const [y0, y1] = ROW[sb]
            const [x0, x1] = COL[tb]
            const empty = cov.get(cellKey(sb, tb))!.length === 0
            return (
              <rect
                key={`${sb}${tb}`}
                x={x(x0)}
                y={y(y1)}
                width={x(x1) - x(x0)}
                height={y(y0) - y(y1)}
                className={mode === 'bag' && empty ? 'fc-cell fc-gap' : 'fc-cell'}
              />
            )
          }),
        )}
        {mode === 'bag' &&
          SPEED_BANDS.map((sb) =>
            STABILITY_BANDS.map((tb) =>
              cov.get(cellKey(sb, tb))!.length === 0 && !(sb === 'putter' && tb !== 'neutral') ? (
                <text
                  key={`gap${sb}${tb}`}
                  x={(x(COL[tb][0]) + x(COL[tb][1])) / 2}
                  y={(y(ROW[sb][0]) + y(ROW[sb][1])) / 2 + 4}
                  className="fc-gap-label"
                  textAnchor="middle"
                >
                  gap
                </text>
              ) : null,
            ),
          )}

        {/* Row labels */}
        {SPEED_BANDS.map((sb) => (
          <text key={sb} x={PAD.left - 8} y={(y(ROW[sb][0]) + y(ROW[sb][1])) / 2 + 4} textAnchor="end" className="fc-axis">
            {SPEED_BAND_LABEL[sb]}
          </text>
        ))}
        {/* Speed ticks */}
        {[3, 6, 9, 12, 15].map((v) => (
          <text key={v} x={PAD.left + 4} y={y(v) + 11} className="fc-tick">
            {v}
          </text>
        ))}
        {/* Column labels */}
        <text x={x(-2.9)} y={H - 26} textAnchor="middle" className="fc-axis">
          Understable
        </text>
        <text x={x(0.75)} y={H - 26} textAnchor="middle" className="fc-axis">
          Straight
        </text>
        <text x={x(4.1)} y={H - 26} textAnchor="middle" className="fc-axis">
          Overstable
        </text>
        <text x={(PAD.left + W - PAD.right) / 2} y={H - 8} textAnchor="middle" className="fc-tick">
          stability = turn + fade · speed goes up
        </text>

        {/* One circle per spot, biggest first so the heavy ones sit underneath */}
        {clusters.map((c) => {
          const n = c.points.length
          const cr = clusterRadius(n)
          const cx = x(c.plotStability)
          const cy = y(c.plotSpeed)
          const one = c.points[0]!
          const only = n === 1 ? c.points[0]!.disc : null
          return (
            <g
              key={`${c.plotSpeed}|${c.plotStability}|${c.speedBand}|${c.stabilityBand}`}
              className={only && onSelect ? 'fc-dot' : undefined}
              onClick={only && onSelect ? () => onSelect(only) : undefined}
              role={only && onSelect ? 'button' : undefined}
              tabIndex={only && onSelect ? 0 : undefined}
              aria-label={
                only
                  ? `${discTitle(only)}, speed ${fmtFlightNum(one.speed)}, stability ${fmtFlightNum(one.stability)}`
                  : `${n} discs around speed ${fmtFlightNum(c.plotSpeed)}, stability ${fmtFlightNum(c.plotStability)}`
              }
              onKeyDown={(e) => {
                if (only && onSelect && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault()
                  onSelect(only)
                }
              }}
            >
              <circle cx={cx} cy={cy} r={cr} className="fc-cluster" />
              {n > 1 && (
                <text x={cx} y={cy + 3.5} textAnchor="middle" className="fc-count">
                  {n}
                </text>
              )}
            </g>
          )
        })}

        {/* Dots */}
        {dots.map((p) => {
          const sel = p.disc.id === selectedId
          return (
            <g
              key={p.disc.id}
              className="fc-dot"
              onClick={() => onSelect?.(p.disc)}
              role={onSelect ? 'button' : undefined}
              tabIndex={onSelect ? 0 : undefined}
              aria-label={`${discTitle(p.disc)}, speed ${fmtFlightNum(p.speed)}, stability ${fmtFlightNum(p.stability)}`}
              onKeyDown={(e) => {
                if (onSelect && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault()
                  onSelect(p.disc)
                }
              }}
            >
              <circle cx={p.cx} cy={p.cy} r={r + 10} fill="transparent" />
              <circle
                cx={p.cx}
                cy={p.cy}
                r={sel ? r + 3 : r}
                fill={p.disc.color_hex ?? '#8a8a8a'}
                className={sel ? 'fc-dot-sel' : 'fc-dot-mark'}
              />
              {labeled.has(p.disc.id) && (
                <text x={p.cx + r + 3} y={p.cy + 4} className="fc-label">
                  {discTitle(p.disc)}
                </text>
              )}
            </g>
          )
        })}
      </svg>
      {dense && (
        <figcaption className="hint">
          Too many to show one by one, so each circle is how many discs land near that speed and stability. Filter down and they come back as themselves.
        </figcaption>
      )}
      {unplotted.length > 0 && (
        <figcaption className="hint">
          {/* Naming 300 discs here would be a wall of text, not a caption. */}
          {unplotted.length <= 8
            ? `Not on the chart (missing flight numbers): ${unplotted.map((d) => discTitle(d)).join(', ')}`
            : `${unplotted.length} discs are not on the chart because they have no flight numbers.`}
        </figcaption>
      )}
    </figure>
  )
}
