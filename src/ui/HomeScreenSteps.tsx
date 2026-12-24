// A picture walk through of Add to Home Screen on an iPhone, opened from the
// last slide of the tour. The screenshots live in public/howto. They are
// cropped so no names, contacts or wallpaper are in them: the repo is public.
import { useEffect, useRef, useState } from 'react'

/** A gold marker over the thing to tap. Center and size, in percent of the
 *  picture. Leave h out for a circle. */
export interface StepMark {
  x: number
  y: number
  w: number
  h?: number
}

export interface HomeStep {
  file: string
  width: number
  height: number
  alt: string
  caption: string
  mark?: StepMark
}

export const HOME_STEPS: HomeStep[] = [
  {
    file: '1-menu.jpg',
    width: 680,
    height: 517,
    alt: 'The sign in page open in Safari, with the address bar along the bottom of the screen.',
    caption: 'Open the app in Safari and tap the three lines next to the address.',
    mark: { x: 28.5, y: 84, w: 13 },
  },
  {
    file: '2-share.jpg',
    width: 600,
    height: 512,
    alt: 'The Safari menu, with Share part way down the list.',
    caption: 'Tap Share.',
    mark: { x: 49.9, y: 55.7, w: 85.5, h: 12.4 },
  },
  {
    file: '3-add.jpg',
    width: 680,
    height: 995,
    alt: 'The share sheet, scrolled down to a list that ends with Add to Home Screen.',
    caption: 'Scroll down the list, tap Add to Home Screen, then tap Add at the top right.',
    mark: { x: 50, y: 89.7, w: 96.4, h: 8.9 },
  },
  {
    file: '4-done.jpg',
    width: 280,
    height: 270,
    alt: 'The app icon sitting on an iPhone home screen, labelled PPHH.',
    caption: 'That is it. Open it from your home screen and it fills the screen, with no address bar.',
  },
]

const SWIPE = 56

export function HomeScreenSteps({ onClose }: { onClose: () => void }) {
  const [i, setI] = useState(0)
  const [dir, setDir] = useState<'next' | 'prev'>('next')
  const heading = useRef<HTMLHeadingElement>(null)
  const touch = useRef<{ x: number; y: number } | null>(null)
  const step = HOME_STEPS[i]!
  const last = i === HOME_STEPS.length - 1

  function go(to: number) {
    if (to < 0) return
    if (to >= HOME_STEPS.length) {
      onClose()
      return
    }
    setDir(to > i ? 'next' : 'prev')
    setI(to)
  }

  // Read each step out when it changes
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
  }, [i])

  return (
    <div
      className="howto"
      // The tour behind this listens for the same things. Keep them here.
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation()
          onClose()
        } else if (e.key === 'ArrowRight') {
          e.stopPropagation()
          go(i + 1)
        } else if (e.key === 'ArrowLeft') {
          e.stopPropagation()
          go(i - 1)
        }
      }}
      onTouchStart={(e) => {
        e.stopPropagation()
        const t = e.touches[0]
        touch.current = t ? { x: t.clientX, y: t.clientY } : null
      }}
      onTouchEnd={(e) => {
        e.stopPropagation()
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
          Step {i + 1} of {HOME_STEPS.length}
        </span>
        <button type="button" className="btn tour-skip" onClick={onClose}>
          Back to the tour
        </button>
      </div>

      <div className="tour-body">
        <div key={i} className={`howto-step tour-in-${dir}`}>
          <h2 ref={heading} tabIndex={-1} className="howto-caption">
            {step.caption}
          </h2>
          {/* Never stretch a picture past its own pixels: the home screen
              shot is small, and upscaling it just makes it soft. */}
          <div className="howto-shot" style={{ aspectRatio: `${step.width} / ${step.height}`, maxWidth: step.width }}>
            <img
              src={`${import.meta.env.BASE_URL}howto/${step.file}`}
              width={step.width}
              height={step.height}
              alt={step.alt}
              decoding="async"
            />
            {step.mark && (
              <span
                className={step.mark.h ? 'howto-mark howto-band' : 'howto-mark howto-ring'}
                style={{
                  left: `${step.mark.x}%`,
                  top: `${step.mark.y}%`,
                  width: `${step.mark.w}%`,
                  ...(step.mark.h ? { height: `${step.mark.h}%` } : null),
                }}
                aria-hidden="true"
              />
            )}
          </div>
        </div>
      </div>

      <div className="tour-foot">
        <div className="tour-dots" aria-hidden="true">
          {HOME_STEPS.map((_, n) => (
            <span key={n} className={n === i ? 'on' : n < i ? 'done' : ''} />
          ))}
        </div>
        <div className="tour-actions row">
          <button type="button" className="btn" style={{ flex: '1 1 0' }} disabled={i === 0} onClick={() => go(i - 1)}>
            Back
          </button>
          <button type="button" className="btn btn-primary" style={{ flex: '2 1 0' }} onClick={() => go(i + 1)}>
            {last ? 'Done' : 'Next'}
          </button>
        </div>
      </div>
    </div>
  )
}
