import { useUi } from '../lib/ui'
import { Sheet } from './Sheet'

const SHORTCUTS: [string[], string][] = [
  [['N'], 'New task (focus quick add)'],
  [['/'], 'New task (focus quick add)'],
  [['?'], 'Show this help'],
  [['Esc'], 'Close dialogs, clear quick add'],
  [['Ctrl', 'Z'], 'Undo last delete or complete (Cmd+Z on Mac)'],
  [['Enter'], 'Add the task in quick add'],
  [['Ctrl', 'Enter'], 'Save the task editor'],
]

export function ShortcutsHelp() {
  const { helpOpen, setHelpOpen } = useUi()
  return (
    <Sheet open={helpOpen} onClose={() => setHelpOpen(false)} title="Keyboard shortcuts" width="480px">
      <dl className="m-0 divide-y divide-line">
        {SHORTCUTS.map(([keys, label], i) => (
          <div key={i} className="flex items-center justify-between gap-4 py-3">
            <dt className="text-sm">{label}</dt>
            <dd className="m-0 flex shrink-0 gap-1">
              {keys.map((k) => (
                <kbd
                  key={k}
                  className="min-w-7 rounded-lg border border-line bg-track px-2 py-1 text-center font-mono text-xs font-bold shadow-[0_2px_0_var(--line)]"
                >
                  {k}
                </kbd>
              ))}
            </dd>
          </div>
        ))}
      </dl>
      <div className="mt-4 rounded-2xl bg-bg2/70 p-4 text-sm text-muted">
        <p className="font-bold text-fg">Quick add syntax</p>
        <p className="mt-1">
          <code className="font-mono text-fg">Buy milk !high #home tomorrow at 5pm</code> sets priority, list, date and time. Use{' '}
          <code className="font-mono text-fg">mon</code>-<code className="font-mono text-fg">sun</code>,{' '}
          <code className="font-mono text-fg">in 3d</code>, <code className="font-mono text-fg">@tag</code> and{' '}
          <code className="font-mono text-fg">!low</code> / <code className="font-mono text-fg">!med</code> as well.
        </p>
      </div>
    </Sheet>
  )
}
