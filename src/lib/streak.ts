import { addDays } from './dates'

export const MILESTONES = [7, 30, 100, 365]

/** Days in a row with any food logged. Hitting goals doesn't matter. Today only breaks it once it's over. */
export function streakOf(days: Set<string>, today: string) {
  const loggedToday = days.has(today)
  let count = 0
  for (let d = loggedToday ? today : addDays(today, -1); days.has(d); d = addDays(d, -1)) count++
  return { count, loggedToday }
}

/** The flame gets bigger and changes color as the streak grows. */
export function flameFor(count: number) {
  if (count >= 100) return { size: 22, color: 'text-sky-400' }
  if (count >= 30) return { size: 21, color: 'text-fuchsia-400' }
  if (count >= 7) return { size: 19, color: 'text-red-400' }
  if (count >= 1) return { size: 16, color: 'text-orange-400' }
  return { size: 16, color: 'text-slate-500' }
}

const LINES = [
  'Flame fed. Nice work.',
  'Logged it. The streak lives.',
  'Your future self says thanks.',
  'Another day on the board.',
  'Consistency beats perfect.',
  'The flame approves of your snack choices. All of them.',
]

/** What to say after the first log of the day. */
export function streakLine(count: number) {
  if (count === 1) return 'Streak started. Come back tomorrow to grow it.'
  return `${count} days! ${LINES[count % LINES.length]}`
}

export function nextMilestone(count: number) {
  return MILESTONES.find((m) => m > count)
}
