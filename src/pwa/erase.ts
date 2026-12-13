import { BACKGROUND_TAG } from './hint'

interface PeriodicSyncLike {
  periodicSync?: { unregister(tag: string): Promise<void> }
}

/** Deletes every Cache Storage entry for this origin. The app only ever caches static files. */
export async function clearAppCaches(): Promise<void> {
  if (typeof caches === 'undefined') return
  const keys = await caches.keys()
  await Promise.all(keys.map((key) => caches.delete(key)))
}

/**
 * Unregisters the offline worker and any periodic background check. The app registers it again
 * on the next load, so the app still loads (online) and remains installable afterwards.
 */
export async function unregisterServiceWorkers(): Promise<void> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return
  const registrations = await navigator.serviceWorker.getRegistrations()
  await Promise.all(
    registrations.map(async (registration) => {
      try {
        await (registration as ServiceWorkerRegistration & PeriodicSyncLike).periodicSync?.unregister(BACKGROUND_TAG)
      } catch {
        /* not registered */
      }
      await registration.unregister()
    }),
  )
}
