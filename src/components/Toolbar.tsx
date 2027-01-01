import { ArrowUpDown, Search, X } from 'lucide-react'
import { useStore } from '../lib/store'
import type { SortKey } from '../lib/types'
import { useUi } from '../lib/ui'

const SORTS: { value: SortKey; label: string }[] = [
  { value: 'manual', label: 'Manual order' },
  { value: 'due', label: 'Due date' },
  { value: 'priority', label: 'Priority' },
  { value: 'created', label: 'Newest first' },
]

/** Search box and sort menu. */
export function Toolbar() {
  const { prefs, setPrefs } = useStore()
  const { query, setQuery, searchRef } = useUi()
  return (
    <div className="flex items-center gap-2">
      <div className="card relative flex min-w-0 flex-1 items-center rounded-2xl focus-within:border-coral/60 focus-within:ring-2 focus-within:ring-coral/30">
        <Search size={18} className="pointer-events-none absolute left-3.5 text-muted" aria-hidden="true" />
        <label htmlFor="search" className="sr-only">
          Search tasks
        </label>
        <input
          id="search"
          ref={searchRef}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              if (query) setQuery('')
              else e.currentTarget.blur()
            }
          }}
          placeholder="Search tasks, notes, tags"
          className="w-full bg-transparent py-2.5 pl-10 pr-9 outline-none [&::-webkit-search-cancel-button]:hidden"
          style={{ outline: 'none' }}
        />
        {query && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => setQuery('')}
            className="absolute right-2 grid size-7 place-items-center rounded-full text-muted hover:bg-track"
          >
            <X size={15} aria-hidden="true" />
          </button>
        )}
      </div>
      <div className="card relative flex shrink-0 items-center rounded-2xl">
        <ArrowUpDown size={16} className="pointer-events-none absolute left-3 text-muted" aria-hidden="true" />
        <label htmlFor="sort" className="sr-only">
          Sort tasks
        </label>
        <select
          id="sort"
          value={prefs.sort}
          onChange={(e) => setPrefs({ sort: e.target.value as SortKey })}
          className="w-11 cursor-pointer appearance-none rounded-2xl bg-transparent py-2.5 pl-9 pr-0 text-transparent outline-none sm:w-auto sm:pr-3 sm:text-fg"
          style={{ outline: 'none' }}
        >
          {SORTS.map((s) => (
            <option key={s.value} value={s.value} className="bg-solid text-fg">
              {s.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  )
}
