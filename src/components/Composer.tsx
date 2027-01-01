import { useUi } from '../lib/ui'
import { QuickAdd } from './QuickAdd'
import { Sheet } from './Sheet'

export function Composer() {
  const { composerOpen, setComposerOpen } = useUi()
  return (
    <Sheet open={composerOpen} onClose={() => setComposerOpen(false)} title="New task" description="Type naturally. Dates, priority and lists are picked up as you go.">
      <QuickAdd autoFocus large onAdded={() => setComposerOpen(false)} />
    </Sheet>
  )
}
