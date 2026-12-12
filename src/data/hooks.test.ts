import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { draft } from '../domain/defaults'
import { mergeRows } from './hooks'
import { LocalAdapter } from './localAdapter'

const row = (id: string, mold: string, deleted: string | null = null) => ({ id, mold, deleted_at: deleted })

describe('mergeRows', () => {
  it('replaces a row in place and keeps the order', () => {
    const cur = [row('a', 'Buzzz'), row('b', 'Roc'), row('c', 'Zone')]
    expect(mergeRows(cur, [row('b', 'Roc3')]).map((r) => [r.id, r.mold])).toEqual([
      ['a', 'Buzzz'],
      ['b', 'Roc3'],
      ['c', 'Zone'],
    ])
  })

  it('adds a row it has not seen', () => {
    const cur = [row('a', 'Buzzz')]
    expect(mergeRows(cur, [row('z', 'Aviar')]).map((r) => r.id)).toEqual(['a', 'z'])
  })

  it('drops a row that came back soft-deleted, the way list() would', () => {
    const cur = [row('a', 'Buzzz'), row('b', 'Roc')]
    expect(mergeRows(cur, [row('b', 'Roc', '2026-12-11T00:00:00.000Z')]).map((r) => r.id)).toEqual(['a'])
  })

  it('never adds a soft-deleted row', () => {
    expect(mergeRows([row('a', 'Buzzz')], [row('z', 'Aviar', '2026-12-11T00:00:00.000Z')]).map((r) => r.id)).toEqual(['a'])
  })

  it('handles several at once and leaves the rest alone', () => {
    const cur = [row('a', 'Buzzz'), row('b', 'Roc'), row('c', 'Zone')]
    const out = mergeRows(cur, [row('c', 'Zone OS'), row('a', 'Buzzz SS'), row('d', 'Wraith')])
    expect(out.map((r) => [r.id, r.mold])).toEqual([
      ['a', 'Buzzz SS'],
      ['b', 'Roc'],
      ['c', 'Zone OS'],
      ['d', 'Wraith'],
    ])
  })

  it('does not touch the list it was given', () => {
    const cur = [row('a', 'Buzzz')]
    mergeRows(cur, [row('a', 'Buzzz SS'), row('b', 'Roc')])
    expect(cur.map((r) => [r.id, r.mold])).toEqual([['a', 'Buzzz']])
  })
})

let n = 0
const opened: LocalAdapter[] = []
afterEach(async () => {
  while (opened.length) await opened.pop()!.destroy()
})

describe('folding a saved row into the cache', () => {
  it('gives the same list as reading the table again', async () => {
    const a = await LocalAdapter.open(`hooks-${++n}-${Math.random()}`)
    opened.push(a)
    const discs = await a.upsert('discs', [
      draft('discs', { mold: 'Buzzz' }),
      draft('discs', { mold: 'Roc' }),
      draft('discs', { mold: 'Zone' }),
    ])
    const cached = await a.list('discs')

    // What an inventory tap does: save one row, fold it in, read nothing.
    const saved = await a.update('discs', discs[1]!.id, { status: 'lost' })

    expect(mergeRows(cached, [saved])).toEqual(await a.list('discs'))
  })

  it('agrees with a fresh read after a soft delete too', async () => {
    const a = await LocalAdapter.open(`hooks-${++n}-${Math.random()}`)
    opened.push(a)
    const discs = await a.upsert('discs', [draft('discs', { mold: 'Buzzz' }), draft('discs', { mold: 'Roc' })])
    const cached = await a.list('discs')

    await a.delete('discs', discs[0]!.id)
    const gone = (await a.list('discs', { includeDeleted: true })).find((d) => d.id === discs[0]!.id)!

    expect(mergeRows(cached, [gone])).toEqual(await a.list('discs'))
  })
})
