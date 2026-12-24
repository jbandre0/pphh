import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { HOME_STEPS } from '../ui/HomeScreenSteps'
import { TOUR_SLIDES } from './Tour'

describe('app tour copy', () => {
  it('covers each area once, in order', () => {
    expect(TOUR_SLIDES.map((s) => s.art)).toEqual(['quick', 'story', 'find', 'bag', 'where', 'business', 'wish', 'safe'])
    expect(new Set(TOUR_SLIDES.map((s) => s.title)).size).toBe(TOUR_SLIDES.length)
  })

  it('links only to screens that exist', () => {
    const routes = ['#/collection/quick', '#/collection', '#/collection/stats', '#/bags', '#/audit', '#/business', '#/wishlist', '#/settings']
    for (const s of TOUR_SLIDES) expect(routes, s.title).toContain(s.open.hash)
  })

  it('offers the home screen steps on the last slide only', () => {
    expect(TOUR_SLIDES.filter((s) => s.howTo).map((s) => s.art)).toEqual(['safe'])
  })

  it('keeps the house style: no em dashes, no personal names', () => {
    const text = JSON.stringify([TOUR_SLIDES, HOME_STEPS])
    expect(text).not.toMatch(/[—–]/)
    expect(text).not.toMatch(/brian|aubrey|yasin/i)
  })
})

describe('add to home screen steps', () => {
  it('ships a picture for every step', () => {
    expect(HOME_STEPS).toHaveLength(4)
    for (const s of HOME_STEPS) {
      expect(existsSync(new URL(`../../public/howto/${s.file}`, import.meta.url)), s.file).toBe(true)
      expect(s.alt.length, s.file).toBeGreaterThan(10)
      expect(s.caption.length, s.file).toBeGreaterThan(5)
    }
  })

  it('keeps every marker inside its picture', () => {
    for (const { file, mark } of HOME_STEPS) {
      if (!mark) continue
      expect(mark.x - mark.w / 2, file).toBeGreaterThanOrEqual(0)
      expect(mark.x + mark.w / 2, file).toBeLessThanOrEqual(100)
      if (mark.h) {
        expect(mark.y - mark.h / 2, file).toBeGreaterThanOrEqual(0)
        expect(mark.y + mark.h / 2, file).toBeLessThanOrEqual(100)
      }
    }
  })
})
