import { useState } from 'react'
import { celebrationsOn, setCelebrations } from '../lib/celebrate'
import { useCelebration } from './Celebration'
import { Button } from './ui'

export function CelebrationSettings() {
  const [on, setOn] = useState(celebrationsOn)
  const { play, message } = useCelebration()
  return (
    <section className="card space-y-3 p-4">
      <button role="switch" aria-checked={on} onClick={() => { setCelebrations(!on); setOn(!on) }} className="press flex min-h-11 w-full items-center justify-between gap-3 text-left">
        <span>
          <span className="block font-semibold">Celebration animations</span>
          <span className="block text-xs text-slate-400">Confetti and glow when you reach your goals.</span>
        </span>
        <span className={`flex h-7 w-12 shrink-0 rounded-full p-1 transition-colors ${on ? 'bg-accent' : 'bg-slate-600'}`}>
          <span className={`h-5 w-5 rounded-full bg-white transition-transform ${on ? 'translate-x-5' : ''}`} />
        </span>
      </button>
      {on && <Button variant="ghost" className="w-full text-sm" onClick={() => play(['protein', 'all'])}>Preview celebration</Button>}
      {message}
    </section>
  )
}
