// React Query wrappers around the adapter. Query keys include the household
// so switching accounts never shows stale data from another household.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { HouseholdSettings, RowOf, TableName } from '../domain/types'
import { useReady } from './DataProvider'

export const keys = {
  rows: (hid: string, table: TableName) => ['rows', hid, table] as const,
  settings: (hid: string) => ['settings', hid] as const,
  members: (hid: string) => ['members', hid] as const,
}

export function useRows<T extends TableName>(table: T) {
  const { adapter } = useReady()
  return useQuery({
    queryKey: keys.rows(adapter.householdId, table),
    queryFn: () => adapter.list(table) as Promise<RowOf<T>[]>,
  })
}

export function useSettings() {
  const { adapter } = useReady()
  return useQuery({
    queryKey: keys.settings(adapter.householdId),
    queryFn: () => adapter.getSettings(),
  })
}

export function useMembers() {
  const { adapter } = useReady()
  return useQuery({
    queryKey: keys.members(adapter.householdId),
    queryFn: () => adapter.listMembers(),
  })
}

export function useUpdateSettings() {
  const { adapter } = useReady()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (patch: Partial<Omit<HouseholdSettings, 'household_id'>>) => adapter.updateSettings(patch),
    onSuccess: (s) => qc.setQueryData(keys.settings(adapter.householdId), s),
  })
}

/**
 * Replace a cached table with rows just read from the adapter. Use it when a
 * write already paid for a full read: throwing the table away and letting
 * React Query fetch it again doubles the traffic for nothing.
 */
export function useSetRows() {
  const { adapter } = useReady()
  const qc = useQueryClient()
  return function setRows<T extends TableName>(table: T, rows: RowOf<T>[]): void {
    qc.setQueryData(keys.rows(adapter.householdId, table), rows)
  }
}

/**
 * A cached list with saved rows folded in: each one replaces the row of the
 * same id or joins the end, and anything soft-deleted drops out, which is
 * what list() would have done. Order is otherwise kept.
 */
export function mergeRows<R extends { id: string; deleted_at: string | null }>(cur: R[], incoming: R[]): R[] {
  const byId = new Map(incoming.map((r) => [r.id, r]))
  const seen = new Set(cur.map((r) => r.id))
  const next = cur.map((r) => byId.get(r.id) ?? r)
  for (const r of incoming) if (!seen.has(r.id)) next.push(r)
  return next.filter((r) => !r.deleted_at)
}

/**
 * Put rows the adapter just returned into the cached table, in place. A
 * table that is not cached is left alone: the next read fetches it.
 */
export function useCacheRows() {
  const { adapter } = useReady()
  const qc = useQueryClient()
  return function cacheRows<T extends TableName>(table: T, rows: RowOf<T> | RowOf<T>[]): void {
    const incoming = Array.isArray(rows) ? rows : [rows]
    if (!incoming.length) return
    qc.setQueryData(keys.rows(adapter.householdId, table), (cur: RowOf<T>[] | undefined) =>
      cur ? (mergeRows(cur, incoming) as RowOf<T>[]) : cur,
    )
  }
}

/** Invalidate every cached table after a bulk change (seed, import). */
export function useInvalidateAll() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries()
}
