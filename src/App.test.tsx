import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import App from './App'
import { MAX_LISTS, MAX_SUBTASKS } from './lib/limits'
import { emptyData } from './lib/schema'
import { DATA_KEY, LEGACY_KEY, PREFS_KEY } from './lib/storage'
import { makeTask } from './lib/store'

const storedTitles = () =>
  (JSON.parse(localStorage.getItem(DATA_KEY) ?? '{"tasks":[]}').tasks as { title: string }[]).map((t) => t.title)

describe('App', () => {
  beforeEach(() => {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ theme: 'light', sort: 'manual', notifications: false, onboarded: true }))
  })

  it('shows the empty state and adds a task from quick add, persisting the latest change', async () => {
    const user = userEvent.setup()
    render(<App />)
    expect(await screen.findByText('Nothing due today')).toBeInTheDocument()

    await user.click(screen.getByLabelText('Quick add a task'))
    await user.keyboard('Buy milk !high tomorrow')
    // live chips
    expect(await screen.findByText('High priority')).toBeInTheDocument()
    expect(screen.getByText('Tomorrow')).toBeInTheDocument()
    await user.keyboard('{Enter}')

    // Persisted immediately, including the very last change.
    await waitFor(() => expect(storedTitles()).toEqual(['Buy milk']))
  })

  it('loads tasks migrated from the original app format', async () => {
    localStorage.setItem(LEGACY_KEY, JSON.stringify([{ id: '1', todo: 'Legacy task', isCompleted: false }]))
    const user = userEvent.setup()
    render(<App />)
    await user.click(await screen.findByRole('button', { name: /^All tasks/ }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Edit Legacy task' })).toBeInTheDocument())
    const item = screen.getByRole('button', { name: 'Edit Legacy task' })
    expect(within(item.closest('li')!).getByRole('checkbox')).not.toBeChecked()
    expect(JSON.parse(localStorage.getItem(DATA_KEY)!).version).toBe(2)
  })

  it('stops adding subtasks at the limit', async () => {
    const subtasks = Array.from({ length: MAX_SUBTASKS }, (_, i) => ({ id: `s${i}`, title: `Step ${i}`, done: false }))
    localStorage.setItem(DATA_KEY, JSON.stringify({ ...emptyData(), tasks: [makeTask({ title: 'Long task', subtasks })] }))
    render(<App />)
    fireEvent.click(await screen.findByText('All tasks'))
    fireEvent.click(await screen.findByLabelText('Edit Long task'))
    expect(await screen.findByLabelText('New subtask', {}, { timeout: 10_000 })).toBeDisabled()
    expect(screen.getByLabelText('Add subtask')).toBeDisabled()
    fireEvent.click(screen.getByLabelText('Remove subtask Step 0'))
    expect(screen.getByLabelText('New subtask')).toBeEnabled()
  }, 20_000)

  it('stops adding lists at the limit', async () => {
    const data = emptyData()
    const extra = Array.from({ length: MAX_LISTS - data.lists.length }, (_, i) => ({ id: `l${i}`, name: `List ${i}`, color: '#d4143a' }))
    localStorage.setItem(DATA_KEY, JSON.stringify({ ...data, lists: [...data.lists, ...extra] }))
    render(<App />)
    fireEvent.click((await screen.findAllByLabelText(/new list/i))[0])
    fireEvent.change(await screen.findByLabelText('Name'), { target: { value: 'One more' } })
    fireEvent.click(screen.getByText('Create list'))
    expect(await screen.findByRole('alert')).toHaveTextContent(`up to ${MAX_LISTS} lists`)
  }, 20_000)
})
