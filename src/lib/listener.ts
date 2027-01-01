export interface LiveListener {
  /** True from an error until the server answers again. */
  isDown: () => boolean
  /** Reopens a failed listener now instead of waiting for the next attempt. */
  retryNow: () => void
  stop: () => void
}

export const FIRST_RETRY_MS = 3000
export const MAX_RETRY_MS = 60_000

/**
 * Firestore ends a listener for good after an error. This reopens it with growing pauses.
 * `open` must call `up` when the server has answered and `down` when the listener failed.
 */
export function keepListening(
  open: (up: () => void, down: () => void) => () => void,
  onDown: () => void,
): LiveListener {
  let failed = false
  let stopped = false
  let delay = FIRST_RETRY_MS
  let timer: ReturnType<typeof setTimeout> | undefined
  let close = () => {}

  const start = () => {
    timer = undefined
    close = open(
      () => {
        failed = false
        delay = FIRST_RETRY_MS
      },
      () => {
        if (stopped) return
        failed = true
        clearTimeout(timer)
        timer = setTimeout(start, delay)
        delay = Math.min(delay * 2, MAX_RETRY_MS)
        onDown()
      },
    )
  }
  start()

  return {
    isDown: () => failed,
    retryNow: () => {
      if (timer === undefined) return
      clearTimeout(timer)
      start()
    },
    stop: () => {
      stopped = true
      clearTimeout(timer)
      close()
    },
  }
}
