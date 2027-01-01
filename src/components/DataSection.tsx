import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { Download, Trash2, Upload } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { serializeExport, validateImport } from '../lib/schema'
import { useStore } from '../lib/store'
import type { AppData } from '../lib/types'
import { ConfirmDialog } from './ConfirmDialog'
import { FormError, labelCls } from './Form'

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

interface Pending {
  data: AppData
  dropped: number
  fileName: string
}

/** Export, import and reset. */
export function DataSection({ onReset }: { onReset: () => void }) {
  const { getData, importData, resetAll } = useStore()
  const auth = useAuth()
  const fileRef = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<Pending | null>(null)
  const [mode, setMode] = useState<'merge' | 'replace'>('merge')
  const [importError, setImportError] = useState('')
  const [confirmReset, setConfirmReset] = useState(false)

  const onFile = async (file: File | undefined) => {
    if (!file) return
    setImportError('')
    setPending(null)
    if (file.size > 5_000_000) return setImportError('That file is too large (limit 5 MB).')
    const res = validateImport(await file.text())
    if (!res.ok) return setImportError(res.error)
    setPending({ data: res.data, dropped: res.dropped, fileName: file.name })
  }

  const applyImport = () => {
    if (!pending) return
    importData(pending.data, mode)
    toast(`${mode === 'merge' ? 'Merged' : 'Imported'} ${pending.data.tasks.length} tasks`)
    setPending(null)
  }

  return (
    <section aria-labelledby="set-data">
      <h3 id="set-data" className={`mb-2 ${labelCls}`}>Your data</h3>
      <p className="mb-3 text-sm text-muted">
        {auth.user
          ? 'Your tasks are saved to your private account and cached on this device for offline use. Export a backup any time, or import tasks (they sync to your account).'
          : 'Everything is stored on this device only. Export a backup any time, or bring tasks in from another device.'}
      </p>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => {
            download(`tasktango-${new Date().toISOString().slice(0, 10)}.json`, serializeExport(getData()))
            toast('Exported your tasks')
          }}
          className="flex items-center justify-center gap-2 rounded-xl border border-line bg-bg2/60 px-3 py-2.5 text-sm font-bold hover:border-coral/50"
        >
          <Download size={16} aria-hidden="true" />
          Export JSON
        </button>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="flex items-center justify-center gap-2 rounded-xl border border-line bg-bg2/60 px-3 py-2.5 text-sm font-bold hover:border-coral/50"
        >
          <Upload size={16} aria-hidden="true" />
          Import JSON
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          aria-label="Import file"
          className="sr-only"
          onChange={(e) => {
            void onFile(e.target.files?.[0])
            e.target.value = ''
          }}
        />
      </div>
      {importError && <FormError className="mt-3">{importError}</FormError>}
      {pending && (
        <div className="mt-3 space-y-3 rounded-2xl border border-line bg-bg2/60 p-4" role="group" aria-label="Import options">
          <p className="text-sm">
            <strong>{pending.fileName}</strong>: {pending.data.tasks.length} tasks
            {pending.dropped > 0 && `, ${pending.dropped} skipped as invalid`}.
          </p>
          <div role="radiogroup" aria-label="Import mode" className="grid grid-cols-2 gap-2">
            {(['merge', 'replace'] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={mode === m}
                onClick={() => setMode(m)}
                className={`rounded-xl border px-3 py-2 text-sm font-bold capitalize transition ${
                  mode === m ? 'border-transparent bg-fg text-bg' : 'border-line hover:border-coral/50'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
          <p className="text-xs text-muted">
            {mode === 'merge' ? 'Adds new tasks and keeps everything you already have.' : 'Replaces all current tasks and lists with the file contents.'}
          </p>
          <button type="button" onClick={applyImport} className="btn-brand w-full rounded-xl py-2.5 text-sm font-bold">
            Import {pending.data.tasks.length} tasks
          </button>
        </div>
      )}
      <button
        type="button"
        onClick={() => setConfirmReset(true)}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-[#d4143a]/35 px-3 py-2.5 text-sm font-bold text-[#b40f30] hover:bg-[#d4143a]/10 dark:text-[#ff8a73]"
      >
        <Trash2 size={16} aria-hidden="true" />
        Reset everything
      </button>
      <ConfirmDialog
        open={confirmReset}
        title="Reset everything?"
        message="This permanently deletes all tasks and custom lists on this device. Export a backup first if you might need them."
        confirmLabel="Delete all"
        onClose={() => setConfirmReset(false)}
        onConfirm={() => {
          resetAll()
          onReset()
          toast('All tasks cleared')
        }}
      />
    </section>
  )
}
