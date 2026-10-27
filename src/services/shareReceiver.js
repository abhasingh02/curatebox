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
