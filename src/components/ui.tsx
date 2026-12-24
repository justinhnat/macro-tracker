import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Minus, Plus, X } from 'lucide-react'

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev }
  }, [open, onClose])
  if (!open) return null
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <button aria-label="Close" tabIndex={-1} className="absolute inset-0 animate-fade bg-black/65 backdrop-blur-sm" onClick={onClose} />
      <div className="relative max-h-[90dvh] w-full max-w-lg animate-rise overflow-y-auto rounded-t-3xl border border-line bg-surface p-5 pb-safe shadow-2xl sm:rounded-3xl">
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 className="pt-2 text-xl font-semibold leading-snug">{title}</h2>
          <button type="button" aria-label="Close panel" onClick={onClose} className="press flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-raised text-slate-300"><X size={20} /></button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  )
}

export function Button({ variant = 'primary', className = '', ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'danger' }) {
  const v = {
    primary: 'bg-gradient-to-b from-accent-hi to-accent text-slate-950',
    ghost: 'border border-line bg-raised text-slate-100',
    danger: 'bg-rose-500/15 text-rose-300',
  }[variant]
  return <button {...p} className={`press inline-flex min-h-11 items-center justify-center gap-2 rounded-control px-4 py-3 font-medium disabled:opacity-50 ${v} ${className}`} />
}

/** Options in a row with a highlight that slides to the chosen one. */
export function Segmented<T extends string>({ options, value, onChange, label }: {
  options: { id: T; label: ReactNode }[]; value: T; onChange: (v: T) => void; label: string
}) {
  const i = Math.max(0, options.findIndex((o) => o.id === value))
  return (
    <div role="group" aria-label={label} className="relative flex rounded-control border border-line bg-surface p-1">
      <span aria-hidden className="absolute inset-y-1 left-1 rounded-[0.65rem] bg-raised ring-1 ring-accent/40 transition-transform duration-200 ease-out-soft"
        style={{ width: `calc((100% - 0.5rem) / ${options.length})`, transform: `translateX(${i * 100}%)` }} />
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={o.id === value} onClick={() => onChange(o.id)}
          className={`press relative flex min-h-10 flex-1 items-center justify-center gap-1.5 whitespace-nowrap px-1 text-xs font-semibold min-[360px]:text-sm ${o.id === value ? 'text-white' : 'text-slate-400'}`}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** Height animates open and closed. */
export function Collapse({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <div className={`grid transition-[grid-template-rows,visibility] duration-200 ease-out-soft ${open ? 'visible grid-rows-[1fr]' : 'invisible grid-rows-[0fr]'}`}>
      <div className="min-h-0 overflow-hidden">{children}</div>
    </div>
  )
}

export function Skeleton({ rows = 3, className = 'h-16' }: { rows?: number; className?: string }) {
  return (
    <div className="space-y-2" role="status" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => <div key={i} className={`skeleton ${className}`} />)}
    </div>
  )
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm text-slate-400">{label}</span>
      {children}
    </label>
  )
}

export const inputCls = 'w-full min-h-11 rounded-control border border-line bg-raised px-3 py-2.5 text-base text-slate-100 outline-none transition-colors focus:border-accent'

export const SERVING_PRESETS = [0.5, 1, 1.5, 2]

export function Stepper({ value, onChange, step = 0.25, min = 0.25 }: { value: number; onChange: (v: number) => void; step?: number; min?: number }) {
  const set = (v: number) => onChange(Math.min(100, Math.max(min, Math.round(v * 100) / 100)))
  const btn = 'press flex h-12 w-14 items-center justify-center rounded-control border border-line bg-raised'
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <button type="button" aria-label="Less" className={btn} onClick={() => set(value - step)}><Minus size={20} /></button>
        <input
          type="number" inputMode="decimal" step="any" min={min} max={100} aria-label="Servings"
          className={`${inputCls} h-12 flex-1 text-center text-2xl font-bold tabular-nums`}
          value={value}
          onChange={(e) => { const v = parseFloat(e.target.value); if (!Number.isNaN(v)) onChange(Math.min(100, v)) }}
        />
        <button type="button" aria-label="More" className={btn} onClick={() => set(value + step)}><Plus size={20} /></button>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {SERVING_PRESETS.map((q) => (
          <button key={q} type="button" onClick={() => onChange(q)}
            className={`press min-h-11 rounded-control text-sm font-semibold ${value === q ? 'bg-accent text-slate-950' : 'bg-raised text-slate-300'}`}>{q}×</button>
        ))}
      </div>
    </div>
  )
}

export function Toast({ message, action, onAction }: { message: string | null; action?: string; onAction?: () => void }) {
  if (!message) return null
  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 bottom-28 z-40 flex justify-center px-4" role="status">
      <div key={message} className="pointer-events-auto flex min-h-12 max-w-full animate-rise items-center gap-3 rounded-2xl bg-slate-100 py-1.5 pl-4 pr-2 text-sm font-medium text-slate-900 shadow-xl">
        <span className="truncate">{message}</span>
        {action && <button className="press min-h-10 shrink-0 rounded-xl px-3 font-bold text-accent-lo" onClick={onAction}>{action}</button>}
      </div>
    </div>,
    document.body,
  )
}
