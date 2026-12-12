import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { auditCounts } from '../domain/audit'
import { draft } from '../domain/defaults'
import type { InventoryAuditItem } from '../domain/types'
import type { DataAdapter } from './adapter'
import { setAuditResults } from './auditOps'
import { mergeRows } from './hooks'
import { LocalAdapter } from './localAdapter'

let n = 0
const opened: LocalAdapter[] = []
async function fresh(): Promise<LocalAdapter> {
  const a = await LocalAdapter.open(`audit-${++n}-${Math.random()}`)
  opened.push(a)
  return a
}
afterEach(async () => {
  while (opened.length) await opened.pop()!.destroy()
})

/** A check of `size` discs, all still pending. */
async function startCheck(a: LocalAdapter, size: number): Promise<InventoryAuditItem[]> {
  return (await a.upsert(
    'inventory_audit_items',
    Array.from({ length: size }, (_, i) => draft('inventory_audit_items', { audit_id: 'check', disc_id: `disc-${i}` })),
  )) as InventoryAuditItem[]
}

/** Counts the writes that go through the adapter. */
function counting(a: DataAdapter): { adapter: DataAdapter; writes: string[] } {
  const writes: string[] = []
  const adapter = new Proxy(a, {
    get(t, prop, r) {
      const v = Reflect.get(t, prop, r)
      if (typeof v !== 'function') return v
      return (...args: unknown[]) => {
        if (prop === 'upsert' || prop === 'update') writes.push(String(prop))
        return (v as (...xs: unknown[]) => unknown).apply(t, args)
      }
    },
  }) as DataAdapter
  return { adapter, writes }
}

describe('setAuditResults', () => {
  it('sweeps a whole shelf in one write', async () => {
    const a = await fresh()
    const items = await startCheck(a, 70)
    const c = counting(a)

    const saved = await setAuditResults(c.adapter, items, 'verified')

    expect(saved.length).toBe(70)
    expect(c.writes).toEqual(['upsert'])
  })

  it('saves the result and bumps the version of each row', async () => {
    const a = await fresh()
    const items = await startCheck(a, 3)

    const saved = await setAuditResults(a, items, 'verified')

    expect(saved.every((i) => i.result === 'verified')).toBe(true)
    expect(saved.map((i) => i.version)).toEqual([2, 2, 2])
    expect((await a.list('inventory_audit_items')).every((i) => i.result === 'verified')).toBe(true)
  })

  it('leaves the discs that were already tapped alone', async () => {
    const a = await fresh()
    const items = await startCheck(a, 5)
    await setAuditResults(a, [items[0]!], 'missing')
    await setAuditResults(a, [items[1]!], 'verified')
    const now = (await a.list('inventory_audit_items')) as InventoryAuditItem[]

    // What the button does: sweep only what is still pending.
    await setAuditResults(a, now.filter((i) => i.result === 'pending'), 'verified')

    const after = (await a.list('inventory_audit_items')) as InventoryAuditItem[]
    expect(auditCounts(after)).toEqual({ total: 5, pending: 0, verified: 4, missing: 1, misplaced: 0 })
    expect(after.find((i) => i.disc_id === 'disc-0')?.result).toBe('missing')
  })

  it('undoes cleanly, back to pending', async () => {
    const a = await fresh()
    const items = await startCheck(a, 4)
    const saved = await setAuditResults(a, items, 'verified')

    const undone = await setAuditResults(a, saved, 'pending')

    expect(undone.every((i) => i.result === 'pending')).toBe(true)
    expect(auditCounts(await a.list('inventory_audit_items'))).toMatchObject({ total: 4, pending: 4, verified: 0 })
  })

  it('gives rows the cache can take as read, sweep and undo alike', async () => {
    const a = await fresh()
    const items = await startCheck(a, 6)
    const cached = await a.list('inventory_audit_items')

    const saved = await setAuditResults(a, items, 'verified')
    expect(mergeRows(cached, saved)).toEqual(await a.list('inventory_audit_items'))

    const undone = await setAuditResults(a, saved, 'pending')
    expect(mergeRows(mergeRows(cached, saved), undone)).toEqual(await a.list('inventory_audit_items'))
  })

  it('does nothing, and writes nothing, when there is nothing pending', async () => {
    const a = await fresh()
    await startCheck(a, 3)
    const c = counting(a)

    expect(await setAuditResults(c.adapter, [], 'verified')).toEqual([])
    expect(c.writes).toEqual([])
  })
})
