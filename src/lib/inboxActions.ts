import type { Data, InboxItem } from '../types'
import type { ApplyContext } from './applyAnalysis'
import { planApply } from './applyAnalysis'
import { inboxItemToAnalysis } from './inbox'
import { todayISO } from './dates'

export interface Appliers {
  add: (table: string, row: any) => Promise<any>
  edit: (table: string, id: string, patch: any) => Promise<void>
}

export function ctxFor(data: Data, partnerId: string): ApplyContext {
  const partner = data.partners.find((p) => p.id === partnerId)
  if (!partner) throw new Error('Partner non trovato')

  return {
    partner,
    dates: data.important_dates.filter((d) => d.partner_id === partnerId),
    wishlist: data.wishlist_items.filter((w) => w.partner_id === partnerId),
    places: data.places.filter((p) => p.partner_id === partnerId),
    people: data.people.filter((p) => p.partner_id === partnerId),
  }
}

export async function acceptItem(
  item: InboxItem,
  ctx: ApplyContext,
  ops: Appliers,
): Promise<void> {
  const analysis = inboxItemToAnalysis(item)
  const firstSuggestionId = `${item.kind}:0`
  const plan = planApply(analysis, ctx, new Set([firstSuggestionId]), todayISO())

  if (plan.partnerPatch) {
    await ops.edit('partners', ctx.partner.id, plan.partnerPatch)
  }

  for (const row of plan.wishlist) await ops.add('wishlist_items', row)
  for (const row of plan.dates) await ops.add('important_dates', row)
  for (const row of plan.people) await ops.add('people', row)
  for (const row of plan.places) await ops.add('places', row)

  await ops.edit('suggestions', item.id, { status: 'accepted', evidence: null })
}

export async function dismissItem(item: InboxItem, ops: Pick<Appliers, 'edit'>) {
  await ops.edit('suggestions', item.id, { status: 'dismissed', evidence: null })
}

export async function acceptAll(
  items: InboxItem[],
  data: Data,
  ops: Appliers,
): Promise<void> {
  for (const item of items) {
    const ctx = ctxFor(data, item.partner_id)
    await acceptItem(item, ctx, ops)
  }
}
