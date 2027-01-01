import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  writeBatch,
  type DocumentData,
  type WriteBatch,
} from 'firebase/firestore'
import { ROOT, getFirebase } from './firebase'
import { keepListening, type LiveListener } from './listener'
import {
  diffMeta,
  diffTasks,
  mergeRemote,
  metaFromDoc,
  metaSig,
  tasksSig,
  type MetaState,
  type SyncedMap,
} from './sync'
import type { Task, TaskList } from './types'

export type SyncStatus = 'syncing' | 'synced' | 'offline' | 'error'

export interface CloudHandlers {
  getTasks: () => Task[]
  getMeta: () => MetaState
  applyTasks: (tasks: Task[]) => void
  applyMeta: (lists: TaskList[], sort: MetaState['sort']) => void
  onStatus: (s: SyncStatus) => void
  onError: (message: string) => void
}

export interface CloudSync {
  /** Call whenever local tasks, lists or sort changed. Writes are debounced. */
  notify: () => void
  stop: () => void
}

interface PendingWrite {
  key: string
  /** Identifies the content, to notice when a refused item has changed. */
  sig: string
  stage: (batch: WriteBatch) => void
  assumeSaved: () => void
  undoAssumption: () => void
}

const DEBOUNCE_MS = 500
const BATCH_LIMIT = 400

const userPath = (uid: string) => [...ROOT, 'users', uid] as const

export function startCloudSync(uid: string, h: CloudHandlers): CloudSync {
  const { db } = getFirebase()
  const tasksCol = collection(db, ...userPath(uid), 'tasks') // apps/tasktango/users/{uid}/tasks
  const metaRef = doc(db, ...userPath(uid), 'meta', 'state') // apps/tasktango/users/{uid}/meta/state

  const synced: SyncedMap = new Map()
  /** Writes the server refused, by key. They are not sent again until they change. */
  const refused = new Map<string, string>()
  let syncedMeta: string | null = null
  let tasksReady = false
  let metaReady = false
  let inflight = 0
  let pendingWrites = false
  let writeFailed = false
  let oneByOne = false
  let stopped = false
  let timer: ReturnType<typeof setTimeout> | undefined
  let retryMs = 3000

  const dirty = () => {
    const plan = diffTasks(h.getTasks(), synced, 0)
    return plan.upserts.length > 0 || plan.deletes.length > 0 || diffMeta(h.getMeta(), syncedMeta) !== null
  }

  const emit = () => {
    if (stopped) return
    if (typeof navigator !== 'undefined' && !navigator.onLine) return h.onStatus('offline')
    if (writeFailed || refused.size > 0 || tasksListener.isDown() || metaListener.isDown()) return h.onStatus('error')
    if (!tasksReady || !metaReady || inflight > 0 || pendingWrites || dirty()) return h.onStatus('syncing')
    h.onStatus('synced')
  }

  const schedule = (ms = DEBOUNCE_MS) => {
    if (stopped) return
    clearTimeout(timer)
    timer = setTimeout(flush, ms)
  }

  /** Everything that differs from the server, as separate writes. */
  function pendingChanges(): PendingWrite[] {
    const plan = diffTasks(h.getTasks(), synced, Date.now())
    const writes: PendingWrite[] = plan.upserts.map((u) => {
      const prev = synced.get(u.id)
      return {
        key: `task:${u.id}`,
        // Without the position, which is worked out again on every attempt.
        sig: JSON.stringify({ ...u.doc, order: 0, updatedAt: 0 }),
        stage: (batch) => batch.set(doc(tasksCol, u.id), u.doc as unknown as DocumentData),
        assumeSaved: () => synced.set(u.id, { sig: u.sig, order: u.doc.order, updatedAt: u.doc.updatedAt }),
        undoAssumption: () => (prev ? synced.set(u.id, prev) : synced.delete(u.id)),
      }
    })
    for (const id of plan.deletes) {
      const prev = synced.get(id)
      writes.push({
        key: `task:${id}`,
        sig: 'deleted',
        stage: (batch) => batch.delete(doc(tasksCol, id)),
        assumeSaved: () => synced.delete(id),
        undoAssumption: () => prev && synced.set(id, prev),
      })
    }
    const meta = h.getMeta()
    const metaWrite = diffMeta(meta, syncedMeta)
    if (metaWrite) {
      const prev = syncedMeta
      const sig = metaSig(meta)
      writes.push({
        key: 'meta',
        sig,
        stage: (batch) => batch.set(metaRef, { ...metaWrite, updatedAt: Date.now() }),
        assumeSaved: () => (syncedMeta = sig),
        undoAssumption: () => (syncedMeta = prev),
      })
    }
    return writes
  }

  function flush() {
    if (stopped || !tasksReady || !metaReady) return
    const changes = pendingChanges()
    // A refused item that has since been edited or undone gets a fresh chance.
    for (const [key, sig] of refused) {
      if (!changes.some((w) => w.key === key && w.sig === sig)) refused.delete(key)
    }
    const writes = changes.filter((w) => !refused.has(w.key))
    const size = oneByOne ? 1 : BATCH_LIMIT
    oneByOne = false
    writeFailed = false
    for (let i = 0; i < writes.length; i += size) commit(writes.slice(i, i + size))
    emit()
  }

  function commit(writes: PendingWrite[]) {
    const batch = writeBatch(db)
    for (const w of writes) {
      w.stage(batch)
      // Local bookkeeping is optimistic: the SDK queues the writes (also while offline).
      w.assumeSaved()
    }
    inflight++
    batch
      .commit()
      .then(() => {
        inflight--
        retryMs = 3000
        emit()
      })
      .catch((err: unknown) => {
        inflight--
        for (const w of writes) w.undoAssumption()
        if ((err as { code?: string }).code !== 'permission-denied') {
          writeFailed = true
          h.onError('Could not sync your changes. Retrying shortly.')
          schedule(retryMs)
          retryMs = Math.min(retryMs * 2, 30_000)
        } else if (writes.length > 1) {
          // One refused item rejects its whole batch: send them separately so the rest are saved.
          oneByOne = true
          schedule(0)
        } else {
          refused.set(writes[0].key, writes[0].sig)
          h.onError('The cloud refused one of your changes. It is only on this device for now.')
          schedule()
        }
        emit()
      })
  }

  const tasksListener: LiveListener = keepListening(
    (up, down) =>
      onSnapshot(
        tasksCol,
        { includeMetadataChanges: true },
        (snap) => {
          if (!snap.metadata.fromCache) up()
          const remote = snap.docs.map((d) => ({ id: d.id, data: d.data() as Record<string, unknown> }))
          const res = mergeRemote(h.getTasks(), synced, remote)
          synced.clear()
          res.synced.forEach((v, k) => synced.set(k, v))
          tasksReady = true
          pendingWrites = snap.metadata.hasPendingWrites
          if (tasksSig(res.tasks) !== tasksSig(h.getTasks())) h.applyTasks(res.tasks)
          if (dirty()) schedule()
          emit()
        },
        down,
      ),
    () => {
      h.onError('Could not load your tasks from the cloud. Trying again shortly.')
      emit()
    },
  )
  const metaListener: LiveListener = keepListening(
    (up, down) =>
      onSnapshot(
        metaRef,
        { includeMetadataChanges: true },
        (snap) => {
          if (!snap.metadata.fromCache) up()
          const local = h.getMeta()
          const wasDirty = metaSig(local) !== syncedMeta
          if (snap.exists()) {
            const remote = metaFromDoc(snap.data() as Record<string, unknown>)
            const remoteSig = metaSig(remote)
            if (!wasDirty && remoteSig !== metaSig(local)) h.applyMeta(remote.lists, remote.sort)
            syncedMeta = remoteSig
          } else {
            syncedMeta = null
          }
          metaReady = true
          if (dirty()) schedule()
          emit()
        },
        down,
      ),
    emit,
  )

  const onNet = () => {
    if (navigator.onLine) {
      refused.clear()
      tasksListener.retryNow()
      metaListener.retryNow()
      schedule(200)
    }
    emit()
  }
  window.addEventListener('online', onNet)
  window.addEventListener('offline', onNet)
  emit()

  return {
    notify: () => schedule(),
    stop: () => {
      stopped = true
      clearTimeout(timer)
      tasksListener.stop()
      metaListener.stop()
      window.removeEventListener('online', onNet)
      window.removeEventListener('offline', onNet)
    },
  }
}

/** Permanently deletes every task and the meta document of this user (nothing else). */
export async function deleteAllCloudData(uid: string): Promise<number> {
  const { db } = getFirebase()
  const snap = await getDocs(collection(db, ...userPath(uid), 'tasks'))
  let n = 0
  for (let i = 0; i < snap.docs.length; i += BATCH_LIMIT) {
    const b = writeBatch(db)
    snap.docs.slice(i, i + BATCH_LIMIT).forEach((d) => {
      b.delete(d.ref)
      n++
    })
    await b.commit()
  }
  const b = writeBatch(db)
  b.delete(doc(db, ...userPath(uid), 'meta', 'state'))
  await b.commit()
  return n
}
