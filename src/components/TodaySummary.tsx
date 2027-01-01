import { Flame } from 'lucide-react'
import { toISO } from '../lib/dates'
import { streak, todayProgress } from '../lib/stats'
import { useStore } from '../lib/store'
import { ProgressRing } from './ProgressRing'

export function TodaySummary() {
  const { tasks, now } = useStore()
  const p = todayProgress(tasks, now)
  const st = streak(tasks, now)
  const today = toISO(now)
  const overdue = tasks.filter((t) => !t.completed && t.due !== null && t.due < today).length
  const headline =
    p.total === 0
      ? 'A clear day ahead'
      : p.done === p.total
        ? 'All done. Nicely played!'
        : `${p.total - p.done} ${p.total - p.done === 1 ? 'task' : 'tasks'} to go`
  return (
    <section className="card relative overflow-hidden rounded-3xl p-4 sm:p-5" aria-label="Today summary">
      <div className="pointer-events-none absolute -right-10 -top-12 size-44 rounded-full bg-[#ff9a1f] opacity-[0.16] blur-2xl" aria-hidden="true" />
      <div className="relative flex items-center gap-4">
        <ProgressRing pct={p.pct} size={84} stroke={9} label="Today progress">
          <span className="font-display text-lg font-extrabold">{p.pct}%</span>
        </ProgressRing>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-lg font-extrabold leading-tight sm:text-xl">{headline}</h2>
          <p className="text-sm text-muted">
            {p.done} of {p.total} done today
            {overdue > 0 && <span className="font-semibold text-[#b40f30] dark:text-[#ff8a73]">{` · ${overdue} overdue`}</span>}
          </p>
          <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#ff9a1f]/15 px-2.5 py-1 text-xs font-bold text-[#a8541a] dark:text-[#ffb36b]">
            <Flame size={14} aria-hidden="true" />
            {st} day streak
          </p>
        </div>
      </div>
    </section>
  )
}
