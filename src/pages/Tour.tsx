// The app tour: a short, swipeable walk through everything the app does.
// Shown from the welcome screen, and any time from More or Settings.
// Plain text only; keep personal names and notes out of here (public repo).
import { useEffect, useRef, useState } from 'react'
import { HomeScreenSteps } from '../ui/HomeScreenSteps'
import { Icon, type IconName } from '../ui/Icon'
import { TourArt, type ArtName } from '../ui/TourArt'

export interface TourSlide {
  art: ArtName
  icon: IconName
  title: string
  body: string
  points: string[]
  /** Where "Open it" goes (a hash route). */
  open: { label: string; hash: string }
  /** Show the Add to Home Screen picture steps on this slide. */
  howTo?: boolean
}

export const TOUR_SLIDES: TourSlide[] = [
  {
    art: 'quick',
    icon: 'plus',
    title: 'Add a disc in seconds',
    body: 'Type a few letters of the mold and tap it. Brand, type and flight numbers fill in.',
    points: [
      'Pick the brand and plastic from the lists, add the weight, press Enter, and the next disc starts.',
      'Brand, plastic and location carry over, so a shelf of the same thing goes fast.',
      'Snap a pile of photos and finish each disc later.',
    ],
    open: { label: 'Open Quick add', hash: '#/collection/quick' },
  },
  {
    art: 'story',
    icon: 'disc',
    title: 'Every disc has a story',
    body: 'Each disc keeps its photos, weight, color, stamp and notes in one place.',
    points: [
      'Condition and a wear log show how a disc has aged.',
      'Where you got it and what you paid, so the profit math works later.',
      'Your own flight numbers beat the printed ones on every chart.',
      'Add another like this makes the second and third copy easy.',
    ],
    open: { label: 'Open the collection', hash: '#/collection' },
  },
  {
    art: 'find',
    icon: 'search',
    title: 'Find anything fast',
    body: 'Search by mold, brand, plastic or color.',
    points: [
      'Filter by keeper or flip, location, condition, weight and more. Save a filter as a view.',
      'Switch between the photo grid, a list, and the flight chart.',
      'Stats shows your brands, molds, how the collection grew, and what it all cost.',
    ],
    open: { label: 'Open Stats', hash: '#/collection/stats' },
  },
  {
    art: 'bag',
    icon: 'bag',
    title: 'Bags and the flight chart',
    body: 'Build a bag and see where every disc flies. Speed runs up the side, stability across.',
    points: [
      'Shaded spots are holes: places in the bag with nothing to throw.',
      'Ideas suggests discs you already own that fill a hole, and flags discs that fly about the same.',
      'Suggestions, never rules.',
    ],
    open: { label: 'Open Bags', hash: '#/bags' },
  },
  {
    art: 'where',
    icon: 'pin',
    title: 'Where is that disc?',
    body: 'Give discs a place: a shelf, a bin, a bag, the car.',
    points: [
      'Inventory shows what is in each spot.',
      'Check this spot walks you through it. Tap Here or the X on each disc.',
      "What's in the car is right on the home screen.",
    ],
    open: { label: 'Open Inventory', hash: '#/audit' },
  },
  {
    art: 'business',
    icon: 'dollar',
    title: 'Run the flips like a business',
    body: 'The Business tab tracks what you buy, sell and trade.',
    points: [
      'Two views at the top: Everything has the tiles and charts, Simple is money in, money out and profit in plain words. Each person picks their own.',
      'Bought: one disc or a whole lot. The cost is split across the discs for you.',
      'Sold: what you keep and your profit, before you save. Fees fill in from Settings.',
      'List it, Trade and Refund live on the disc page. Ledger exports a spreadsheet for tax time.',
      'Keepers do not count as business until you sell one.',
    ],
    open: { label: 'Open Business', hash: '#/business' },
  },
  {
    art: 'wish',
    icon: 'heart',
    title: 'The hunt list',
    body: 'Add the discs you are chasing and mark the ones you are hunting right now.',
    points: ['Set the most you would pay.', 'When you find one, tap Found it. It lands in your collection with what you paid.'],
    open: { label: 'Open the wishlist', hash: '#/wishlist' },
  },
  {
    art: 'safe',
    icon: 'stack',
    title: 'Yours to keep',
    body: 'It is built to be there when you need it.',
    points: [
      'Put it on your home screen and it opens like an app, full screen.',
      'No signal? Your discs, bags, business and wishlist still show.',
      'Backups run every night by themselves. You can save a copy any time in Settings.',
      'Light or dark is in Settings. You can replay this tour from More.',
    ],
    open: { label: 'Open Settings', hash: '#/settings' },
    howTo: true,
  },
]

const SWIPE = 56

export function Tour({ onClose, onGo }: { onClose: () => void; onGo: (hash: string) => void }) {
  const [i, setI] = useState(0)
  const [dir, setDir] = useState<'next' | 'prev'>('next')
  const [howTo, setHowTo] = useState(false)
  const dialog = useRef<HTMLDivElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const touch = useRef<{ x: number; y: number } | null>(null)
  const last = i === TOUR_SLIDES.length - 1
  const slide = TOUR_SLIDES[i]!

  function go(to: number) {
    if (to < 0 || to >= TOUR_SLIDES.length) return
    setDir(to > i ? 'next' : 'prev')
    setI(to)
  }

  // Lock the page behind, restore focus afterwards
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = overflow
      prev?.focus?.()
    }
  }, [])

  // Read each slide's title out when it changes
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
  }, [i])

  return (
    <div
      ref={dialog}
      className="tour"
      role="dialog"
      aria-modal="true"
      aria-label="App tour"
      onKeyDown={(e) => {
        if (howTo) {
          if (e.key === 'Escape') setHowTo(false)
          return
        }
        if (e.key === 'Escape') onClose()
        else if (e.key === 'ArrowRight') go(i + 1)
        else if (e.key === 'ArrowLeft') go(i - 1)
      }}
      onTouchStart={(e) => {
        if (howTo) return
        const t = e.touches[0]
        touch.current = t ? { x: t.clientX, y: t.clientY } : null
      }}
      onTouchEnd={(e) => {
        if (howTo) return
        const s = touch.current
        const t = e.changedTouches[0]
        touch.current = null
        if (!s || !t) return
        const dx = t.clientX - s.x
        if (Math.abs(dx) > SWIPE && Math.abs(t.clientY - s.y) < SWIPE) go(dx < 0 ? i + 1 : i - 1)
      }}
    >
      <div className="tour-top">
        <span className="tour-step" aria-live="polite">
          {i + 1} of {TOUR_SLIDES.length}
        </span>
        <button type="button" className="btn tour-skip" onClick={onClose}>
          {last ? 'Close' : 'Skip'}
        </button>
      </div>

      <div className="tour-body">
        <div key={i} className={`tour-slide tour-in-${dir}`}>
          <div className="tour-art-wrap">
            <TourArt name={slide.art} />
          </div>
          <h2 ref={heading} tabIndex={-1} className="tour-title">
            <Icon name={slide.icon} size={24} />
            {slide.title}
          </h2>
          <p className="tour-lead">{slide.body}</p>
          <ul className="tour-points">
            {slide.points.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
          {slide.howTo && (
            <button type="button" className="btn howto-start" onClick={() => setHowTo(true)}>
              <Icon name="phone" size={20} />
              Show me how to add it
            </button>
          )}
          <button type="button" className="tour-open" onClick={() => onGo(slide.open.hash)}>
            {slide.open.label} ›
          </button>
        </div>
      </div>

      <div className="tour-foot">
        <div className="tour-dots" aria-hidden="true">
          {TOUR_SLIDES.map((_, n) => (
            <span key={n} className={n === i ? 'on' : n < i ? 'done' : ''} />
          ))}
        </div>
        {last ? (
          <div className="tour-actions stack" style={{ gap: 8 }}>
            <button type="button" className="btn btn-primary btn-block" onClick={() => onGo('#/collection/quick')}>
              Add my first disc
            </button>
            <button type="button" className="btn btn-block" onClick={() => onGo('#/')}>
              Start looking around
            </button>
          </div>
        ) : (
          <div className="tour-actions row">
            <button type="button" className="btn" style={{ flex: '1 1 0' }} disabled={i === 0} onClick={() => go(i - 1)}>
              Back
            </button>
            <button type="button" className="btn btn-primary" style={{ flex: '2 1 0' }} onClick={() => go(i + 1)}>
              Next
            </button>
          </div>
        )}
      </div>

      {howTo && <HomeScreenSteps onClose={() => setHowTo(false)} />}
    </div>
  )
}
