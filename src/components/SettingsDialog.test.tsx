import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it } from 'vitest'
import App from '../App'
import { emptyData, serializeExport } from '../lib/schema'
import { DATA_KEY, PREFS_KEY } from '../lib/storage'
import { makeTask } from '../lib/store'

const storedTitles = () => (JSON.parse(localStorage.getItem(DATA_KEY)!).tasks as { title: string }[]).map((t) => t.title)
const chooseFile = (text: string) =>
  fireEvent.change(screen.getByLabelText('Import file'), { target: { files: [new File([text], 'backup.json')] } })

beforeEach(async () => {
  localStorage.setItem(PREFS_KEY, JSON.stringify({ theme: 'light', sort: 'manual', notifications: false, onboarded: true }))
  localStorage.setItem(DATA_KEY, JSON.stringify({ ...emptyData(), tasks: [makeTask({ title: 'Mine' })] }))
  render(<App />)
  fireEvent.click((await screen.findAllByRole('button', { name: 'Settings' }))[0])
  await screen.findByLabelText('Import file')
})

it('reports a bad file, then merges a good one', async () => {
  chooseFile('not json')
  expect(await screen.findByRole('alert')).toHaveTextContent('not valid JSON')
  chooseFile(serializeExport({ ...emptyData(), tasks: [makeTask({ title: 'Imported' })] }))
  fireEvent.click(await screen.findByText('Import 1 tasks'))
  await waitFor(() => expect(storedTitles()).toEqual(['Mine', 'Imported']))
  expect(screen.queryByText('Import 1 tasks')).not.toBeInTheDocument()
})

it('resets only after confirming, and closes the settings', async () => {
  fireEvent.click(screen.getByText('Reset everything'))
  fireEvent.click(await screen.findByText('Delete all'))
  await waitFor(() => expect(storedTitles()).toEqual([]))
  await waitFor(() => expect(screen.queryByLabelText('Import file')).not.toBeInTheDocument())
})

it('changes the theme and opens the shortcuts', async () => {
  fireEvent.click(screen.getByRole('radio', { name: 'Dark' }))
  await waitFor(() => expect(document.documentElement).toHaveClass('dark'))
  fireEvent.click(screen.getByText('Keyboard shortcuts'))
  expect(await screen.findByText('Quick add syntax')).toBeInTheDocument()
})
