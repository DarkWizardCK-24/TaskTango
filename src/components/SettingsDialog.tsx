import { toast } from 'sonner'
import { Monitor, Moon, Sun } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { useStore } from '../lib/store'
import type { ThemePref } from '../lib/types'
import { useUi } from '../lib/ui'
import { AccountSection } from './Account'
import { DataSection } from './DataSection'
import { labelCls } from './Form'
import { Sheet } from './Sheet'

const THEMES: { value: ThemePref; label: string; icon: typeof Sun }[] = [
  { value: 'system', label: 'System', icon: Monitor },
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
]

function ThemeSection() {
  const { prefs, setPrefs } = useStore()
  return (
    <section aria-labelledby="set-theme">
      <h3 id="set-theme" className={`mb-2 ${labelCls}`}>Appearance</h3>
      <div role="radiogroup" aria-label="Theme" className="grid grid-cols-3 gap-2">
        {THEMES.map((t) => {
          const Icon = t.icon
          const active = prefs.theme === t.value
          return (
            <button
              key={t.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setPrefs({ theme: t.value })}
              className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-bold transition ${
                active ? 'border-transparent bg-brand text-white' : 'border-line bg-bg2/60 hover:border-coral/50'
              }`}
            >
              <Icon size={16} aria-hidden="true" />
              {t.label}
            </button>
          )
        })}
      </div>
    </section>
  )
}

function RemindersSection() {
  const { prefs, setPrefs } = useStore()

  const toggleNotifications = async () => {
    if (prefs.notifications) return setPrefs({ notifications: false })
    if (!('Notification' in window)) return toast('This browser does not support notifications')
    const perm = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission()
    if (perm === 'granted') {
      setPrefs({ notifications: true })
      toast('Reminders on', { description: 'You will get a nudge shortly before timed tasks are due while this tab is open.' })
    } else {
      toast('Notifications are blocked', { description: 'Allow them in your browser settings to turn reminders on.' })
    }
  }

  return (
    <section aria-labelledby="set-notify">
      <h3 id="set-notify" className={`mb-2 ${labelCls}`}>Reminders</h3>
      <div className="flex items-center justify-between gap-4 rounded-2xl border border-line bg-bg2/50 p-4">
        <div>
          <p className="font-semibold">Notify me when a task is due soon</p>
          <p className="text-sm text-muted">Only while Task Tango is open in a tab. Off by default.</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={prefs.notifications}
          aria-label="Due soon notifications"
          onClick={toggleNotifications}
          className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${prefs.notifications ? 'bg-brand' : 'bg-track'}`}
        >
          <span
            className={`absolute top-1 size-5 rounded-full bg-white shadow transition-all ${prefs.notifications ? 'left-6' : 'left-1'}`}
          />
        </button>
      </div>
    </section>
  )
}

export function SettingsDialog() {
  const { settingsOpen, setSettingsOpen, setHelpOpen } = useUi()
  const { tasks } = useStore()
  const auth = useAuth()
  const close = () => setSettingsOpen(false)

  return (
    <Sheet open={settingsOpen} onClose={close} title="Settings" variant="drawer">
      <div className="space-y-7">
        <AccountSection />
        <ThemeSection />
        <RemindersSection />
        <DataSection onReset={close} />
        <section className="flex items-center justify-between rounded-2xl bg-bg2/60 p-4 text-sm">
          <span className="text-muted">{tasks.length} tasks {auth.user ? 'in your account' : 'stored locally'}</span>
          <button
            type="button"
            onClick={() => {
              close()
              setHelpOpen(true)
            }}
            className="font-bold text-[#b8431a] underline-offset-4 hover:underline dark:text-[#ffb36b]"
          >
            Keyboard shortcuts
          </button>
        </section>
        <p className="text-center text-xs text-muted">Task Tango 2.0 &middot; Built by DarkWizardCK</p>
      </div>
    </Sheet>
  )
}
