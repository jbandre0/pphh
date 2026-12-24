// The Simple view of the Business page: what came in, what went out, what
// is left, in plain words. No ratios, no abbreviations, no jargon.
//
// It answers a different question from the full dashboard. The full one is
// "how is the flipping going". This one is "what did this do to our money".
// Every figure comes from the tested money engine (src/domain/money); this
// file only arranges and labels it.
import { Link } from 'react-router'
import { formatCents, profitTone } from '../../domain/money/format'
import type { BusinessKpis } from '../../domain/money/kpis'
import { plainLines, type PlainMoney } from '../../domain/money/plain'

function Figure({ label, value, note, tone }: { label: string; value: string; note: string; tone?: '' | 'pos' | 'neg' }) {
  return (
    <div className="plain-figure">
      <span className="plain-label">{label}</span>
      <span className={`plain-value ${tone ?? ''}`}>{value}</span>
      <span className="plain-note">{note}</span>
    </div>
  )
}

export function SimpleBusiness({
  cardName,
  rangeLabel,
  money,
  kpis,
  listedCount,
}: {
  cardName: string
  rangeLabel: string
  money: PlainMoney
  kpis: BusinessKpis
  listedCount: number
}) {
  const lines = plainLines(money, { unknownCostSales: kpis.unknownCostSales, listedCount })
  return (
    // It keeps the Rundown card's gold look: same card, fewer words.
    <section className="card rundown plain-card">
      <h2>{cardName}</h2>
      <p className="plain-range">{rangeLabel}</p>

      <div className="plain-figures">
        <Figure
          label="Money in"
          value={formatCents(money.moneyIn)}
          note="Cash from selling, after the platform's cut and the postage."
          tone={money.moneyIn > 0 ? 'pos' : money.moneyIn < 0 ? 'neg' : ''}
        />
        <Figure label="Money out" value={formatCents(money.moneyOut)} note="Cash spent buying discs and posting them." />
        <Figure
          label="Profit"
          value={formatCents(kpis.realizedProfit)}
          note="What is left on the discs that sold, after what they cost."
          tone={profitTone(kpis.realizedProfit)}
        />
      </div>

      {lines.length > 0 && (
        <ul className="plain-notes">
          {lines.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      )}

      <p className="plain-foot">
        Every sale and purchase is listed in the <Link to="/business/ledger">ledger</Link>.
      </p>
    </section>
  )
}
