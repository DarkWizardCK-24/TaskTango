import { useEffect, useRef } from 'react'
import { useStore } from './store'

/** Opt-in reminders: a browser notification shortly before a timed task is due, while the tab is open. */
export function useReminders() {
  const { tasks, prefs } = useStore()
  const notified = useRef(new Set<string>())
  const tasksRef = useRef(tasks)
  useEffect(() => {
    tasksRef.current = tasks
  }, [tasks])
  useEffect(() => {
    if (!prefs.notifications || !('Notification' in window) || Notification.permission !== 'granted') return
    const check = () => {
      const now = new Date()
      for (const t of tasksRef.current) {
        if (t.completed || !t.due || !t.time) continue
        const [y, m, d] = t.due.split('-').map(Number)
        const [hh, mm] = t.time.split(':').map(Number)
        const diff = new Date(y, m - 1, d, hh, mm).getTime() - now.getTime()
        const key = `${t.id}|${t.due}|${t.time}`
        if (diff <= 10 * 60_000 && diff > -60_000 && !notified.current.has(key)) {
          notified.current.add(key)
          new Notification(diff > 0 ? 'Due soon' : 'Due now', { body: t.title, icon: '/icons/icon-192.png', tag: key })
        }
      }
    }
    check()
    const id = window.setInterval(check, 30_000)
    return () => window.clearInterval(id)
  }, [prefs.notifications])
}
