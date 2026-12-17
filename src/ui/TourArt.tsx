// Little pictures for the app tour. Drawn with theme colors so they follow
// light and dark mode, and they work offline (no image files).
export type ArtName = 'quick' | 'story' | 'find' | 'bag' | 'where' | 'business' | 'wish' | 'safe'

function Pill({ x, y, w, label, tone }: { x: number; y: number; w: number; label: string; tone: 'pos' | 'neg' | 'gold' }) {
  return (
    <g>
      <rect className={`ta-pill-${tone}`} x={x} y={y} width={w} height={22} rx={11} />
      <text className={`ta-t-${tone}`} x={x + w / 2} y={y + 15} fontSize="11" fontWeight="700" textAnchor="middle">
        {label}
      </text>
    </g>
  )
}

const ART: Record<ArtName, () => React.JSX.Element> = {
  // A mold box with its suggestion list
  quick: () => (
    <>
      <rect className="ta-card" x="30" y="12" width="260" height="36" rx="10" />
      <text className="ta-ink" x="44" y="35" fontSize="15" fontWeight="600">
        Ro
      </text>
      <rect className="ta-gold" x="62" y="24" width="2" height="14" />
      <rect className="ta-card" x="30" y="56" width="260" height="102" rx="12" />
      <rect className="ta-soft" x="36" y="62" width="248" height="30" rx="8" />
      {[
        ['Roc3', 'Innova', '5 | 4 | 0 | 3'],
        ['Roc', 'Innova', '4 | 4 | 0 | 3'],
        ['Roadrunner', 'Innova', '9 | 5 | -4 | 1'],
      ].map(([mold, brand, flight], i) => (
        <g key={mold}>
          <text className="ta-ink" x="48" y={82 + i * 31} fontSize="13" fontWeight="700">
            {mold}
          </text>
          <text className="ta-muted" x={48 + (mold!.length > 5 ? 82 : 42)} y={82 + i * 31} fontSize="11">
            {brand}
          </text>
          <text className="ta-muted" x="272" y={82 + i * 31} fontSize="11" textAnchor="end">
            {flight}
          </text>
        </g>
      ))}
    </>
  ),

  // A disc and what is known about it
  story: () => (
    <>
      <circle className="ta-gold" cx="80" cy="85" r="54" />
      <circle className="ta-card" cx="80" cy="85" r="36" />
      <circle className="ta-bg" cx="80" cy="85" r="12" />
      {[
        ['Condition', 'Good'],
        ['Paid', '$18.00'],
        ['Flight', '12 | 5 | -1.5 | 2'],
      ].map(([k, v], i) => (
        <g key={k}>
          <rect className="ta-card" x="156" y={22 + i * 46} width="150" height="38" rx="10" />
          <text className="ta-muted" x="168" y={37 + i * 46} fontSize="10">
            {k}
          </text>
          <text className="ta-ink" x="168" y={52 + i * 46} fontSize="13" fontWeight="700">
            {v}
          </text>
        </g>
      ))}
    </>
  ),

  // Search, filter chips and the three views
  find: () => (
    <>
      <rect className="ta-card" x="20" y="12" width="280" height="34" rx="17" />
      <circle className="ta-line-s" cx="40" cy="29" r="6" />
      <path className="ta-line-s" d="M45 34l5 5" />
      <text className="ta-muted" x="60" y="33" fontSize="12">
        Search mold, brand, plastic...
      </text>
      <Pill x={20} y={58} w={70} label="Keeper" tone="gold" />
      <rect className="ta-card" x="98" y="58" width="52" height="22" rx="11" />
      <text className="ta-ink" x="124" y="73" fontSize="11" fontWeight="700" textAnchor="middle">
        Flip
      </text>
      <rect className="ta-card" x="158" y="58" width="66" height="22" rx="11" />
      <text className="ta-ink" x="191" y="73" fontSize="11" fontWeight="700" textAnchor="middle">
        Innova
      </text>
      {['Grid', 'List', 'Chart'].map((v, i) => (
        <g key={v}>
          <rect className={i === 2 ? 'ta-soft' : 'ta-card'} x={20 + i * 96} y="96" width="88" height="60" rx="12" />
          <text className="ta-ink" x={64 + i * 96} y="132" fontSize="12" fontWeight="700" textAnchor="middle">
            {v}
          </text>
        </g>
      ))}
    </>
  ),

  // The flight chart with a shaded hole
  bag: () => (
    <>
      <rect className="ta-card" x="40" y="10" width="250" height="132" rx="10" />
      <rect className="ta-hole" x="52" y="20" width="84" height="46" rx="6" />
      <text className="ta-gold-t" x="94" y="48" fontSize="10" fontWeight="700" textAnchor="middle">
        hole
      </text>
      {[
        [170, 30], [200, 46], [232, 38], [250, 70], [150, 86], [182, 98], [214, 112], [264, 104], [120, 118],
      ].map(([cx, cy], i) => (
        <circle key={i} className={i === 4 ? 'ta-gold' : 'ta-dot'} cx={cx} cy={cy} r="7" />
      ))}
      <text className="ta-muted" x="40" y="162" fontSize="10">
        Understable
      </text>
      <text className="ta-muted" x="290" y="162" fontSize="10" textAnchor="end">
        Overstable
      </text>
      <text className="ta-muted" x="14" y="24" fontSize="10">
        Fast
      </text>
      <text className="ta-muted" x="14" y="138" fontSize="10">
        Slow
      </text>
    </>
  ),

  // Checking a spot
  where: () => (
    <>
      <text className="ta-ink" x="24" y="22" fontSize="13" fontWeight="700">
        Check this spot: Car
      </text>
      {[
        ['Aviar', 'Innova', '✓ Here', 'pos'],
        ['Buzzz', 'Discraft', '✓ Here', 'pos'],
        ['Volt', 'MVP', 'X', 'neg'],
      ].map(([mold, brand, label, tone], i) => (
        <g key={mold}>
          <rect className="ta-card" x="20" y={34 + i * 41} width="280" height="35" rx="10" />
          <text className="ta-ink" x="34" y={56 + i * 41} fontSize="13" fontWeight="700">
            {mold}
          </text>
          <text className="ta-muted" x="86" y={56 + i * 41} fontSize="11">
            {brand}
          </text>
          <Pill x={218} y={40 + i * 41} w={72} label={label!} tone={tone as 'pos' | 'neg'} />
        </g>
      ))}
    </>
  ),

  // A profit tile and a month chart
  business: () => (
    <>
      <rect className="ta-card" x="20" y="16" width="124" height="70" rx="12" />
      <text className="ta-muted" x="32" y="36" fontSize="11">
        You keep
      </text>
      <text className="ta-t-pos" x="32" y="66" fontSize="24" fontWeight="800">
        $24.10
      </text>
      <rect className="ta-card" x="20" y="96" width="124" height="52" rx="12" />
      <text className="ta-muted" x="32" y="116" fontSize="11">
        Bought, sold, traded
      </text>
      <text className="ta-ink" x="32" y="136" fontSize="12" fontWeight="700">
        All in the ledger
      </text>
      <rect className="ta-card" x="156" y="16" width="144" height="132" rx="12" />
      {[34, 58, 44, 82, 66].map((h, i) => (
        <rect key={i} className={i === 3 ? 'ta-gold' : 'ta-dot'} x={170 + i * 25} y={132 - h} width="16" height={h} rx="4" />
      ))}
    </>
  ),

  // The hunt list
  wish: () => (
    <>
      <path
        className="ta-gold"
        d="M62 132s-38-24-38-54a21.5 21.5 0 0 1 38-14 21.5 21.5 0 0 1 38 14c0 30-38 54-38 54z"
      />
      <rect className="ta-card" x="120" y="34" width="184" height="100" rx="12" />
      <text className="ta-ink" x="134" y="60" fontSize="14" fontWeight="700">
        Roc3, Champion
      </text>
      <Pill x={134} y={70} w={92} label="Hunting now" tone="gold" />
      <rect className="ta-gold" x="134" y="100" width="156" height="24" rx="12" />
      <text className="ta-ink-on-gold" x="212" y="117" fontSize="12" fontWeight="800" textAnchor="middle">
        Found it
      </text>
    </>
  ),

  // Phone, offline copy and backup
  safe: () => (
    <>
      <rect className="ta-card" x="106" y="8" width="108" height="154" rx="20" />
      <circle className="ta-gold" cx="160" cy="62" r="26" />
      <circle className="ta-bg" cx="160" cy="62" r="9" />
      <text className="ta-ink" x="160" y="112" fontSize="12" fontWeight="800" textAnchor="middle">
        Hut Hut
      </text>
      <Pill x={128} y={124} w={64} label="Saved" tone="pos" />
      <rect className="ta-card" x="12" y="40" width="84" height="56" rx="12" />
      <text className="ta-ink" x="54" y="64" fontSize="12" fontWeight="700" textAnchor="middle">
        Nightly
      </text>
      <text className="ta-muted" x="54" y="82" fontSize="11" textAnchor="middle">
        backup
      </text>
      <rect className="ta-card" x="224" y="40" width="84" height="56" rx="12" />
      <text className="ta-ink" x="266" y="64" fontSize="12" fontWeight="700" textAnchor="middle">
        No signal?
      </text>
      <text className="ta-muted" x="266" y="82" fontSize="11" textAnchor="middle">
        Still works
      </text>
    </>
  ),
}

export function TourArt({ name }: { name: ArtName }) {
  const Art = ART[name]
  return (
    <svg className="tour-art" viewBox="0 0 320 170" aria-hidden="true" focusable="false">
      <Art />
    </svg>
  )
}
