import { Filesystem, Directory } from '@capacitor/filesystem'
import { Camera, CameraResultType } from '@capacitor/camera'
import { Capacitor, registerPlugin } from '@capacitor/core'
import { pauseSessionClock } from 'src/services/sessionService'

const FolderOpener = registerPlugin('FolderOpener')

const STORAGE_FOLDER = 'jbneotech/curatebox'
const LEGACY_FOLDER_PATTERN = /(^|\/)cb-/i
const STORAGE_DIRECTORY = Directory.Documents
const LEGACY_DIRECTORY = Directory.Data

async function ensureStoragePermission() {
  if (Capacitor.getPlatform() !== 'android') return

  const permissions = await Filesystem.checkPermissions()
  if (permissions.publicStorage !== 'granted') {
    await Filesystem.requestPermissions()
  }
}

export async function pickImage() {
  pauseSessionClock()
  const photo = await Camera.getPhoto({
    quality: 90,
    resultType: CameraResultType.Base64,
  })

  return {
    base64: photo.base64String,
    mimeType: 'image/jpeg',
    fileName: `${Date.now()}.jpg`,
  }
}

function sanitizeFileName(name) {
  return name.replace(/[^a-z0-9._-]/gi, '_')
}

export async function savePrivateFile(name, base64) {
  await ensureStoragePermission()

  const baseName = (name || '').toString().replace(/.*[\\/]/, '')
  const safeBase = sanitizeFileName(baseName) || 'file'
  const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}-${safeBase}`

  try {
    await Filesystem.mkdir({ path: STORAGE_FOLDER, directory: STORAGE_DIRECTORY, recursive: true })
  } catch (err) {
    console.warn(
      'Could not create folder, it may already exist or mkdir is not supported on this platform:',
      err,
    )
    // ignore if folder exists or mkdir not supported on platform
  }

  const filePath = `${STORAGE_FOLDER}/${fileName}`

  await Filesystem.writeFile({
    path: filePath,
    data: base64,
    directory: STORAGE_DIRECTORY,
  })

  return filePath
}

export async function readPrivateFile(name) {
  let file

  try {
    file = await Filesystem.readFile({ path: name, directory: STORAGE_DIRECTORY })
  } catch {
    file = await Filesystem.readFile({ path: name, directory: LEGACY_DIRECTORY })
  }

  return file.data
}

export async function openPrivateFolder() {
  await ensureStoragePermission()

  let folderExists = false
  try {
    await Filesystem.stat({ path: STORAGE_FOLDER, directory: STORAGE_DIRECTORY })
    console.log('folder exists')
    folderExists = true
  } catch (err) {
    console.warn('Could not stat shared storage folder, attempting to create:', err)
    folderExists = false
  }

  if (!folderExists) {
    try {
      await Filesystem.mkdir({
        path: STORAGE_FOLDER,
        directory: STORAGE_DIRECTORY,
        recursive: true,
      })
    } catch (err) {
      // Another process may have created the folder after the existence check.
      console.warn('Could not create shared storage folder, continuing:', err)
    }
  }

  const result = await Filesystem.getUri({
    path: STORAGE_FOLDER,
    directory: STORAGE_DIRECTORY,
  })
  console.log('getUri result:', result)
  if (!result?.uri) {
    throw new Error('The shared storage folder could not be opened on this platform.')
  }

  if (!Capacitor.isNativePlatform()) {
    throw new Error('Opening a device folder is only available in the mobile app.')
  }

  pauseSessionClock()
  await FolderOpener.openFolder()
}

export async function removePrivateFile(name) {
  if (!isPrivateFilePath(name)) {
    throw new Error('Refusing to delete files outside of app storage')
  }

  try {
    await Filesystem.deleteFile({ path: name, directory: STORAGE_DIRECTORY })
  } catch {
    await Filesystem.deleteFile({ path: name, directory: LEGACY_DIRECTORY })
  }
}

function getFolderFromPath(path) {
  const parts = path.split('/').filter(Boolean)
  if (parts.length <= 1) return ''
  parts.pop()
  return parts.join('/')
}

export function isPrivateFilePath(path) {
  if (!path || path.includes('..') || path.startsWith('/') || path.endsWith('/')) return false

  return (
    path === STORAGE_FOLDER ||
    path.startsWith(`${STORAGE_FOLDER}/`) ||
    LEGACY_FOLDER_PATTERN.test(path)
  )
}

async function listFolderFiles(folder, directory) {
  const result = []
  const sub = await Filesystem.readdir({ path: folder, directory })
  const subfiles = sub.files || sub

  for (const f of subfiles) {
    const fname = f.name || f
    const fullPath = `${folder}/${fname}`
    let stat = null
    try {
      stat = await Filesystem.stat({ path: fullPath, directory })
    } catch (e) {
      console.warn(`Could not stat file ${fullPath}, skipping stat:`, e)
    }
    result.push({ path: fullPath, folder, name: fname, stat })
  }

  return result
}

export async function listPrivateFiles() {
  const result = []

  try {
    try {
      result.push(...(await listFolderFiles(STORAGE_FOLDER, STORAGE_DIRECTORY)))
    } catch (e) {
      console.warn(`Could not read folder ${STORAGE_FOLDER}, skipping:`, e)
    }

    const root = await Filesystem.readdir({ path: '/', directory: LEGACY_DIRECTORY })
    const folders = root.files ? root.files : root

    for (const entry of folders) {
      const name = entry.name || entry
      if (!/^cb-/i.test(name)) continue

      try {
        result.push(...(await listFolderFiles(name, LEGACY_DIRECTORY)))
      } catch (e) {
        console.warn(`Could not read folder ${name}, skipping:`, e)
        // skip folders we can't read
      }
    }
  } catch (e) {
    // fallback: try reading root as array
    console.warn('Could not read root directory, trying fallback:', e)
  }

  return result
}

export async function removePrivateFileAndCleanup(name) {
  if (!isPrivateFilePath(name)) {
    throw new Error('Refusing to delete files outside of app storage')
  }

  try {
    try {
      await Filesystem.deleteFile({ path: name, directory: STORAGE_DIRECTORY })
    } catch {
      await Filesystem.deleteFile({ path: name, directory: LEGACY_DIRECTORY })
    }
  } catch (err) {
    // if file missing, continue to attempt cleanup
    console.warn(`Could not delete file ${name}, continuing to cleanup:`, err)
  }

  const folder = getFolderFromPath(name)
  if (!folder || folder === STORAGE_FOLDER) return

  try {
    const listing = await Filesystem.readdir({ path: folder, directory: LEGACY_DIRECTORY })
    const files = listing.files || listing
    if (!files || files.length === 0) {
      try {
        await Filesystem.rmdir({ path: folder, directory: LEGACY_DIRECTORY, recursive: false })
      } catch (e) {
        // ignore if not supported or not empty
        console.warn(`Could not remove folder ${folder}, ignoring:`, e)
      }
    }
  } catch (e) {
    // ignore
    console.warn(`Could not read folder ${folder} for cleanup, ignoring:`, e)
  }
}
