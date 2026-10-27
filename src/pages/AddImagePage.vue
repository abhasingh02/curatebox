<template>
  <q-page padding>
    <q-form @submit.prevent="add" class="q-gutter-md">
      <q-card>
        <q-card-section>
          <div class="text-h6 q-mb-md">Save files</div>
          <div class="text-body2 text-grey q-mb-md">
            Add one or more files to your box. Any file type is supported.
          </div>

          <q-select
            v-model="category"
            label="Category"
            :options="categories"
            emit-value
            map-options
            dense
            outlined
            class="q-mb-md"
          />

          <q-file
            v-model="file"
            label="Choose files"
            outlined
            use-chips
            counter
            multiple
            clearable
            class="q-mb-md"
          />

          <q-input
            v-model="collection"
            label="Box / folder name (optional)"
            hint="Files with the same name are grouped together in your gallery."
            outlined
            dense
            class="q-mt-md"
            maxlength="60"
          />

          <div class="q-mt-lg row justify-end q-gutter-sm">
            <q-btn flat label="Cancel" color="primary" to="/gallery" />
            <q-btn color="primary" label="Save files" type="submit" :loading="saving" />
          </div>
        </q-card-section>
      </q-card>
    </q-form>
  </q-page>
</template>

<script setup>
import { ref, toRaw, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useQuasar } from 'quasar'

import { pickImage, savePrivateFile, removePrivateFile } from 'src/services/fileService'
import { getImages, saveImage, deleteImage } from 'src/db/vaultDB'
import { getAssignableCategoryOptions } from 'src/services/categoryService'
import { consumePendingSharedFiles } from 'src/services/shareReceiver'

const router = useRouter()
const route = useRoute()
const $q = useQuasar()
const saving = ref(false)
const file = ref([])
const collection = ref('')
const category = ref('')
const categories = ref([])

function getMimeTypeFromFile(f) {
  if (f?.type && f.type !== 'application/octet-stream') {
    return f.type
  }
  const extension = f?.name?.split('.').pop()?.toLowerCase()
  switch (extension) {
    case 'pdf':
      return 'application/pdf'
    case 'doc':
      return 'application/msword'
    case 'docx':
      return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    case 'xls':
      return 'application/vnd.ms-excel'
    case 'xlsx':
      return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    case 'txt':
      return 'text/plain'
    case 'png':
      return 'image/png'
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg'
    default:
      return 'application/octet-stream'
  }
}

async function loadCategories() {
  categories.value = await getAssignableCategoryOptions()
}

onMounted(() => {
  void loadCategories()
  loadPendingSharedFiles()
})

watch(
  () => route.query.shared,
  () => loadPendingSharedFiles(),
)

function loadPendingSharedFiles() {
  file.value = consumePendingSharedFiles().map((sharedFile) => {
    if (sharedFile instanceof File) return sharedFile
    if (sharedFile.blob instanceof Blob) {
      return new File([sharedFile.blob], sharedFile.name, {
        type: sharedFile.type || sharedFile.mimeType || 'application/octet-stream',
      })
    }

    const binary = atob(sharedFile.base64)
    const bytes = new Uint8Array(binary.length)
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index)
    }
    return new File([bytes], sharedFile.name, {
      type: sharedFile.mimeType || 'application/octet-stream',
    })
  })
}

async function add() {
  const selectedFiles = Array.isArray(file.value) ? file.value : file.value ? [file.value] : []
  saving.value = true

  try {
    const filesToSave = selectedFiles.length
      ? await Promise.all(
          selectedFiles.map(async (selectedFile) => ({
            fileName: selectedFile.name,
            mimeType: getMimeTypeFromFile(selectedFile),
            fileData: await readFileAsBase64(selectedFile),
          })),
        )
      : []

    if (filesToSave.length === 0) {
      const photo = await pickImage()
      if (!photo?.base64) {
        throw new Error('No file selected')
      }
      filesToSave.push({
        fileData: photo.base64,
        fileName: photo.fileName,
        mimeType: photo.mimeType,
      })
    }

    const existingIds = new Set((await getImages()).map((record) => record.id))
    let nextId = Date.now()
    const savedFiles = []

    try {
      for (const fileToSave of filesToSave) {
        while (existingIds.has(nextId)) nextId += 1
        const id = nextId
        existingIds.add(id)
        nextId += 1

        const storagePath = await savePrivateFile(fileToSave.fileName, fileToSave.fileData)
        const record = {
          id,
          type: 'file',
          file: storagePath,
          name: fileToSave.fileName,
          mimeType: fileToSave.mimeType,
          category: category.value || '',
          collection: collection.value.trim(),
          date: new Date().toISOString(),
          starred: false,
        }
        savedFiles.push(record)
      }

      for (const record of savedFiles) {
        await saveImage(toRaw(record))
      }
    } catch (error) {
      await Promise.all(
        savedFiles.map(async (record) => {
          await deleteImage(record.id)
          await removePrivateFile(record.file)
        }),
      )
      throw error
    }

    $q.notify({
      type: 'positive',
      message: `${savedFiles.length} ${savedFiles.length === 1 ? 'file' : 'files'} saved`,
    })
    router.replace('/gallery')
  } catch (err) {
    $q.notify({ type: 'negative', message: err.message || 'Could not save files' })
  } finally {
    saving.value = false
  }
}

function readFileAsBase64(f) {
  const reader = new FileReader()
  return new Promise((resolve, reject) => {
    reader.onload = () => resolve(reader.result?.toString().split(',')[1])
    reader.onerror = () => reject(reader.error || new Error(`Could not read ${f.name}`))
    reader.readAsDataURL(f)
  })
}
</script>
