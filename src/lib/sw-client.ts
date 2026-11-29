/** Register the app-shell worker and reload once when a new version takes control. */

const RELOAD_MESSAGE = 'FORMCOACH_RELOAD'

export function registerAppServiceWorker(): void {
  if (!import.meta.env.PROD) return
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return

  window.addEventListener('load', () => {
    void boot(`${import.meta.env.BASE_URL}sw.js`)
  })
}

export async function bootServiceWorker(scriptUrl: string): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null

  const registration = await navigator.serviceWorker.register(scriptUrl)
  listenForUpdates(registration)
  return registration
}

export function listenForUpdates(registration: ServiceWorkerRegistration): void {
  let hadController = Boolean(navigator.serviceWorker.controller)
  let refreshing = false

  const reloadOnce = () => {
    if (refreshing) return
    refreshing = true
    window.location.reload()
  }

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) {
      hadController = true
      return
    }
    reloadOnce()
  })

  navigator.serviceWorker.addEventListener('message', (event: MessageEvent) => {
    if (event.data && event.data.type === RELOAD_MESSAGE) reloadOnce()
  })

  const wake = (worker: ServiceWorker) => {
    worker.postMessage({ type: 'SKIP_WAITING' })
  }

  if (registration.waiting) wake(registration.waiting)
  registration.addEventListener('updatefound', () => {
    const worker = registration.installing
    if (!worker) return
    worker.addEventListener('statechange', () => {
      if (worker.state === 'installed' && navigator.serviceWorker.controller) wake(worker)
    })
  })

  void registration.update()
}

async function boot(scriptUrl: string): Promise<void> {
  try {
    const registration = await bootServiceWorker(scriptUrl)
    if (!registration) return
    window.setInterval(() => {
      void registration.update()
    }, 5 * 60 * 1000)
  } catch {
    // App is usable without the worker.
  }
}
