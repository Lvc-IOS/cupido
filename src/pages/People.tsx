import type { Partner } from '../types'
import { SectionTitle } from '../ui'

export default function PeoplePage({ partner }: { partner: Partner }) {
  return <SectionTitle>Persone · {partner.name}</SectionTitle>
}
