import { readFileSync } from 'node:fs'
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { collection, getDocs, setLogLevel, type Firestore } from 'firebase/firestore'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { startCloudSync, type CloudSync, type SyncStatus } from '@/lib/cloud'
import { MAX_SUBTASKS } from '@/lib/limits'
import type { MetaState } from '@/lib/sync'
import { DEFAULT_LISTS, type Task } from '@/lib/types'

const firebase = vi.hoisted(() => ({ db: null as unknown }))
vi.mock('@/lib/firebase', () => ({ ROOT: ['apps', 'tasktango'], getFirebase: () => firebase }))

const RULES = readFileSync('firestore.rules', 'utf8')
const CLOSED = "rules_version = '2'; service cloud.firestore { match /{path=**} { allow read, write: if false; } }"
const useRules = (rules: string) => initializeTestEnvironment({ projectId: 'demo-tasktango', firestore: { rules } })

let env: RulesTestEnvironment
let sync: CloudSync | undefined
let tasks: Task[]
let status: SyncStatus | undefined
let onError: ReturnType<typeof vi.fn<(message: string) => void>>

const task = (id: string, subtasks = 0): Task => ({
  id,
  title: `Task ${id}`,
  notes: '',
  priority: 'medium',
  due: null,
  time: null,
  listId: 'personal',
  tags: [],
  subtasks: Array.from({ length: subtasks }, (_, i) => ({ id: `${i}`, title: `Step ${i}`, done: false })),
  completed: false,
  completedAt: null,
  createdAt: 1,
})

function start() {
  const meta: MetaState = { lists: DEFAULT_LISTS, sort: 'manual' }
  sync = startCloudSync('mia', {
    getTasks: () => tasks,
    getMeta: () => meta,
    applyTasks: (next) => (tasks = next),
    applyMeta: () => {},
    onStatus: (s) => (status = s),
    onError,
  })
}
const savedIds = async () => {
  const snap = await getDocs(collection(firebase.db as Firestore, 'apps/tasktango/users/mia/tasks'))
  return snap.docs.filter((d) => !d.metadata.hasPendingWrites).map((d) => d.id).sort()
}
const until = (check: () => void | Promise<void>) => vi.waitFor(check, { timeout: 8000, interval: 50 })

beforeEach(async () => {
  setLogLevel('silent')
  vi.stubGlobal('window', new EventTarget())
  vi.stubGlobal('navigator', { onLine: true })
  env = await useRules(RULES)
  await env.clearFirestore()
  firebase.db = env.authenticatedContext('mia').firestore()
  tasks = []
  status = undefined
  onError = vi.fn()
})

afterEach(async () => {
  sync?.stop()
  await env.cleanup()
  vi.unstubAllGlobals()
})

it('saves the other changes when one is refused, keeps the refused one and does not resend it', async () => {
  tasks = [task('a'), task('big', MAX_SUBTASKS + 1), task('c')]
  start()
  await until(async () => {
    expect(await savedIds()).toEqual(['a', 'c'])
    expect(status).toBe('error')
    expect(onError).toHaveBeenCalledTimes(1)
  })
  await new Promise((r) => setTimeout(r, 1500))
  expect(onError).toHaveBeenCalledTimes(1)
  expect(tasks.map((t) => t.id).sort()).toEqual(['a', 'big', 'c'])

  tasks = tasks.map((t) => (t.id === 'big' ? { ...t, subtasks: t.subtasks.slice(1) } : t))
  sync?.notify()
  await until(async () => {
    expect(await savedIds()).toEqual(['a', 'big', 'c'])
    expect(status).toBe('synced')
  })
}, 20_000)

it('recovers without a reload when loading was refused', async () => {
  const closed = await useRules(CLOSED)
  tasks = [task('a')]
  start()
  await until(() => expect(status).toBe('error'))
  expect(onError).toHaveBeenCalled()

  const open = await useRules(RULES)
  await until(async () => {
    expect(status).toBe('synced')
    expect(await savedIds()).toEqual(['a'])
  })
  await Promise.all([closed.cleanup(), open.cleanup()])
}, 25_000)
