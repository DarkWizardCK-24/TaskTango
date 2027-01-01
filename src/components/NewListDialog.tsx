import { useState } from 'react'
import { Check } from 'lucide-react'
import { MAX_LISTS } from '../lib/limits'
import { useStore } from '../lib/store'
import { LIST_COLORS } from '../lib/types'
import { useUi } from '../lib/ui'
import { Field, FieldError, inputCls, labelCls } from './Form'
import { Sheet } from './Sheet'

export function NewListDialog() {
  const { listDialogOpen, setListDialogOpen, setView } = useUi()
  const { addList, lists } = useStore()
  const [name, setName] = useState('')
  const [color, setColor] = useState<string>(LIST_COLORS[2])
  const [error, setError] = useState('')

  const close = () => {
    setListDialogOpen(false)
    setName('')
    setError('')
  }
  const submit = () => {
    const n = name.trim()
    if (!n) return setError('Name your list.')
    if (lists.length >= MAX_LISTS) return setError(`You can have up to ${MAX_LISTS} lists. Delete one to add another.`)
    if (lists.some((l) => l.name.toLowerCase() === n.toLowerCase())) return setError('A list with that name already exists.')
    const l = addList(n, color)
    close()
    setView({ kind: 'list', id: l.id })
  }

  return (
    <Sheet open={listDialogOpen} onClose={close} title="New list" width="440px">
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <Field label="Name" htmlFor="list-name">
          <input
            id="list-name"
            data-autofocus
            value={name}
            maxLength={30}
            onChange={(e) => {
              setName(e.target.value)
              setError('')
            }}
            placeholder="e.g. Side project"
            aria-invalid={!!error}
            className={inputCls}
          />
          {error && <FieldError>{error}</FieldError>}
        </Field>
        <fieldset>
          <legend className={`mb-2 ${labelCls}`}>Colour</legend>
          <div role="radiogroup" aria-label="List colour" className="flex flex-wrap gap-3">
            {LIST_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={color === c}
                aria-label={`Colour ${c}`}
                onClick={() => setColor(c)}
                className="grid size-9 place-items-center rounded-full ring-offset-2 ring-offset-[var(--solid)] transition"
                style={{ background: c, boxShadow: color === c ? `0 0 0 2px var(--solid), 0 0 0 4px ${c}` : undefined }}
              >
                {color === c && <Check size={16} className="text-white" strokeWidth={3} aria-hidden="true" />}
              </button>
            ))}
          </div>
        </fieldset>
        <button type="submit" className="btn-brand w-full rounded-xl py-3 text-base font-bold">
          Create list
        </button>
      </form>
    </Sheet>
  )
}
