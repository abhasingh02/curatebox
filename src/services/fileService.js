import { Filesystem, Directory } from '@capacitor/filesystem'
import { Camera, CameraResultType } from '@capacitor/camera'

export async function pickImage() {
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
  const baseName = (name || '').toString().replace(/.*[\\/]/, '')
  const safeBase = sanitizeFileName(baseName)
  const folderName = `cb-${safeBase}_${Date.now()}`

  try {
    await Filesystem.mkdir({ path: folderName, directory: Directory.Data, recursive: true })
  } catch (err) {
    console.warn(
      'Could not create folder, it may already exist or mkdir is not supported on this platform:',
      err,
    )
    // ignore if folder exists or mkdir not supported on platform
  }

  const filePath = `${folderName}/${safeBase}`

  await Filesystem.writeFile({
    path: filePath,
    data: base64,
    directory: Directory.Data,
  })

  return filePath
}

export async function readPrivateFile(name) {
  const file = await Filesystem.readFile({
    path: name,
    directory: Directory.Data,
  })

  return file.data
}

export async function removePrivateFile(name) {
  // Prevent accidental deletion of non-app files: only allow paths under cb- folders
  const allowed = /(^|\/)cb-/i
  if (!allowed.test(name)) {
    throw new Error('Refusing to delete files outside of cb- folders')
  }

  await Filesystem.deleteFile({
    path: name,
    directory: Directory.Data,
  })
}

function getFolderFromPath(path) {
  const parts = path.split('/').filter(Boolean)
  if (parts.length <= 1) return ''
  parts.pop()
  return parts.join('/')
}

export async function listPrivateFiles() {
  // List data directory, then find cb- folders and list their files
  const result = []

  try {
    const root = await Filesystem.readdir({ path: '/', directory: Directory.Data })
    const folders = root.files ? root.files : root

    for (const entry of folders) {
      const name = entry.name || entry
      if (!/^cb-/i.test(name)) continue

      try {
        const sub = await Filesystem.readdir({ path: name, directory: Directory.Data })
        const subfiles = sub.files || sub
        for (const f of subfiles) {
          const fname = f.name || f
          const fullPath = `${name}/${fname}`
          // try to get stat (size/date) if available
          let stat = null
          try {
            stat = await Filesystem.stat({ path: fullPath, directory: Directory.Data })
          } catch (e) {
            stat = null
            console.warn(`Could not stat file ${fullPath}, skipping stat:`, e)
          }
          result.push({ path: fullPath, folder: name, name: fname, stat })
        }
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
  // delete the file then remove the parent folder if empty
  const allowed = /(^|\/)cb-/i
  if (!allowed.test(name)) {
    throw new Error('Refusing to delete files outside of cb- folders')
  }

  try {
    await Filesystem.deleteFile({ path: name, directory: Directory.Data })
  } catch (err) {
    // if file missing, continue to attempt cleanup
    console.warn(`Could not delete file ${name}, continuing to cleanup:`, err)
  }

  const folder = getFolderFromPath(name)
  if (!folder) return

  try {
    const listing = await Filesystem.readdir({ path: folder, directory: Directory.Data })
    const files = listing.files || listing
    if (!files || files.length === 0) {
      try {
        await Filesystem.rmdir({ path: folder, directory: Directory.Data, recursive: false })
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
