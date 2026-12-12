// Multi-row inventory check operations.
import type { Draft, InventoryAuditItem } from '../domain/types'
import type { DataAdapter } from './adapter'

/**
 * Set the same result on many check items at once, and hand back the saved
 * rows so the caller can put them in the cache. One write, not one per disc:
 * sweeping a 70 disc shelf should not be 70 round trips.
 */
export async function setAuditResults(
  adapter: DataAdapter,
  items: InventoryAuditItem[],
  result: InventoryAuditItem['result'],
): Promise<InventoryAuditItem[]> {
  if (!items.length) return []
  const rows = items.map((i) => {
    const { household_id: _h, updated_at: _u, version: _v, ...rest } = { ...i, result }
    void [_h, _u, _v]
    return rest as Draft<'inventory_audit_items'>
  })
  return (await adapter.upsert('inventory_audit_items', rows)) as InventoryAuditItem[]
}
