import type { Partner } from '../types'
import { SectionTitle } from '../ui'

export default function WishlistPage({ partner }: { partner: Partner }) {
  return <SectionTitle>Regali · {partner.name}</SectionTitle>
}
