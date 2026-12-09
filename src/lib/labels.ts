import type { ImportantDate } from '../types'

export const KIND_LABEL: Record<ImportantDate['kind'], string> = {
  birthday: 'Compleanno',
  anniversary: 'Anniversario',
  custom: 'Altro',
}

export function kindLabel(kind: ImportantDate['kind']): string {
  return KIND_LABEL[kind]
}
