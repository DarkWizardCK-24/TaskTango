'use client'

import { useEffect } from 'react'
import { MotionConfig, AnimatePresence, motion } from 'framer-motion'
import { Toaster } from 'sonner'
import { CircleHelp, Plus, Settings } from 'lucide-react'
import { greeting, longDate } from './lib/dates'
import { useIsDesktop, useMediaQuery } from './lib/hooks'
import { AuthProvider } from './lib/auth'
import { StoreProvider, useStore } from './lib/store'
import { UiProvider, useUi } from './lib/ui'
import { useKeyboardShortcuts } from './lib/useKeyboardShortcuts'
import { useReminders } from './lib/useReminders'
import type { View } from './lib/types'
import { AccountChip, AuthDialog, MigrateDialog } from './components/Account'
import { Composer } from './components/Composer'
import { MainView } from './components/MainView'
import { BottomTabs, Sidebar, ThemeToggle, ViewIcon } from './components/Nav'
import { NewListDialog } from './components/NewListDialog'
import { QuickAdd } from './components/QuickAdd'
import { SettingsDialog } from './components/SettingsDialog'
import { ShortcutsHelp } from './components/ShortcutsHelp'
import { TaskDialog } from './components/TaskDialog'
import { Toolbar } from './components/Toolbar'

function useViewTitle(view: View) {
  const { lists, now } = useStore()
  switch (view.kind) {
    case 'today':
      return { title: 'Today', sub: `${greeting(now)} · ${longDate(now)}` }
    case 'upcoming':
      return { title: 'Upcoming', sub: 'What is coming up next' }
    case 'all':
      return { title: 'All tasks', sub: 'Everything in one place' }
    case 'completed':
      return { title: 'Completed', sub: 'Your finished work' }
    case 'lists':
      return { title: 'Lists', sub: 'Organise by area of life' }
    case 'stats':
      return { title: 'Progress', sub: 'Streaks, rings and your week' }
    case 'list': {
      const l = lists.find((x) => x.id === view.id)
      return { title: l?.name ?? 'List', sub: 'Tasks in this list', color: l?.color }
    }
  }
}

function Shell() {
  const { view, setView, quickAddRef, focusQuickAdd, anyDialogOpen, setSettingsOpen, setHelpOpen, query } = useUi()
  const { prefs, lists, tasks } = useStore()
  const desktop = useIsDesktop()
  const systemDark = useMediaQuery('(prefers-color-scheme: dark)')
  const dark = prefs.theme === 'dark' || (prefs.theme === 'system' && systemDark)
  const meta = useViewTitle(view)
  useKeyboardShortcuts()
  useReminders()

  // If the open list is deleted (here or in another tab), fall back to the lists page.
  useEffect(() => {
    if (view.kind === 'list' && !lists.some((l) => l.id === view.id)) setView({ kind: 'lists' })
  }, [view, lists, setView])

  const showTools = (!['stats', 'lists'].includes(view.kind) && tasks.length > 0) || query.length > 0
  const showAdd = view.kind !== 'stats' && view.kind !== 'completed'

  return (
    <div className="min-h-dvh lg:flex">
      <Sidebar />
      <div className="min-w-0 flex-1">
        <main className="mx-auto w-full max-w-[760px] px-4 pb-36 pt-safe sm:px-6 lg:px-10 lg:pb-16">
          <header className="flex items-end justify-between gap-3 pb-4 pt-6 lg:pt-10">
            <div className="min-w-0">
              <p className="mb-1 flex items-center gap-2 text-sm font-semibold text-muted">
                {'color' in meta && meta.color ? (
                  <span className="size-3 rounded-full" style={{ background: meta.color }} aria-hidden="true" />
                ) : (
                  <span className="text-coral">
                    <ViewIcon view={view} />
                  </span>
                )}
                <span className="truncate">{meta.sub}</span>
              </p>
              <h1 className="truncate font-display text-[2.4rem] font-extrabold leading-none tracking-tight sm:text-5xl">
                <span className="text-brand">{meta.title}</span>
              </h1>
            </div>
            <div className="flex shrink-0 items-center gap-0.5 lg:hidden">
              <AccountChip />
              <ThemeToggle />
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                aria-label="Settings"
                className="grid size-10 place-items-center rounded-full text-muted transition hover:bg-track hover:text-fg"
              >
                <Settings size={20} aria-hidden="true" />
              </button>
            </div>
            <div className="hidden shrink-0 items-center gap-2 lg:flex">
              <AccountChip />
              <button
                type="button"
                onClick={() => setHelpOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-xs font-bold text-muted transition hover:text-fg"
              >
                <CircleHelp size={14} aria-hidden="true" />
                Press <kbd className="rounded bg-track px-1.5 font-mono">?</kbd> for shortcuts
              </button>
            </div>
          </header>

          <div className="space-y-4">
            {desktop && showAdd && <QuickAdd inputRef={quickAddRef} />}
            {showTools && <Toolbar />}
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={`${view.kind}-${view.kind === 'list' ? view.id : ''}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
              >
                <MainView />
              </motion.div>
            </AnimatePresence>
          </div>
        </main>
      </div>

      <BottomTabs />
      <AnimatePresence>
        {!desktop && !anyDialogOpen && showAdd && (
          <motion.button
            type="button"
            aria-label="New task"
            onClick={focusQuickAdd}
            initial={{ scale: 0, rotate: -90 }}
            animate={{ scale: 1, rotate: 0 }}
            exit={{ scale: 0 }}
            whileTap={{ scale: 0.92 }}
            transition={{ type: 'spring', stiffness: 400, damping: 22 }}
            className="btn-brand fixed right-4 z-40 grid size-14 place-items-center rounded-full shadow-[0_16px_32px_-10px_rgba(212,20,58,0.75)]"
            style={{ bottom: 'calc(env(safe-area-inset-bottom) + 84px)' }}
          >
            <Plus size={28} strokeWidth={2.8} aria-hidden="true" />
          </motion.button>
        )}
      </AnimatePresence>

      <TaskDialog />
      <Composer />
      <NewListDialog />
      <SettingsDialog />
      <AuthDialog />
      <MigrateDialog />
      <ShortcutsHelp />
      <Toaster
        position={desktop ? 'bottom-right' : 'top-center'}
        theme={dark ? 'dark' : 'light'}
        visibleToasts={3}
        closeButton={false}
        offset={{ top: 'calc(env(safe-area-inset-top) + 12px)', bottom: 20 }}
        mobileOffset={{ top: 'calc(env(safe-area-inset-top) + 8px)' }}
      />
    </div>
  )
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <StoreProvider>
          <UiProvider>
            <Shell />
          </UiProvider>
        </StoreProvider>
      </AuthProvider>
    </MotionConfig>
  )
}
