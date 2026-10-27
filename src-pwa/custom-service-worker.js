import { clientsClaim } from 'workbox-core'
import {
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
  precacheAndRoute,
} from 'workbox-precaching'
import { NavigationRoute, registerRoute } from 'workbox-routing'

self.skipWaiting()
clientsClaim()
precacheAndRoute(self.__WB_MANIFEST)
cleanupOutdatedCaches()

if (process.env.PROD) {
  registerRoute(
    new NavigationRoute(createHandlerBoundToURL(process.env.PWA_FALLBACK_HTML), {
      denylist: [
        new RegExp(process.env.PWA_SERVICE_WORKER_REGEX),
        /workbox-(.)*\.js$/,
        /\/share-target\/?$/,
      ],
    }),
  )
}

const SHARE_DB_NAME = 'curatebox-share-target'
const SHARE_STORE_NAME = 'shares'

function openShareDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(SHARE_DB_NAME, 1)
    request.onupgradeneeded = () => {
      request.result.createObjectStore(SHARE_STORE_NAME, { keyPath: 'id' })
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function saveShareTarget(formData) {
  const id = crypto.randomUUID()
  const share = {
    id,
    title: formData.get('title') || '',
    text: formData.get('text') || '',
    url: formData.get('url') || '',
    files: formData
      .getAll('files')
      .filter((entry) => entry instanceof File && entry.size > 0)
      .map((file) => ({ name: file.name, type: file.type, blob: file })),
  }

  const database = await openShareDatabase()
  await new Promise((resolve, reject) => {
    const transaction = database.transaction(SHARE_STORE_NAME, 'readwrite')
    transaction.objectStore(SHARE_STORE_NAME).put(share)
    transaction.oncomplete = resolve
    transaction.onerror = () => reject(transaction.error)
    transaction.onabort = () => reject(transaction.error)
  })
  database.close()

  return id
}

self.addEventListener('fetch', (event) => {
  const requestUrl = new URL(event.request.url)
  const shareTargetPath = new URL('share-target', self.registration.scope).pathname
  if (event.request.method !== 'POST' || requestUrl.pathname !== shareTargetPath) return

  event.respondWith(
    (async () => {
      try {
        const formData = await event.request.formData()
        const id = await saveShareTarget(formData)
        return Response.redirect(
          new URL(`?share-target=${encodeURIComponent(id)}`, self.registration.scope),
          303,
        )
      } catch {
        return new Response('Could not receive the shared content.', {
          status: 500,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        })
      }
    })(),
  )
})
