// The two testing tools in Settings have to clean up after each other in
// either order. The money example's discs also carry the test-data tag, so
// "Remove test data" can get to them first.
import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { draft } from '../domain/defaults'
import { SEED_TAG } from '../domain/seed/generate'
import { LocalAdapter } from './localAdapter'
import { loadMoneyFixture, removeMoneyFixture } from './money'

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
