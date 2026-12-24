// Cash in and cash out, for the Simple view of the Business page.
//
// The dashboard's own numbers answer "how is the flipping going": profit,
// margin, return on what was spent. This answers a different question, the
// one the other half of the household asks: what money actually came in,
// and what money actually went out.
//
// So this counts cash, not value. A trade is two discs changing hands and no
// money, so the discs are not counted here, only whatever postage or fees
// were really paid on the trade. The one thing left out is tax paid inside a
// trade, which the ledger folds into the new disc's cost and cannot be
// pulled back out. Discs swapped with tax on top are rare enough to live
// with, and leaving it out understates money out rather than overstating
// what is left.
import { formatCents } from './format'
import { inRange, type DateRange } from './kpis'
import type { Ledger } from './ledger'

export interface PlainMoney {
  /** Cash in from selling, after the platform's cut and postage. Refunds are taken off. */
  moneyIn: number
  /** Cash out getting discs and sending them, after anything sent back. */
  moneyOut: number
  /** moneyIn minus moneyOut: the cash the flipping moved over the period. */
  difference: number
  /** Discs sold for money. A return takes one off again. */
  soldForCash: number
  /** Discs bought for money. */
  boughtForCash: number
  /** Discs that came in by trade, no money involved. */
  tradedIn: number
  /** Discs that went out by trade. */
  tradedOut: number
  /** Money handed back to a buyer, already taken off moneyIn. */
  refunded: number
}

export function plainMoney(ledger: Ledger, range: DateRange): PlainMoney {
  const m: PlainMoney = {
    moneyIn: 0, moneyOut: 0, difference: 0, soldForCash: 0, boughtForCash: 0, tradedIn: 0, tradedOut: 0, refunded: 0,
  }

  for (const e of ledger.entries) {
    if (!inRange(e.date, range)) continue
    switch (e.kind) {
      case 'sale':
        // netProceeds is already price plus postage charged, less the cut,
        // the label and anything else.
        m.moneyIn += e.netProceeds
        m.soldForCash += e.saleCount
        break
      case 'refund_return':
      case 'refund_partial':
        // A refund carries a negative one: money going back out.
        m.moneyIn += e.netProceeds
        m.soldForCash += e.saleCount
        if (e.netProceeds < 0) m.refunded -= e.netProceeds
        break
      case 'trade_out':
        // The disc is not money. What he paid to send it is.
        m.moneyOut += e.fees + e.shippingPaid + e.otherCosts
        m.tradedOut += 1
        break
      case 'purchase_return':
        // Money coming back from a purchase he sent back.
        m.moneyOut -= e.netProceeds
        break
    }
  }

  for (const a of ledger.acquisitions) {
    if (!inRange(a.date, range)) continue
    if (a.kind === 'buy') {
      m.moneyOut += a.basis
      m.boughtForCash += 1
    } else {
      m.tradedIn += 1
    }
  }

  m.difference = m.moneyIn - m.moneyOut
  return m
}

const discs = (n: number) => `${n} disc${n === 1 ? '' : 's'}`

/** The sentences under the three figures. Plain words, no jargon, and every
 *  one of them is left out when it has nothing to say. */
export function plainLines(m: PlainMoney, extras: { unknownCostSales: number; listedCount: number }): string[] {
  const lines: string[] = []
  const traded = Math.max(m.tradedIn, m.tradedOut)

  if (m.soldForCash > 0 || m.boughtForCash > 0) {
    const parts: string[] = []
    if (m.soldForCash > 0) parts.push(`sold ${discs(m.soldForCash)}`)
    if (m.boughtForCash > 0) parts.push(`bought ${discs(m.boughtForCash)}`)
    lines.push(`${parts.join(', ')}.`.replace(/^./, (c) => c.toUpperCase()))
  } else if (traded === 0 && m.refunded === 0) {
    lines.push('Nothing bought or sold in this stretch.')
  }

  if (traded > 0) {
    lines.push(`${discs(traded)} changed hands by trade, with no money in it.`)
  }

  // Without this, a quiet month with one refund in it shows money in below
  // zero and nothing to explain why.
  if (m.refunded > 0) {
    lines.push(`${formatCents(m.refunded)} went back to a buyer as a refund, so it is off the money in.`)
  }

  if (extras.unknownCostSales > 0) {
    const one = extras.unknownCostSales === 1
    const it = one ? 'it' : 'them'
    lines.push(`${discs(extras.unknownCostSales)} sold that ${one ? 'was' : 'were'} owned before the app started, so there is no profit figure for ${it}. What ${it} sold for is in money in.`)
  }

  if (extras.listedCount > 0) {
    lines.push(`${discs(extras.listedCount)} listed for sale right now.`)
  }

  return lines
}
