import type { Partner } from '../types'
import { SectionTitle } from '../ui'

export default function ProfilePage({ partner }: { partner: Partner }) {
  return <SectionTitle>Lei · {partner.name}</SectionTitle>
}
