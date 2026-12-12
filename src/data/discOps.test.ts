// saveNewDiscs is the one door every add path goes through: quick add, the
// import, and the full form. A price typed in any of them has to come out
// the other side as a purchase the money engine can see.
import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import type { MoldSuggestion } from '../domain/catalog/suggest'
import { draft } from '../domain/defaults'
import { buildLedger } from '../domain/money/ledger'
import { saveNewDiscs } from './discOps'
import { LocalAdapter } from './localAdapter'

let n = 0
const opened: LocalAdapter[] = []
async function fresh(): Promise<LocalAdapter> {
  const a = await LocalAdapter.open(`discops-${++n}-${Math.random()}`)
  opened.push(a)
  return a
}
afterEach(async () => {
  while (opened.length) await opened.pop()!.destroy()
})

const newDisc = (over: Partial<Parameters<typeof draft<'discs'>>[1]> = {}) =>
  draft('discs', { mold: 'Buzzz', manufacturer: 'Discraft', type: 'midrange', status: 'owned', ...over })

async function ledgerFor(a: LocalAdapter) {
  return buildLedger({
    transactions: await a.list('transactions'),
    lines: await a.list('transaction_discs'),
    discs: await a.list('discs'),
  })
}

describe('saveNewDiscs with a price', () => {
  it('records the purchase and gives the disc a cost', async () => {
    const a = await fresh()
    const d = newDisc({ acquired_on: '2026-03-04' })
    const [row] = await saveNewDiscs(a, [{ draft: d, pricePaidCents: 1499 }], [])

    const txs = await a.list('transactions')
    expect(txs).toHaveLength(1)
    expect(txs[0]!.type).toBe('buy')
    expect(txs[0]!.amount_cents).toBe(1499)
    expect(txs[0]!.occurred_on).toBe('2026-03-04')

    const lines = await a.list('transaction_discs')
    expect(lines).toHaveLength(1)
    expect(lines[0]!.disc_id).toBe(row!.id)
    expect(lines[0]!.direction).toBe('in')
    expect(lines[0]!.allocated_cents).toBe(1499)

    const money = (await ledgerFor(a)).discs.get(row!.id)
    expect(money?.held).toBe('yes')
    expect(money?.basis).toBe(1499)
  })

  it('leaves the cost unknown when no price is typed', async () => {
    const a = await fresh()
    const [row] = await saveNewDiscs(a, [{ draft: newDisc(), pricePaidCents: null }], [])
    expect(await a.list('transactions')).toHaveLength(0)
    // No money ever touched it, so the ledger has nothing on it at all and
    // the disc page says the cost is unknown.
    expect((await ledgerFor(a)).discs.has(row!.id)).toBe(false)
  })

  it('treats a free disc as a real purchase of zero, not as unknown', async () => {
    const a = await fresh()
    const [row] = await saveNewDiscs(a, [{ draft: newDisc(), pricePaidCents: 0 }], [])
    expect(await a.list('transactions')).toHaveLength(1)
    const money = (await ledgerFor(a)).discs.get(row!.id)
    expect(money?.held).toBe('yes')
    expect(money?.basis).toBe(0)
  })

  it('buys several at once, each with its own amount', async () => {
    const a = await fresh()
    const rows = await saveNewDiscs(
      a,
      [
        { draft: newDisc({ mold: 'Buzzz' }), pricePaidCents: 1500 },
        { draft: newDisc({ mold: 'Zone' }), pricePaidCents: 2000 },
        { draft: newDisc({ mold: 'Roc' }), pricePaidCents: null },
      ],
      [],
    )
    expect(await a.list('transactions')).toHaveLength(2)
    const ledger = await ledgerFor(a)
    expect(rows.map((r) => ledger.discs.get(r.id)?.basis ?? null)).toEqual([1500, 2000, null])
  })
})

describe('saveNewDiscs and the mold catalog', () => {
  const known = (mold: string): MoldSuggestion => ({
    key: `discraft|${mold.toLowerCase()}`,
    manufacturer: 'Discraft',
    mold,
    type: 'midrange',
    speed: 5,
    glide: 4,
    turn: -1,
    fade: 1,
    source: 'catalog',
    owned: 0,
  })

  it('remembers a mold the catalog does not know', async () => {
    const a = await fresh()
    await saveNewDiscs(a, [{ draft: newDisc({ mold: 'Hut Hut', speed: 9, glide: 5, turn: -2, fade: 1 }) }], [])
    const custom = await a.list('mold_catalog')
    expect(custom).toHaveLength(1)
    expect(custom[0]!.mold).toBe('Hut Hut')
    expect(custom[0]!.speed).toBe(9)
  })

  it('does not copy a mold the catalog already has', async () => {
    const a = await fresh()
    await saveNewDiscs(a, [{ draft: newDisc({ mold: 'Buzzz', speed: 5 }) }], [known('Buzzz')])
    expect(await a.list('mold_catalog')).toHaveLength(0)
  })

  it('needs flight numbers before it will remember a mold', async () => {
    const a = await fresh()
    await saveNewDiscs(a, [{ draft: newDisc({ mold: 'Mystery', speed: null }) }], [])
    expect(await a.list('mold_catalog')).toHaveLength(0)
  })
})
