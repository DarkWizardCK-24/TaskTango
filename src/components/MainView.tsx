import { useMemo } from 'react'
import { Trash2 } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { buildSections, filterByView, matchesQuery } from '../lib/selectors'
import { useStore } from '../lib/store'
import type { View } from '../lib/types'
import { useUi } from '../lib/ui'
import { EmptyState, Welcome } from './EmptyState'
import { ListsView } from './ListsView'
import { StatsView } from './StatsView'
import { TaskListView } from './TaskList'
import { TodaySummary } from './TodaySummary'

const NO_TASKS = { title: 'No tasks yet', message: 'Add your first task with the bar above, try "Pay rent fri !high".' }
const EMPTY: Partial<Record<View['kind'], { title: string; message: string }>> = {
  today: { title: 'Nothing due today', message: 'Enjoy the calm, or add something to get ahead.' },
  upcoming: { title: 'Nothing coming up', message: 'Plan ahead by giving a task a due date.' },
  completed: { title: 'No finished tasks yet', message: 'Complete a task and it will show up here.' },
  list: { title: 'This list is empty', message: 'Tasks you add here will stay neatly grouped.' },
  lists: { title: 'No matches', message: 'Try a different word.' },
}

/** The task list, or the page that replaces it, for the current view and search. */
export function MainView() {
  const auth = useAuth()
  const { tasks, lists, now, prefs, toggleTask, deleteTask, reorder, clearCompleted } = useStore()
  const { view, query, openEdit } = useUi()
  const searching = query.trim().length > 0

  const sections = useMemo(() => {
    const base = searching
      ? tasks.filter((t) => matchesQuery(t, query, lists))
      : filterByView(tasks, view, now)
    return buildSections(base, view, prefs.sort, now, searching)
  }, [tasks, lists, view, query, searching, now, prefs.sort])

  if (view.kind === 'stats') return <StatsView />
  if (view.kind === 'lists' && !searching) return <ListsView />

  const showWelcome = tasks.length === 0 && !prefs.onboarded && !searching && (auth.status === 'guest' || auth.status === 'disabled')
  if (showWelcome) return <Welcome />

  const hasCompleted = tasks.some((t) => t.completed)

  return (
    <div className="space-y-4">
      {view.kind === 'today' && !searching && tasks.length > 0 && <TodaySummary />}
      {view.kind === 'completed' && hasCompleted && !searching && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={clearCompleted}
            className="inline-flex items-center gap-2 rounded-xl border border-line px-3.5 py-2 text-sm font-bold text-[#b40f30] hover:bg-[#d4143a]/10 dark:text-[#ff8a73]"
          >
            <Trash2 size={16} aria-hidden="true" />
            Clear completed
          </button>
        </div>
      )}
      {sections.length === 0 ? (
        searching ? (
          <EmptyState title="No matches" message={`Nothing found for “${query.trim()}”. Check the spelling or try another word.`} showAdd={false} />
        ) : (
          <EmptyState {...(EMPTY[view.kind] ?? NO_TASKS)} showAdd={view.kind !== 'completed'} />
        )
      ) : (
        <TaskListView
          sections={sections}
          lists={lists}
          now={now}
          reorderable={prefs.sort === 'manual' && !searching}
          onToggle={toggleTask}
          onOpen={openEdit}
          onDelete={deleteTask}
          onReorder={reorder}
        />
      )}
    </div>
  )
}
