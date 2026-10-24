<template>
  <q-page padding>
    <q-form @submit.prevent="add" class="q-gutter-md">
      <q-card>
        <q-card-section>
          <div class="text-h6 q-mb-md">Upload file</div>

          <q-select
            v-model="category"
            label="Category"
            :options="categories"
            emit-value
            map-options
            dense
            outlined
          />

          <q-file
            v-model="file"
            label="Choose file"
            outlined
            use-chips
            counter
            accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt"
          />

          <div class="q-mt-md">
            <q-btn color="primary" label="Upload" type="submit" :loading="saving" />
          </div>
        </q-card-section>
      </q-card>
    </q-form>
  </q-page>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { useQuasar } from 'quasar'

import { pickImage, savePrivateFile } from 'src/services/fileService'
import { saveImage } from 'src/db/vaultDB'
import { getAssignableCategoryOptions } from 'src/services/categoryService'

const router = useRouter()
const $q = useQuasar()
const saving = ref(false)
const file = ref(null)
const category = ref('')
const categories = ref([])

function getMimeTypeFromFile(file) {
  if (file?.type && file.type !== 'application/octet-stream') {
    return file.type
  }

  const extension = file?.name?.split('.').pop()?.toLowerCase()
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
    case 'ppt':
      return 'application/vnd.ms-powerpoint'
    case 'pptx':
      return 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
    case 'txt':
      return 'text/plain'
    case 'html':
    case 'htm':
      return 'text/html'
    case 'csv':
      return 'text/csv'
    case 'png':
      return 'image/png'
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg'
    case 'gif':
      return 'image/gif'
    default:
      return 'application/octet-stream'
  }
}

async function loadCategories() {
  categories.value = await getAssignableCategoryOptions()
}

function onCategoriesUpdated() {
  void loadCategories()
}

onMounted(() => {
  void loadCategories()
  window.addEventListener('categories-updated', onCategoriesUpdated)
})

onBeforeUnmount(() => {
  window.removeEventListener('categories-updated', onCategoriesUpdated)
})

async function add() {
  saving.value = true

  try {
    let fileData = null
    let fileName = ''
    let mimeType = ''
    const selectedInput = file.value
    const selectedFile = Array.isArray(selectedInput) ? selectedInput[0] : selectedInput

    if (selectedFile) {
      const reader = new FileReader()

      fileData = await new Promise((resolve, reject) => {
        reader.onload = () => resolve(reader.result?.toString().split(',')[1])
        reader.onerror = reject
        reader.readAsDataURL(selectedFile)
      })

      fileName = selectedFile.name
      mimeType = getMimeTypeFromFile(selectedFile)
    } else {
      const photo = await pickImage()
      if (!photo?.base64) {
        throw new Error('No file selected')
      }
      fileData = photo.base64
      fileName = photo.fileName
      mimeType = photo.mimeType
    }

    const id = Date.now()
    const storagePath = await savePrivateFile(fileName, fileData)

    await saveImage({
      id,
      file: storagePath,
      name: fileName,
      mimeType,
      category: category.value || '',
      date: new Date().toISOString(),
      starred: false,
    })

    $q.notify({ type: 'positive', message: 'File uploaded' })
    router.replace('/gallery')
  } catch (err) {
    $q.notify({ type: 'negative', message: err.message || 'Could not upload file' })
  } finally {
    saving.value = false
  }
}
</script>
