import {
  useEffect,
  type ButtonHTMLAttributes,
  type ReactNode,
} from 'react'

type ButtonVariant = 'primary' | 'soft' | 'ghost' | 'danger'
type ButtonSize = 'sm' | 'md' | 'lg'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
}

const buttonVariantClasses: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-accent-ink hover:bg-accent/90',
  soft: 'bg-accent-soft text-accent hover:bg-accent-soft/70',
  ghost: 'bg-transparent text-ink hover:bg-line/50',
  danger: 'bg-transparent text-red-600 hover:bg-red-500/10',
}

const buttonSizeClasses: Record<ButtonSize, string> = {
  sm: 'h-9 px-3 text-sm',
  md: 'h-11 px-4 text-sm',
  lg: 'min-h-12 px-5 text-base',
}

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 rounded-2xl font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${buttonVariantClasses[variant]} ${buttonSizeClasses[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}

export const inputClass =
  'w-full h-11 rounded-xl border border-line bg-card px-3 text-base text-ink placeholder:text-muted outline-none focus:border-accent focus:ring-2 focus:ring-accent/20'

export const textareaClass =
  'w-full min-h-24 py-2 rounded-xl border border-line bg-card px-3 text-base text-ink placeholder:text-muted outline-none focus:border-accent focus:ring-2 focus:ring-accent/20'

export const textareaClass =
  'w-full min-h-24 py-2 rounded-xl border border-line bg-card px-3 text-base text-ink placeholder:text-muted outline-none focus:border-accent focus:ring-2 focus:ring-accent/20'

interface FieldProps {
  label: string
  children: ReactNode
  hint?: string
}

export function Field({ label, children, hint }: FieldProps) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium text-muted">{label}</span>
      {children}
      {hint ? <span className="block text-xs text-muted">{hint}</span> : null}
    </label>
  )
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-2xl border border-line bg-card p-4 ${className}`}>{children}</div>
  )
}

export function Badge({
  children,
  tone = 'neutral',
}: {
  children: ReactNode
  tone?: 'neutral' | 'ok' | 'warn' | 'accent'
}) {
  const tones: Record<typeof tone, string> = {
    neutral: 'bg-line/40 text-ink',
    ok: 'bg-ok/15 text-ok',
    warn: 'bg-warn/15 text-warn',
    accent: 'bg-accent-soft text-accent',
  }
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${tones[tone]}`}>
      {children}
    </span>
  )
}

export function Spinner({ className = '' }: { className?: string }) {
  return (
    <svg
      className={`animate-spin text-accent ${className}`}
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <circle className="opacity-20" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path
        className="opacity-90"
        fill="currentColor"
        d="M4 12a8 8 0 0 1 8-8V0C5.373 0 0 5.373 0 12h4z"
      />
    </svg>
  )
}

export function SectionTitle({
  children,
  action,
}: {
  children: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="flex items-end justify-between gap-4">
      <h1 className="font-display text-3xl leading-tight text-ink">{children}</h1>
      {action}
    </div>
  )
}

export function EmptyState({
  title,
  hint,
  action,
}: {
  title: string
  hint?: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-card px-6 py-12 text-center">
      <p className="font-display text-2xl text-ink">{title}</p>
      {hint ? <p className="mt-2 max-w-sm text-sm text-muted">{hint}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  )
}

interface SheetProps {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
}

export function Sheet({ open, onClose, title, children }: SheetProps) {
  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = ''
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-[100] flex flex-col justify-end bg-black/30" role="dialog" aria-modal="true">
      <button
        type="button"
        aria-label="Chiudi"
        className="absolute inset-0 cursor-default"
        onClick={onClose}
      />
      <div className="relative max-h-[85vh] overflow-y-auto rounded-t-3xl bg-paper p-5 pb-safe shadow-xl">
        <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-line" />
        <h2 className="mb-4 font-display text-2xl text-ink">{title}</h2>
        {children}
      </div>
    </div>
  )
}
