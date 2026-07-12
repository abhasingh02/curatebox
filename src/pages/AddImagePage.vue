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
            option-value="value"
            option-label="label"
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
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useQuasar } from 'quasar'

import { pickImage, savePrivateFile } from 'src/services/fileService'
import { saveImage } from 'src/db/vaultDB'

const router = useRouter()
const $q = useQuasar()
const saving = ref(false)
const file = ref(null)
const category = ref('All')

const categories = [
  { label: 'All', value: 'All' },
  { label: 'Favorites', value: 'Favorites' },
  { label: 'Receipts', value: 'Receipts' },
  { label: 'Personal', value: 'Personal' },
  { label: 'Travel', value: 'Travel' },
  { label: 'Work', value: 'Work' },
]

async function add() {
  saving.value = true

  try {
    let fileData = null
    let fileName = ''
    let mimeType = ''

    if (file.value && file.value.length > 0) {
      const pickedFile = file.value[0]
      const reader = new FileReader()

      fileData = await new Promise((resolve, reject) => {
        reader.onload = () => resolve(reader.result?.toString().split(',')[1])
        reader.onerror = reject
        reader.readAsDataURL(pickedFile)
      })

      fileName = pickedFile.name
      mimeType = pickedFile.type || 'application/octet-stream'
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
    const storageName = `${id}-${fileName}`

    await savePrivateFile(storageName, fileData)
    await saveImage({
      id,
      file: storageName,
      name: fileName,
      mimeType,
      category: category.value,
      date: new Date().toISOString(),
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
