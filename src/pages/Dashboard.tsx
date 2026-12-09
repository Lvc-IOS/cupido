import type { Partner } from '../types'
import { SectionTitle } from '../ui'

export default function DashboardPage({ partner }: { partner: Partner }) {
  return <SectionTitle>Oggi · {partner.name}</SectionTitle>
}
