import { useState } from 'react'
import { Check } from 'lucide-react'
import { getTheme, switchTheme, THEMES, themeVars } from '../lib/theme'

/** A tiny copy of the Today screen, drawn in the theme's own colors. */
function Preview({ theme }: { theme: (typeof THEMES)[number] }) {
  const [calories, protein, carbs, fat] = theme.bars
  return (
    <span aria-hidden className="block rounded-xl p-2" style={{ ...themeVars(theme), background: theme.ink }}>
      <span className="block space-y-1.5 rounded-lg border border-line p-2" style={{ background: theme.surface }}>
        {([[protein, 78], [carbs, 52], [fat, 34], [calories, 60]] as const).map(([color, width], i) => (
          <span key={i} className={`relative block rounded-full bg-slate-800 ${i === 3 ? 'h-1' : 'h-1.5'}`}>
            <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${width}%`, background: color }} />
            <span className="absolute -inset-y-0.5 left-[77%] w-px bg-white" />
          </span>
        ))}
      </span>
      <span className="mt-1.5 flex items-center justify-between">
        <span className="h-1.5 w-8 rounded-full bg-slate-400" />
        <span className="h-4 w-8 rounded-md" style={{ background: theme.accent }} />
      </span>
    </span>
  )
}

export function ThemePicker() {
  const [current, setCurrent] = useState(getTheme)
  return (
    <section className="space-y-3">
      <div>
        <h2 className="font-semibold">Theme</h2>
        <p className="text-sm text-slate-400">Applies right away and stays saved on this device.</p>
      </div>
      {[false, true].map((isLight) => (
        <div key={String(isLight)} className="space-y-2">
          <h3 className="text-sm font-medium text-slate-300">{isLight ? 'Light' : 'Dark'}</h3>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label={`${isLight ? 'Light' : 'Dark'} themes`}>
            {THEMES.filter((t) => t.light === isLight).map((t) => (
              <button key={t.id} role="radio" aria-checked={current === t.id} aria-label={t.label}
                onClick={() => switchTheme(t.id, () => setCurrent(t.id))}
                className={`press rounded-2xl border-2 p-1 ${current === t.id ? 'border-accent' : 'border-line'}`}>
                <Preview theme={t} />
                <span className="flex min-h-8 items-center justify-center gap-1 text-sm font-semibold">
                  {current === t.id && <Check size={15} className="text-accent" />}{t.label}
                </span>
              </button>
            ))}
          </div>
        </div>
      ))}
    </section>
  )
}
