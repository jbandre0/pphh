import { describe, expect, it } from 'vitest'
import { auditCounts, planAuditOutcome, withoutLocation } from './audit'
import { draft } from './defaults'
import type { Disc, DiscStatus, InventoryAuditItem } from './types'

const item = (disc_id: string, result: InventoryAuditItem['result']): InventoryAuditItem => ({
  ...(draft('inventory_audit_items', { audit_id: 'a', disc_id, result }) as InventoryAuditItem),
  household_id: 'h',
  created_at: '',
  updated_at: '',
  deleted_at: null,
  version: 1,
})

const items = [item('v1', 'verified'), item('v2', 'verified'), item('m1', 'missing'), item('x1', 'misplaced'), item('p1', 'pending')]
const NOW = '2026-12-01T10:00:00.000Z'

describe('audit', () => {
  it('counts results', () => {
    expect(auditCounts(items)).toEqual({ total: 5, pending: 1, verified: 2, missing: 1, misplaced: 1 })
  })

  it('location audit: verify, mark missing lost, move misplaced here', () => {
    const plan = planAuditOutcome(items, { locationId: 'shelf', bagId: null }, { missing: 'lost', moveMisplaced: true }, NOW)
    expect(plan.discPatches).toEqual([
      { id: 'v1', patch: { last_verified_at: NOW } },
      { id: 'v2', patch: { last_verified_at: NOW } },
      { id: 'm1', patch: { status: 'lost' } },
      { id: 'x1', patch: { last_verified_at: NOW, location_id: 'shelf' } },
    ])
    expect(plan.addToBag).toEqual([])
  })

  it('can clear locations or leave missing discs alone', () => {
    const clear = planAuditOutcome(items, { locationId: 'shelf', bagId: null }, { missing: 'clear_location', moveMisplaced: false }, NOW)
    expect(clear.discPatches.find((p) => p.id === 'm1')).toEqual({ id: 'm1', patch: { location_id: null } })
    expect(clear.discPatches.find((p) => p.id === 'x1')).toEqual({ id: 'x1', patch: { last_verified_at: NOW } })
    const leave = planAuditOutcome(items, { locationId: 'shelf', bagId: null }, { missing: 'leave', moveMisplaced: false }, NOW)
    expect(leave.discPatches.find((p) => p.id === 'm1')).toBeUndefined()
  })

  it('bag audit: misplaced discs are added to the bag', () => {
    const plan = planAuditOutcome(items, { locationId: null, bagId: 'bag' }, { missing: 'leave', moveMisplaced: true }, NOW)
    expect(plan.addToBag).toEqual(['x1'])
    expect(plan.discPatches.find((p) => p.id === 'x1')?.patch.location_id).toBeUndefined()
  })
})

const disc = (mold: string, status: DiscStatus, location_id: string | null): Disc =>
  ({
    ...(draft('discs', { mold, status, location_id }) as Disc),
    household_id: 'h',
    created_at: '',
    updated_at: '',
    deleted_at: null,
    version: 1,
  })

describe('withoutLocation', () => {
  it('finds discs in the hut that have no spot', () => {
    const discs = [
      disc('Buzzz', 'owned', null),
      disc('Roc', 'owned', 'shelf'),
      disc('Zone', 'listed', null),
      disc('Aviar', 'owned', 'bin'),
    ]
    expect(withoutLocation(discs).map((d) => d.mold)).toEqual(['Buzzz', 'Zone'])
  })

  it('leaves out discs that are no longer in the hut', () => {
    const discs = [
      disc('Sold one', 'sold', null),
      disc('Lost one', 'lost', null),
      disc('Gifted one', 'gifted', null),
      disc('Still here', 'owned', null),
    ]
    expect(withoutLocation(discs).map((d) => d.mold)).toEqual(['Still here'])
  })

  it('is empty once everything has a spot', () => {
    expect(withoutLocation([disc('Buzzz', 'owned', 'shelf'), disc('Roc', 'listed', 'bin')])).toEqual([])
  })

  it('counts an empty collection as nothing missing', () => {
    expect(withoutLocation([])).toEqual([])
  })
})
