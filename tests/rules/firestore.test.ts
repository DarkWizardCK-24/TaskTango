import { readFileSync } from 'node:fs'
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { collection, deleteDoc, doc, getDoc, getDocs, setDoc, setLogLevel, type Firestore } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { MAX_LISTS, MAX_SUBTASKS, MAX_TAGS, MAX_TITLE } from '@/lib/limits'

const RULES = readFileSync('firestore.rules', 'utf8')
const MIA = 'apps/tasktango/users/mia'
const TASK = `${MIA}/tasks/t1`
const META = `${MIA}/meta/state`

let env: RulesTestEnvironment
/** Mia owns the data in every test, Leo is another signed-in user and the visitor is signed out. */
let mia: Firestore
let leo: Firestore
let visitor: Firestore

const task = (over = {}) => ({
  title: 'Buy milk',
  notes: '',
  priority: 'medium',
  due: '2026-11-04',
  time: '17:30',
  listId: 'personal',
  tags: [],
  subtasks: [],
  completed: false,
  completedAt: null,
  createdAt: 1,
  order: 1024,
  updatedAt: 1,
  ...over,
})
const meta = (over = {}) => ({ lists: [], sort: 'manual', updatedAt: 1, ...over })
const items = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `${i}` }))

beforeAll(async () => {
  setLogLevel('silent')
  env = await initializeTestEnvironment({ projectId: 'demo-tasktango', firestore: { rules: RULES } })
  mia = env.authenticatedContext('mia').firestore() as unknown as Firestore
  leo = env.authenticatedContext('leo').firestore() as unknown as Firestore
  visitor = env.unauthenticatedContext().firestore() as unknown as Firestore
})

beforeEach(async () => {
  await env.clearFirestore()
  await setDoc(doc(mia, TASK), task())
  await setDoc(doc(mia, META), meta())
})

afterAll(() => env.cleanup())

describe('privacy', () => {
  it('lets owners read, change and delete their own data', async () => {
    await assertSucceeds(getDocs(collection(mia, `${MIA}/tasks`)))
    await assertSucceeds(setDoc(doc(mia, TASK), task({ completed: true, completedAt: 2 })))
    await assertSucceeds(deleteDoc(doc(mia, TASK)))
    await assertSucceeds(getDoc(doc(mia, META)))
    await assertSucceeds(deleteDoc(doc(mia, META)))
  })

  it('keeps everyone else out', async () => {
    for (const db of [leo, visitor]) {
      await assertFails(getDocs(collection(db, `${MIA}/tasks`)))
      await assertFails(getDoc(doc(db, TASK)))
      await assertFails(setDoc(doc(db, TASK), task()))
      await assertFails(deleteDoc(doc(db, TASK)))
      await assertFails(getDoc(doc(db, META)))
      await assertFails(setDoc(doc(db, META), meta()))
      await assertFails(deleteDoc(doc(db, META)))
    }
  })

  it('allows nothing outside the two known places', async () => {
    await assertFails(setDoc(doc(mia, `${MIA}/meta/other`), meta()))
    await assertFails(setDoc(doc(mia, `${MIA}/extra/x`), { a: 1 }))
    await assertFails(getDoc(doc(mia, 'apps/another-app')))
  })
})

describe('task contents', () => {
  it('refuses missing, unknown and wrongly typed fields', async () => {
    const { title: _title, ...untitled } = task()
    void _title
    await assertFails(setDoc(doc(mia, TASK), untitled))
    for (const bad of [
      { extra: 1 }, { title: '' }, { title: 5 }, { priority: 'urgent' }, { due: 'soon' }, { time: '5pm' },
      { completed: 'yes' }, { completedAt: 'now' }, { createdAt: '1' }, { order: null }, { tags: 'home' }, { listId: '' },
    ]) {
      await assertFails(setDoc(doc(mia, TASK), task(bad)))
    }
  })

  it('has the same limits as the app', async () => {
    const save = (over: object) => setDoc(doc(mia, TASK), task(over))
    await assertSucceeds(save({ title: 'x'.repeat(MAX_TITLE), tags: Array(MAX_TAGS).fill('a'), subtasks: items(MAX_SUBTASKS) }))
    await assertFails(save({ title: 'x'.repeat(MAX_TITLE + 1) }))
    await assertFails(save({ tags: Array(MAX_TAGS + 1).fill('a') }))
    await assertFails(save({ subtasks: items(MAX_SUBTASKS + 1) }))
  })
})

describe('lists and sort order', () => {
  it('checks the fields and the number of lists', async () => {
    await assertSucceeds(setDoc(doc(mia, META), meta({ lists: items(MAX_LISTS), sort: 'due' })))
    await assertFails(setDoc(doc(mia, META), meta({ lists: items(MAX_LISTS + 1) })))
    await assertFails(setDoc(doc(mia, META), meta({ sort: 'random' })))
    await assertFails(setDoc(doc(mia, META), meta({ extra: 1 })))
  })
})

it('the fragment for the combined rules matches firestore.rules', () => {
  const lines = (s: string) => s.replace(/\r/g, '').trim()
  expect(lines(RULES)).toContain(lines(readFileSync('firebase/firestore.rules.fragment.txt', 'utf8')))
})
