import { useEffect, useState, type ReactNode } from 'react'
import { Button } from '../ui'

interface ConfirmButtonProps {
  onConfirm: () => void | Promise<void>
  children: ReactNode
  confirmLabel?: string
}

export function ConfirmButton({
  onConfirm,
  children,
  confirmLabel = 'Conferma?',
}: ConfirmButtonProps) {
  const [armed, setArmed] = useState(false)

  useEffect(() => {
    if (!armed) return
    // Il secondo tap deve arrivare subito: dopo qualche secondo si disarma.
    const timeout = window.setTimeout(() => setArmed(false), 4000)
    return () => window.clearTimeout(timeout)
  }, [armed])

  return (
    <Button
      variant="danger"
      size="sm"
      className="min-h-11"
      onClick={() => {
        if (!armed) {
          setArmed(true)
          return
        }
        setArmed(false)
        void onConfirm()
      }}
    >
      {armed ? confirmLabel : children}
    </Button>
  )
}
