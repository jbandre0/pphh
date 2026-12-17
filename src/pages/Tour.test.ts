import { describe, expect, it } from 'vitest'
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

  it('keeps the house style: no em dashes, no personal names', () => {
    const text = JSON.stringify(TOUR_SLIDES)
    expect(text).not.toMatch(/[—–]/)
    expect(text).not.toMatch(/brian|aubrey|yasin/i)
  })
})
