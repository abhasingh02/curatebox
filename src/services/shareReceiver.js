import { registerPlugin } from '@capacitor/core'

const ShareReceiver = registerPlugin('ShareReceiver')
let pendingFiles = []

export function getShareReceiver() {
  return ShareReceiver
}

export function setPendingSharedFiles(files) {
  pendingFiles = files
}

export function consumePendingSharedFiles() {
  const files = pendingFiles
  pendingFiles = []
  return files
}

export async function consumePwaSharedPayload(id) {
  const database = await new Promise((resolve, reject) => {
    const request = indexedDB.open('curatebox-share-target', 1)
    request.onupgradeneeded = () => {
      request.result.createObjectStore('shares', { keyPath: 'id' })
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })

  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction('shares', 'readwrite')
      const store = transaction.objectStore('shares')
      const request = store.get(id)
      let payload = null
      request.onsuccess = () => {
        payload = request.result || null
        if (payload) store.delete(id)
      }
      request.onerror = () => reject(request.error)
      transaction.oncomplete = () => resolve(payload)
      transaction.onerror = () => reject(transaction.error)
      transaction.onabort = () => reject(transaction.error)
    })
  } finally {
    database.close()
  }
}
