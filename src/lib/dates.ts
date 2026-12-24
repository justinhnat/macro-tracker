import { useEffect, useState } from 'react'

/** YYYY-MM-DD in the device's local time zone. */
export function localISO(d: Date = new Date()): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function parseISO(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(iso: string, n: number): string {
  const d = parseISO(iso)
  d.setDate(d.getDate() + n)
  return localISO(d)
}

export function startOfWeek(iso: string): string {
  const d = parseISO(iso)
  const dow = (d.getDay() + 6) % 7 // Monday = 0
  d.setDate(d.getDate() - dow)
  return localISO(d)
}

export function startOfMonth(iso: string): string { return iso.slice(0, 8) + '01' }

export function endOfMonth(iso: string): string {
  const d = parseISO(startOfMonth(iso))
  d.setMonth(d.getMonth() + 1)
  d.setDate(0)
  return localISO(d)
}

export function friendlyDate(iso: string, today: string): string {
  if (iso === today) return 'Today'
  if (iso === addDays(today, -1)) return 'Yesterday'
  if (iso === addDays(today, 1)) return 'Tomorrow'
  return parseISO(iso).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
}

/** Current local date that flips at midnight, also re-checked when the app comes back to the foreground. */
export function useToday(): string {
  const [today, setToday] = useState(localISO())
  useEffect(() => {
    const check = () => setToday(localISO())
    const now = new Date()
    const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1)
    const t = window.setTimeout(check, next.getTime() - now.getTime())
    const i = window.setInterval(check, 60_000)
    document.addEventListener('visibilitychange', check)
    window.addEventListener('focus', check)
    return () => {
      window.clearTimeout(t); window.clearInterval(i)
      document.removeEventListener('visibilitychange', check)
      window.removeEventListener('focus', check)
    }
  }, [today])
  return today
}

export function defaultMealForNow(d: Date = new Date()): 'breakfast' | 'lunch' | 'dinner' | 'snack' {
  const h = d.getHours()
  if (h < 10.5) return 'breakfast'
  if (h < 15) return 'lunch'
  if (h < 21) return 'dinner'
  return 'snack'
}
