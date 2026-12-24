import { useEffect, type ReactNode } from 'react'

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true">
      <button aria-label="Close" className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-slate-900 p-5 pb-safe shadow-2xl sm:rounded-3xl">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-700 sm:hidden" />
        {title && <h2 className="mb-4 text-lg font-semibold">{title}</h2>}
        {children}
      </div>
    </div>
  )
}

export function Button({ variant = 'primary', className = '', ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'danger' }) {
  const v = {
    primary: 'bg-emerald-500 text-slate-950 hover:bg-emerald-400',
    ghost: 'bg-slate-800 text-slate-100 hover:bg-slate-700',
    danger: 'bg-rose-500/15 text-rose-300 hover:bg-rose-500/25',
  }[variant]
  return <button {...p} className={`rounded-xl px-4 py-3 font-medium transition active:scale-[0.98] disabled:opacity-50 ${v} ${className}`} />
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-400">{label}</span>
      {children}
    </label>
  )
}

export const inputCls = 'w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2.5 text-base text-slate-100 outline-none focus:border-emerald-500'

export function Stepper({ value, onChange, step = 0.25, min = 0.25 }: { value: number; onChange: (v: number) => void; step?: number; min?: number }) {
  const set = (v: number) => onChange(Math.max(min, Math.round(v * 100) / 100))
  return (
    <div className="flex items-center gap-2">
      <button type="button" className="h-12 w-12 rounded-xl bg-slate-800 text-2xl active:bg-slate-700" onClick={() => set(value - step)}>−</button>
      <input
        type="number" inputMode="decimal" step="any" min={min}
        className={`${inputCls} h-12 w-20 text-center text-lg font-semibold`}
        value={value}
        onChange={(e) => { const v = parseFloat(e.target.value); if (!Number.isNaN(v)) onChange(v) }}
      />
      <button type="button" className="h-12 w-12 rounded-xl bg-slate-800 text-2xl active:bg-slate-700" onClick={() => set(value + step)}>+</button>
      <div className="ml-1 flex gap-1">
        {[0.5, 1, 1.5, 2].map((q) => (
          <button key={q} type="button" onClick={() => onChange(q)}
            className={`rounded-lg px-2 py-1 text-xs ${value === q ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>{q}×</button>
        ))}
      </div>
    </div>
  )
}

export function Toast({ message, action, onAction }: { message: string | null; action?: string; onAction?: () => void }) {
  if (!message) return null
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-40 flex justify-center px-4">
      <div className="pointer-events-auto flex items-center gap-4 rounded-2xl bg-slate-100 px-4 py-3 text-sm font-medium text-slate-900 shadow-xl">
        <span>{message}</span>
        {action && <button className="font-semibold text-emerald-700" onClick={onAction}>{action}</button>}
      </div>
    </div>
  )
}
