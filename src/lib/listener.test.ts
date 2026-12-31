import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FIRST_RETRY_MS, MAX_RETRY_MS, keepListening } from './listener'

function setup() {
  const calls: { up: () => void; down: () => void }[] = []
  const close = vi.fn()
  const onDown = vi.fn()
  const listener = keepListening((up, down) => {
    calls.push({ up, down })
    return close
  }, onDown)
  return { calls, close, onDown, listener, last: () => calls[calls.length - 1] }
}

describe('keepListening', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())

  it('reopens after an error and recovers', () => {
    const t = setup()
    t.last().down()
    expect(t.listener.isDown()).toBe(true)
    expect(t.onDown).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(FIRST_RETRY_MS)
    expect(t.calls).toHaveLength(2)
    expect(t.listener.isDown()).toBe(true)
    t.last().up()
    expect(t.listener.isDown()).toBe(false)
  })

  it('waits longer after each failure, up to a maximum, and starts over once it works', () => {
    const t = setup()
    t.last().down()
    vi.advanceTimersByTime(FIRST_RETRY_MS)
    t.last().down()
    vi.advanceTimersByTime(FIRST_RETRY_MS)
    expect(t.calls).toHaveLength(2)
    vi.advanceTimersByTime(FIRST_RETRY_MS)
    expect(t.calls).toHaveLength(3)
    for (let i = 0; i < 10; i++) {
      t.last().down()
      vi.advanceTimersByTime(MAX_RETRY_MS)
    }
    expect(t.calls).toHaveLength(13)
    t.last().up()
    t.last().down()
    vi.advanceTimersByTime(FIRST_RETRY_MS)
    expect(t.calls).toHaveLength(14)
  })

  it('can retry at once, but leaves a working listener alone', () => {
    const t = setup()
    t.listener.retryNow()
    expect(t.calls).toHaveLength(1)
    t.last().down()
    t.listener.retryNow()
    expect(t.calls).toHaveLength(2)
    vi.advanceTimersByTime(MAX_RETRY_MS)
    expect(t.calls).toHaveLength(2)
  })

  it('never reopens after being stopped', () => {
    const t = setup()
    t.last().down()
    t.listener.stop()
    t.last().down()
    vi.advanceTimersByTime(MAX_RETRY_MS)
    expect(t.calls).toHaveLength(1)
    expect(t.close).toHaveBeenCalled()
  })
})
