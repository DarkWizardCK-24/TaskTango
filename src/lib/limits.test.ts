import { describe, expect, it } from 'vitest'
import { MAX_LISTS, MAX_SUBTASKS, MAX_TAGS, MAX_TITLE } from './limits'
import { emptyData, mergeData, migrateLegacy, sanitizeData } from './schema'
import { makeTask } from './store'
import type { AppData } from './types'

const steps = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `s${i}`, title: `Step ${i}`, done: false }))
const lists = (n: number, prefix: string) =>
  Array.from({ length: n }, (_, i) => ({ id: `${prefix}${i}`, name: `${prefix} ${i}`, color: '#d4143a' }))

describe('limits', () => {
  it('splits a task with too many subtasks without losing any, and gives the same result again', () => {
    const raw = { tasks: [{ id: 'x'.repeat(80), title: 'Trip', subtasks: steps(MAX_SUBTASKS * 2 + 50) }] }
    const first = sanitizeData(raw)!.data
    expect(first.tasks.map((t) => t.title)).toEqual(['Trip', 'Trip (2)', 'Trip (3)'])
    expect(first.tasks.map((t) => t.subtasks.length)).toEqual([MAX_SUBTASKS, MAX_SUBTASKS, 50])
    expect(first.tasks.flatMap((t) => t.subtasks.map((s) => s.id))).toEqual(raw.tasks[0].subtasks.map((s) => s.id))
    expect(sanitizeData(first)).toEqual({ data: first, dropped: 0 })
  })

  it('keeps tasks whose list does not fit', () => {
    const full: AppData = { ...emptyData(), lists: [...emptyData().lists, ...lists(MAX_LISTS - 6, 'mine')] }
    const incoming: AppData = {
      version: 2,
      lists: lists(2, 'new'),
      tasks: [makeTask({ title: 'One', listId: 'new0' }), makeTask({ title: 'Two', listId: 'new1' })],
    }
    const merged = mergeData(full, incoming)
    expect(merged.lists).toHaveLength(MAX_LISTS)
    expect(merged.tasks.map((t) => t.listId)).toEqual(['new0', 'personal'])
    expect(sanitizeData({ tasks: [], lists: lists(MAX_LISTS * 2, 'x') })!.data.lists).toHaveLength(MAX_LISTS)
  })

  it('shortens long titles and extra tags of new tasks', () => {
    const t = makeTask({ title: 'x'.repeat(MAX_TITLE + 1), tags: Array.from({ length: 20 }, (_, i) => `t${i}`) })
    expect(t.title).toHaveLength(MAX_TITLE)
    expect(t.tags).toHaveLength(MAX_TAGS)
  })

  it('replaces ids that cannot be stored in the cloud', () => {
    const raw = { tasks: ['a/b', '.', '..', '__x__', 'fine-1'].map((id) => ({ id, title: 'T' })) }
    const ids = sanitizeData(raw)!.data.tasks.map((t) => t.id)
    expect(ids).toHaveLength(5)
    expect(ids.slice(0, 4).some((id) => raw.tasks.some((t) => t.id === id))).toBe(false)
    expect(ids[4]).toBe('fine-1')
    expect(migrateLegacy([{ id: 'a/b', todo: 'Old' }])!.tasks[0].id).not.toContain('/')
  })
})
