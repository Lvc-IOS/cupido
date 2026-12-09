import { useLocation, useNavigate } from 'react-router-dom'
import { usePartner } from '../state/partner'

export function useGoToPartner() {
  const navigate = useNavigate()
  const location = useLocation()
  const { select } = usePartner()

  return (id: string | 'all') => {
    const path = location.pathname
    if (path === '/' || path.startsWith('/p/')) {
      if (id === 'all') navigate('/')
      else navigate(`/p/${id}`)
    } else {
      select(id)
    }
  }
}
