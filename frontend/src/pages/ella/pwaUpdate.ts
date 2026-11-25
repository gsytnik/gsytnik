let registration: ServiceWorkerRegistration | undefined

export function setPwaRegistration(next: ServiceWorkerRegistration | undefined) {
  registration = next
}

export function checkForPwaUpdate() {
  void registration?.update()
}

function waitForWorkerState(
  worker: ServiceWorker,
  timeoutMs: number,
): Promise<void> {
  if (worker.state === 'installed' || worker.state === 'activated' || worker.state === 'redundant') {
    return Promise.resolve()
  }
  return new Promise((resolve) => {
    const onStateChange = () => {
      if (
        worker.state === 'installed' ||
        worker.state === 'activated' ||
        worker.state === 'redundant'
      ) {
        worker.removeEventListener('statechange', onStateChange)
        window.clearTimeout(timeoutId)
        resolve()
      }
    }
    const timeoutId = window.setTimeout(() => {
      worker.removeEventListener('statechange', onStateChange)
      resolve()
    }, timeoutMs)
    worker.addEventListener('statechange', onStateChange)
  })
}

/** Returns false when a newer service worker is waiting — caller should not start a session. */
export async function ensurePwaFresh(): Promise<boolean> {
  if (!registration) return true
  try {
    await registration.update()
  } catch {
    return true
  }
  const installing = registration.installing
  if (installing) {
    await waitForWorkerState(installing, 5000)
  }
  return !registration.waiting
}
