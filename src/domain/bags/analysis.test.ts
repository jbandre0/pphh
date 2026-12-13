import { describe, expect, it } from 'vitest'
import { draft } from '../defaults'
import type { Disc } from '../types'
import {
  bagOrder,
  clusterPoints,
  coverage,
  findGaps,
  findOverlaps,
  stabilityBand,
  stabilityOf,
  toPoints,
  type ChartPoint,
  type SpeedBand,
  type StabilityBand,
} from './analysis'

let n = 0
function disc(mold: string, type: Disc['type'], f: [number | null, number | null, number | null, number | null], extra: Partial<Disc> = {}): Disc {
  const [speed, glide, turn, fade] = f
  return {
    ...(draft('discs', { mold, type, speed, glide, turn, fade, ...extra }) as Disc),
    id: `d${++n}`,
    household_id: 'h',
    created_at: '',
    updated_at: '',
    deleted_at: null,
    version: 1,
  }
}

const aviar = disc('Aviar', 'putter', [2, 3, 0, 1])
const zone = disc('Zone', 'putter', [4, 3, 0, 3])
const buzzz = disc('Buzzz', 'midrange', [5, 4, -1, 1])
const roc3 = disc('Roc3', 'midrange', [5, 4, 0, 3])
const leopard3 = disc('Leopard3', 'fairway', [7, 5, -2, 1])
const teebird3 = disc('Teebird3', 'fairway', [7, 5, 0, 2])
const firebird = disc('Firebird', 'fairway', [9, 3, 0, 4])
const destroyer = disc('Destroyer', 'distance', [12, 5, -1, 3])
const unknown = disc('Mystery', null, [null, null, null, null])

describe('stability', () => {
  it('is turn plus fade, bands at -1 and 2.5', () => {
    expect(stabilityOf(-1, 3)).toBe(2)
    expect(stabilityOf(null, null)).toBeNull()
    expect(stabilityBand(-1)).toBe('under')
    expect(stabilityBand(-0.5)).toBe('neutral')
    expect(stabilityBand(2)).toBe('neutral')
    expect(stabilityBand(2.5)).toBe('over')
  })

  it('uses his personal numbers when present', () => {
    const beat = disc('Destroyer', 'distance', [12, 5, -1, 3], { personal_turn: -3, personal_fade: 1 })
    const { points } = toPoints([beat])
    expect(points[0]).toMatchObject({ stability: -2, stabilityBand: 'under', personal: true })
  })

  it('keeps discs without numbers off the chart but reports them', () => {
    const r = toPoints([aviar, unknown])
    expect(r.points).toHaveLength(1)
    expect(r.unplotted).toEqual([unknown])
  })

  it('falls back to speed for discs without a type', () => {
    const typeless = disc('Thing', null, [8, 5, -2, 1])
    expect(toPoints([typeless]).points[0]!.speedBand).toBe('fairway')
  })
})

describe('coverage and gaps', () => {
  const bag = [aviar, zone, buzzz, roc3, leopard3, teebird3, firebird, destroyer]

  it('places each disc in its cell', () => {
    const c = coverage(toPoints(bag).points)
    expect(c.get('putter:neutral')!.map((p) => p.disc.mold)).toEqual(['Aviar'])
    expect(c.get('putter:over')!.map((p) => p.disc.mold)).toEqual(['Zone'])
    expect(c.get('fairway:over')!.map((p) => p.disc.mold)).toEqual(['Firebird'])
    expect(c.get('distance:neutral')!.map((p) => p.disc.mold)).toEqual(['Destroyer'])
  })

  it('names empty spots and finds candidates he already owns', () => {
    const wraith = disc('Wraith', 'distance', [11, 5, -1, 3])
    const sidewinder = disc('Sidewinder', 'fairway', [9, 5, -3, 1]) // under, but fairway:under is filled
    const thrasher = disc('Thrasher', 'distance', [12, 5, -3, 2])
    const sold = disc('Shryke', 'distance', [13, 6, -2, 2], { status: 'sold' })
    const gaps = findGaps(bag, [...bag, wraith, sidewinder, thrasher, sold], { roomLeft: 12 })
    const keys = gaps.map((g) => g.cell)
    expect(keys).toContain('distance:under')
    expect(keys).toContain('distance:over')
    expect(keys).toContain('midrange:under')
    expect(keys).not.toContain('fairway:under')
    const under = gaps.find((g) => g.cell === 'distance:under')!
    expect(under.message).toBe('No understable distance yet, easy distance and big turnover shots.')
    expect(under.candidates.map((d) => d.mold)).toEqual(['Thrasher']) // sold Shryke excluded
  })

  it('stays quiet about putter extras when the bag is full', () => {
    const gaps = findGaps([buzzz], [buzzz], { roomLeft: 0 })
    expect(gaps.map((g) => g.cell)).toContain('putter:neutral')
    expect(gaps.map((g) => g.cell)).not.toContain('putter:under')
  })

  it('handles an empty bag and discs with missing numbers', () => {
    expect(findGaps([], [], { roomLeft: 20 })).toHaveLength(12)
    expect(findGaps([unknown], [unknown], { roomLeft: 19 })).toHaveLength(12)
  })
})

describe('overlaps', () => {
  it('groups near-identical discs and treats same-mold as backups', () => {
    const d2 = disc('Destroyer', 'distance', [12, 5, -1, 3], { weight_g: 172 })
    const d1 = { ...destroyer, weight_g: 175 }
    const wraith = disc('Wraith', 'distance', [11, 5, -1, 3])
    const o = findOverlaps([d1, d2, wraith, buzzz, aviar])
    expect(o).toHaveLength(1)
    expect(o[0]!.discs.map((d) => d.mold).sort()).toEqual(['Destroyer', 'Destroyer', 'Wraith'])
    expect(o[0]!.sameMold).toBe(false)
    const same = findOverlaps([d1, d2])
    expect(same[0]!.sameMold).toBe(true)
    expect(same[0]!.message).toMatch(/Backups or different wear levels/)
  })

  it('does not group different shots', () => {
    expect(findOverlaps([buzzz, roc3, teebird3, leopard3])).toEqual([])
  })
})

describe('bagOrder', () => {
  it('puts putters first, then by speed, unknowns last', () => {
    expect(bagOrder([destroyer, unknown, buzzz, aviar, teebird3]).map((d) => d.mold)).toEqual([
      'Aviar', 'Buzzz', 'Teebird3', 'Destroyer', 'Mystery',
    ])
  })
})

describe('clusterPoints', () => {
  const pt = (speed: number, stability: number, speedBand: SpeedBand = 'midrange', stabilityBand: StabilityBand = 'neutral'): ChartPoint =>
    ({ disc: {} as never, speed, stability, glide: null, speedBand, stabilityBand, personal: false })

  it('puts discs on the same spot in one circle', () => {
    const cl = clusterPoints([pt(5, 0), pt(5, 0), pt(5, 0)])
    expect(cl).toHaveLength(1)
    expect(cl[0]!.points).toHaveLength(3)
    expect(cl[0]!.plotSpeed).toBe(5)
    expect(cl[0]!.plotStability).toBe(0)
  })

  it('keeps whole numbers apart', () => {
    expect(clusterPoints([pt(5, 0), pt(5, 1)])).toHaveLength(2)
    expect(clusterPoints([pt(5, 0), pt(6, 0)])).toHaveLength(2)
  })

  it('snaps a half step onto the nearest whole one', () => {
    // Two circles 0.5 apart would overlap far enough to smudge both counts.
    const cl = clusterPoints([pt(5, 2), pt(5, 1.5)])
    expect(cl).toHaveLength(1)
    expect(cl[0]!.points).toHaveLength(2)
    expect(cl[0]!.plotStability).toBe(2)
  })

  it('never puts two circles less than a whole step apart', () => {
    const every: ChartPoint[] = []
    for (const sb of ['putter', 'midrange', 'fairway', 'distance'] as SpeedBand[])
      for (const tb of ['under', 'neutral', 'over'] as StabilityBand[])
        for (let sp = -2; sp <= 17; sp += 0.5) for (let st = -7; st <= 8; st += 0.5) every.push(pt(sp, st, sb, tb))
    const cl = clusterPoints(every)
    for (const c of cl) {
      expect(Number.isInteger(c.plotSpeed)).toBe(true)
      expect(Number.isInteger(c.plotStability)).toBe(true)
    }
    for (let i = 0; i < cl.length; i++)
      for (let j = i + 1; j < cl.length; j++)
        expect(Math.abs(cl[i]!.plotSpeed - cl[j]!.plotSpeed) + Math.abs(cl[i]!.plotStability - cl[j]!.plotStability)).toBeGreaterThanOrEqual(1)
  })

  it('merges points the chart would draw on top of each other', () => {
    // Both are typed putters, so both get pulled to the top of the putter
    // row. Two circles there would be one circle with another hidden under it.
    const cl = clusterPoints([pt(9, 0, 'putter'), pt(11, 0, 'putter')])
    expect(cl).toHaveLength(1)
    expect(cl[0]!.points).toHaveLength(2)
    expect(cl[0]!.plotSpeed).toBe(3)
  })

  it('pulls a point into its own band rather than its raw numbers', () => {
    const [c] = clusterPoints([pt(14, 0, 'midrange')])
    expect(c!.plotSpeed).toBe(6) // midrange row tops out at 6.25
    const [u] = clusterPoints([pt(5, -9, 'midrange', 'under')])
    expect(u!.plotStability).toBe(-4) // the understable column starts at -5
  })

  it('keeps the same numbers apart when the bands differ', () => {
    // A speed 4 putter and a speed 4 midrange belong in different rows.
    const cl = clusterPoints([pt(4, 0, 'putter'), pt(4, 0, 'midrange')])
    expect(cl).toHaveLength(2)
  })

  it('counts every disc exactly once', () => {
    const pts = [pt(5, 0), pt(5, 0), pt(9, 3), pt(2, -1), pt(9, 3), pt(9, 3)]
    const cl = clusterPoints(pts)
    expect(cl.reduce((n, c) => n + c.points.length, 0)).toBe(pts.length)
  })

  it('puts the heaviest spot first so it draws underneath', () => {
    const cl = clusterPoints([pt(2, -1), pt(9, 3), pt(9, 3), pt(5, 0), pt(5, 0), pt(5, 0)])
    expect(cl.map((c) => c.points.length)).toEqual([3, 2, 1])
  })

  it('has nothing to group in an empty collection', () => {
    expect(clusterPoints([])).toEqual([])
  })
})
