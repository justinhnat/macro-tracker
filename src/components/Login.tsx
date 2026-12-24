import { useState } from 'react'
import { Drumstick } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { Button, inputCls } from './ui'

export function Login() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const redirectTo = window.location.origin

  async function magicLink(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo } })
    if (error) setError(error.message); else setSent(true)
  }
  async function google() {
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } })
    if (error) setError(error.message)
  }

  return (
    <div className="flex min-h-full items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl border border-line bg-hit/10 text-hit"><Drumstick size={40} /></div>
          <h1 className="mt-3 text-3xl font-bold">Macros</h1>
          <p className="mt-1 text-slate-400">Sign in to sync your phone and computer.</p>
        </div>
        <Button variant="ghost" className="w-full !bg-none !bg-white !text-slate-900" onClick={google}>
          <span className="text-lg font-bold">G</span> Continue with Google
        </Button>
        <div className="flex items-center gap-3 text-xs text-slate-500"><div className="h-px flex-1 bg-slate-800" />or<div className="h-px flex-1 bg-slate-800" /></div>
        {sent ? (
          <p className="rounded-xl bg-emerald-500/10 p-4 text-center text-emerald-200">Check {email} for your sign-in link. Open it on this device.</p>
        ) : (
          <form onSubmit={magicLink} className="space-y-3">
            <input type="email" required autoComplete="email" placeholder="you@example.com" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} />
            <Button variant="ghost" className="w-full" type="submit">Email me a sign-in link</Button>
          </form>
        )}
        {error && <p className="text-center text-sm text-rose-300">{error}</p>}
      </div>
    </div>
  )
}
