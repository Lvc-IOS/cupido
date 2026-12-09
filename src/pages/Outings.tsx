import type { Partner } from '../types'
import { SectionTitle } from '../ui'

export default function OutingsPage({ partner }: { partner: Partner }) {
  return <SectionTitle>Uscite · {partner.name}</SectionTitle>
}
