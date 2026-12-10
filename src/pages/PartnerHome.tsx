import { useEffect } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { usePartner } from '../state/partner'
import DashboardPage from './Dashboard'

export function OverviewHome() {
  const { activePartners, selection, select } = usePartner()

  useEffect(() => {
    if (selection !== 'all') select('all')
  }, [selection, select])

  if (activePartners.length === 1) {
    return <Navigate to={`/p/${activePartners[0].id}`} replace />
  }

  if (activePartners.length === 0) return null

  return <DashboardPage />
}

export default function PartnerHome() {
  const { id } = useParams()
  const { activePartners, selection, select } = usePartner()

  const valid = id != null && activePartners.some((p) => p.id === id)

  useEffect(() => {
    if (valid && id != null && selection !== id) {
      select(id)
    }
  }, [valid, id, selection, select])

  if (!valid) return <Navigate to="/" replace />
  if (selection !== id) return null

  return <DashboardPage />
}
