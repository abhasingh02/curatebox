import { openDB } from 'idb'

export const dbPromise = openDB('vault-db', 1, {
  upgrade(db) {
    db.createObjectStore('images', {
      keyPath: 'id',
    })

    db.createObjectStore('user', {
      keyPath: 'key',
    })
  },
})

export async function getUserSetting(key) {
  const db = await dbPromise
  const record = await db.get('user', key)
  return record?.value ?? null
}

export async function setUserSetting(key, value) {
  const db = await dbPromise
  return db.put('user', { key, value })
}

export async function saveImage(data) {
  const db = await dbPromise
  return db.put('images', data)
}

export async function getImage(id) {
  const db = await dbPromise
  return db.get('images', id)
}

export async function getImages() {
  const db = await dbPromise
  return db.getAll('images')
}

export async function deleteImage(id) {
  const db = await dbPromise
  return db.delete('images', id)
}
