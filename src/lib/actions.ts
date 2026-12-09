import type { TableName, TableMap, NewRow } from '../types'
import { addDays, todayISO } from './dates'
import { randomFlowerInterval } from './suggest'

export async function logFlowers(
  add: <T extends TableName>(table: T, row: NewRow<TableMap[T]>) => Promise<TableMap[T]>,
  partnerId: string,
): Promise<void> {
  const today = todayISO()
  const nextDue = addDays(today, randomFlowerInterval())
  await add('flower_logs', {
    partner_id: partnerId,
    sent_on: today,
    next_due_on: nextDue,
    note: null,
  })
}
import type { TableName, TableMap, NewRow } from '../types'
import { addDays, todayISO } from './dates'
import { randomFlowerInterval } from './suggest'

export async function logFlowers(
  add: <T extends TableName>(table: T, row: NewRow<TableMap[T]>) => Promise<TableMap[T]>,
  partnerId: string,
): Promise<void> {
  const today = todayISO()
  const nextDue = addDays(today, randomFlowerInterval())
  await add('flower_logs', {
    partner_id: partnerId,
    sent_on: today,
    next_due_on: nextDue,
    note: null,
  })
}
