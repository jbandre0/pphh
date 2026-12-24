// Cash in and cash out, checked against the 15 transaction fixture whose
// every number is worked out by hand in fixture15.test.ts.
//
// All time money in (net proceeds of sales and refunds, trades left out):
//   T5 A 3052, T6 B 2187 + C 1863, T9 E 2000, T10 G 3338, T11 G back -4925,
//   T12 F 4500, T13 H 1500, T14 I 2560, T15 partial refund -500  = 15575
// All time money out (what the discs cost, plus cash paid on the trade):
//   A 2394, B 1800, C 1800, D 1800, E 1200, F 2700, G 2500 = 14194
//   T8 trade label 400                                     = 14594
import { describe, expect, it } from 'vitest'
import { presetRange } from './kpis'
import { buildLedger } from './ledger'
import { FIXTURE_DISCS, FIXTURE_SPECS } from './fixture15'
import { plainLines, plainMoney } from './plain'
import { build, mkDisc, type TxSpec } from './testkit'

const { transactions, lines } = build(FIXTURE_SPECS)
const ledger = buildLedger({ transactions, lines, discs: FIXTURE_DISCS })
const ALL = { from: null, to: null }

const ledgerOf = (specs: TxSpec[], ids: string[]) => {
  const { transactions: t, lines: l } = build(specs)
  return buildLedger({ transactions: t, lines: l, discs: ids.map((id) => mkDisc(id)) })
}

describe('plain money, all time', () => {
  it('counts the cash in and the cash out', () => {
    expect(plainMoney(ledger, ALL)).toEqual({
      moneyIn: 15575,
      moneyOut: 14594,
      difference: 981,
      soldForCash: 7,
      boughtForCash: 7,
      tradedIn: 1,
      tradedOut: 1,
      refunded: 5425,
    })
  })

  it('is not the same thing as profit', () => {
    // Profit on the discs that sold is 1981. The cash difference is smaller,
    // because money is still sitting in discs he has not sold.
    expect(plainMoney(ledger, ALL).difference).not.toBe(1981)
  })
})

describe('plain money, a month at a time', () => {
  it('counts a purchase in the month it was paid for', () => {
    const sep = { from: '2026-09-01', to: '2026-09-30' }
    const m = plainMoney(ledger, sep)
    // T1 to T4 bought A B C D E F; T5 and T6 sold A B C
    expect(m.boughtForCash).toBe(6)
    expect(m.moneyOut).toBe(2394 + 1800 + 1800 + 1800 + 1200 + 2700)
    expect(m.moneyIn).toBe(3052 + 2187 + 1863)
    expect(m.soldForCash).toBe(3)
  })

  it('takes a return off the month it lands in, not the month of the sale', () => {
    const oct = plainMoney(ledger, { from: '2026-10-01', to: '2026-10-31' })
    const nov = plainMoney(ledger, { from: '2026-11-01', to: '2026-11-30' })
    expect(oct.moneyIn).toBe(2000 + 3338) // E and G sold
    expect(oct.soldForCash).toBe(2)
    expect(nov.moneyIn).toBe(-4925 + 4500 + 1500 + 2560 - 500) // G came back
    expect(nov.soldForCash).toBe(3 - 1)
  })

  it('adds the months back up to the whole', () => {
    const months = ['2026-09', '2026-10', '2026-11'].map((m) =>
      plainMoney(ledger, { from: `${m}-01`, to: `${m}-31` }),
    )
    expect(months.reduce((a, m) => a + m.moneyIn, 0)).toBe(15575)
    expect(months.reduce((a, m) => a + m.moneyOut, 0)).toBe(14594)
  })

  it('works with the year preset', () => {
    expect(plainMoney(ledger, presetRange('ytd', '2026-12-24')).moneyIn).toBe(15575)
    expect(plainMoney(ledger, presetRange('ytd', '2027-01-04')).moneyIn).toBe(0)
  })
})

describe('plain money and trades', () => {
  it('counts no money for a straight swap, and the postage if there was any', () => {
    const l = ledgerOf(
      [
        { id: 'b', type: 'buy', date: '2026-05-01', amount: 1000, in: { X: 1000 } },
        { id: 't', type: 'trade', date: '2026-05-10', shipPaid: 400, out: { X: 2300 }, in: { Y: 2300 } },
      ],
      ['X', 'Y'],
    )
    expect(plainMoney(l, ALL)).toMatchObject({
      moneyIn: 0,
      moneyOut: 1400,
      boughtForCash: 1,
      tradedIn: 1,
      tradedOut: 1,
      soldForCash: 0,
    })
  })
})

describe('plain money and a purchase sent back', () => {
  it('puts the money back on the out side', () => {
    const l = ledgerOf(
      [
        { id: 'b', type: 'buy', date: '2026-05-01', amount: 2000, shipPaid: 300, in: { X: 2000 } },
        { id: 'r', type: 'refund', date: '2026-05-09', reverses: 'b', amount: 2000, out: { X: 2000 } },
      ],
      ['X'],
    )
    const m = plainMoney(l, ALL)
    expect(m.moneyOut).toBe(300) // the disc money came back, the postage did not
    expect(m.moneyIn).toBe(0)
    expect(m.boughtForCash).toBe(1)
  })
})

describe('plain money with nothing in it', () => {
  it('is all zeros', () => {
    expect(plainMoney(buildLedger({ transactions: [], lines: [], discs: [] }), ALL)).toEqual({
      moneyIn: 0, moneyOut: 0, difference: 0, soldForCash: 0, boughtForCash: 0, tradedIn: 0, tradedOut: 0, refunded: 0,
    })
  })
})

describe('the plain sentences', () => {
  const none = { moneyIn: 0, moneyOut: 0, difference: 0, soldForCash: 0, boughtForCash: 0, tradedIn: 0, tradedOut: 0, refunded: 0 }

  it('says what happened, in one line', () => {
    expect(plainLines({ ...none, soldForCash: 3, boughtForCash: 1 }, { unknownCostSales: 0, listedCount: 0 })).toEqual([
      'Sold 3 discs, bought 1 disc.',
    ])
  })

  it('leaves out the side that did not happen', () => {
    expect(plainLines({ ...none, boughtForCash: 2 }, { unknownCostSales: 0, listedCount: 0 })).toEqual(['Bought 2 discs.'])
  })

  it('says so when nothing happened', () => {
    expect(plainLines(none, { unknownCostSales: 0, listedCount: 0 })).toEqual(['Nothing bought or sold in this stretch.'])
  })

  it('calls a trade out as not money', () => {
    expect(plainLines({ ...none, tradedIn: 1, tradedOut: 1 }, { unknownCostSales: 0, listedCount: 0 })).toEqual([
      '1 disc changed hands by trade, with no money in it.',
    ])
  })

  it('explains a sale with no profit figure, and the listings', () => {
    const lines = plainLines({ ...none, soldForCash: 2 }, { unknownCostSales: 1, listedCount: 4 })
    expect(lines).toHaveLength(3)
    expect(lines[1]).toContain('owned before the app started')
    expect(lines[2]).toBe('4 discs listed for sale right now.')
  })

  it('keeps the house style', () => {
    const every = plainLines(
      { ...none, soldForCash: 1, boughtForCash: 1, tradedIn: 2, tradedOut: 2 },
      { unknownCostSales: 2, listedCount: 1 },
    )
    expect(every.join(' ')).not.toMatch(/[—–]/)
    expect(every.join(' ')).not.toMatch(/margin|ROI|cost of goods|net proceeds/i)
  })
})

describe('a quiet stretch with a refund in it', () => {
  it('explains why money in went below zero', () => {
    // The fixture's partial refund is 2026-11-25 and nothing else happens after.
    const m = plainMoney(ledger, { from: '2026-11-21', to: '2026-12-24' })
    expect(m.moneyIn).toBe(-500)
    expect(m.soldForCash).toBe(0)
    expect(m.refunded).toBe(500)
    expect(plainLines(m, { unknownCostSales: 0, listedCount: 0 })).toEqual([
      '$5.00 went back to a buyer as a refund, so it is off the money in.',
    ])
  })
})
