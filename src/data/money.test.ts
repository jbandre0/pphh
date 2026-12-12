// The two testing tools in Settings have to clean up after each other in
// either order. The money example's discs also carry the test-data tag, so
// "Remove test data" can get to them first.
import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { draft } from '../domain/defaults'
import { SEED_TAG } from '../domain/seed/generate'
import type { DataAdapter } from './adapter'
import { LocalAdapter } from './localAdapter'
import { deleteTransaction, loadMoneyFixture, removeMoneyFixture, restoreTransaction, saveMoney } from './money'

let n = 0
const opened: LocalAdapter[] = []
async function fresh(): Promise<LocalAdapter> {
  const a = await LocalAdapter.open(`money-${++n}-${Math.random()}`)
  opened.push(a)
  return a
}
afterEach(async () => {
  while (opened.length) await opened.pop()!.destroy()
})

/** What the "Remove test data" button does. */
async function removeTestData(a: LocalAdapter): Promise<void> {
  const ids = (await a.list('discs')).filter((d) => d.tags.includes(SEED_TAG)).map((d) => d.id)
  await a.delete('discs', ids)
}

describe('removeMoneyFixture', () => {
  it('removes the example on its own', async () => {
    const a = await fresh()
    await loadMoneyFixture(a)
    expect((await a.list('transactions')).length).toBe(15)

    expect(await removeMoneyFixture(a)).toBe(15)
    expect(await a.list('transactions')).toEqual([])
    expect(await a.list('transaction_discs')).toEqual([])
    expect((await a.list('discs')).filter((d) => d.tags.includes('money-fixture'))).toEqual([])
  })

  it('still removes the transactions after the test discs are gone', async () => {
    const a = await fresh()
    await loadMoneyFixture(a)
    await removeTestData(a)
    expect((await a.list('discs')).filter((d) => d.tags.includes('money-fixture'))).toEqual([])

    // Before the fix this returned 0 and left 15 transactions in the ledger,
    // with nothing left in the app able to clear them.
    expect(await removeMoneyFixture(a)).toBe(15)
    expect(await a.list('transactions')).toEqual([])
    expect(await a.list('transaction_discs')).toEqual([])
  })

  it('leaves transactions that are not part of the example alone', async () => {
    const a = await fresh()
    await loadMoneyFixture(a)
    const [mine] = await a.upsert('transactions', draft('transactions', { type: 'buy', occurred_on: '2026-12-01', amount_cents: 1500, notes: 'My own purchase' }))

    await removeMoneyFixture(a)
    expect((await a.list('transactions')).map((t) => t.id)).toEqual([mine!.id])
  })
})

/** Wraps an adapter and counts the full table reads that go through it. */
function counting(a: DataAdapter): { adapter: DataAdapter; reads: string[] } {
  const reads: string[] = []
  const adapter = new Proxy(a, {
    get(t, prop, r) {
      const v = Reflect.get(t, prop, r)
      if (typeof v !== 'function') return v
      return (...args: unknown[]) => {
        if (prop === 'list') reads.push(String(args[0]))
        return (v as (...xs: unknown[]) => unknown).apply(t, args)
      }
    },
  }) as DataAdapter
  return { adapter, reads }
}

const sale = (discId: string) => ({
  tx: draft('transactions', { type: 'sell', occurred_on: '2026-12-11', amount_cents: 2000 }),
  lines: [{ disc_id: discId, direction: 'out' as const, allocated_cents: 2000 }],
})

describe('saveMoney', () => {
  it('reads each of the three tables once and no more', async () => {
    const a = await fresh()
    const [d] = await a.upsert('discs', draft('discs', { mold: 'Zone', status: 'owned', intent: 'flip' }))
    const c = counting(a)

    await saveMoney(c.adapter, sale(d!.id))

    // Before this change the caller then invalidated five tables on top of
    // these three, so three of them were read twice over.
    expect(c.reads.sort()).toEqual(['discs', 'transaction_discs', 'transactions'])
  })

  it('hands back the three tables exactly as a fresh read would see them', async () => {
    const a = await fresh()
    const [d] = await a.upsert('discs', draft('discs', { mold: 'Zone', status: 'owned', intent: 'flip' }))

    const { rows } = await saveMoney(a, sale(d!.id))

    expect(rows.transactions).toEqual(await a.list('transactions'))
    expect(rows.transaction_discs).toEqual(await a.list('transaction_discs'))
    expect(rows.discs).toEqual(await a.list('discs'))
  })

  it('includes the status the sale just forced on the disc', async () => {
    const a = await fresh()
    const [d] = await a.upsert('discs', draft('discs', { mold: 'Zone', status: 'owned', intent: 'flip' }))

    const { rows } = await saveMoney(a, sale(d!.id))

    expect(rows.discs.find((x) => x.id === d!.id)?.status).toBe('sold')
    expect((await a.get('discs', d!.id))?.status).toBe('sold')
  })
})

describe('deleteTransaction and restoreTransaction', () => {
  it('hand back tables a fresh read agrees with, both ways', async () => {
    const a = await fresh()
    const [d] = await a.upsert('discs', draft('discs', { mold: 'Zone', status: 'owned', intent: 'flip' }))
    const { tx } = await saveMoney(a, sale(d!.id))
    const lines = await a.list('transaction_discs')

    const { rows: afterDelete, undo } = await deleteTransaction(a, tx, lines)
    expect(afterDelete.transactions).toEqual(await a.list('transactions'))
    expect(afterDelete.transaction_discs).toEqual(await a.list('transaction_discs'))
    expect(afterDelete.discs).toEqual(await a.list('discs'))
    expect(afterDelete.discs.find((x) => x.id === d!.id)?.status).toBe('owned')

    const afterUndo = await undo()
    expect(afterUndo.transactions).toEqual(await a.list('transactions'))
    expect(afterUndo.discs.find((x) => x.id === d!.id)?.status).toBe('sold')
  })

  it('restoreTransaction hands back the same tables', async () => {
    const a = await fresh()
    const [d] = await a.upsert('discs', draft('discs', { mold: 'Zone', status: 'owned', intent: 'flip' }))
    const { tx } = await saveMoney(a, sale(d!.id))
    await deleteTransaction(a, tx, await a.list('transaction_discs'))

    const rows = await restoreTransaction(a, tx.id)
    expect(rows.transactions).toEqual(await a.list('transactions'))
    expect(rows.transaction_discs).toEqual(await a.list('transaction_discs'))
    expect(rows.discs).toEqual(await a.list('discs'))
  })
})
