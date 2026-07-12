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

export async function savePrivateFile(name, base64) {
  await Filesystem.writeFile({
    path: name,
    data: base64,
    directory: Directory.Data,
  })

  return name
}

export async function readPrivateFile(name) {
  const file = await Filesystem.readFile({
    path: name,
    directory: Directory.Data,
  })

  return file.data
}

export async function removePrivateFile(name) {
  await Filesystem.deleteFile({
    path: name,
    directory: Directory.Data,
  })
}
