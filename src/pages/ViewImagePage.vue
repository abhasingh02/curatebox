<template>
  <q-page>
    <div v-if="loading" class="flex flex-center q-pa-xl">
      <q-spinner color="primary" size="3em" />
    </div>

    <template v-else-if="record">
      <div v-if="isImage">
        <q-img :src="previewUrl" fit="contain" style="max-height: 80vh" />
      </div>
      <div v-else class="q-pa-xl">
        <q-card flat bordered class="q-pa-md">
          <q-card-section class="row items-center q-gutter-sm">
            <q-icon name="description" size="56px" />
            <div>
              <div class="text-h6">{{ record.name }}</div>
              <div class="text-caption text-grey">{{ record.mimeType }}</div>
              <div class="text-caption text-grey">
                Category: {{ record.category || 'Uncategorized' }}
              </div>
            </div>
          </q-card-section>

          <q-card-section>
            <div v-if="canPreviewDocument">
              <iframe
                :src="previewUrl"
                frameborder="0"
                class="q-mt-md"
                style="width: 100%; min-height: 70vh"
              ></iframe>
            </div>
            <div v-else class="text-center q-pa-xl">
              <q-icon name="file_download" size="56px" class="text-grey" />
              <div class="text-subtitle2 q-mt-sm">Preview not available</div>
              <div class="text-caption text-grey">You can still download this file.</div>
              <div class="q-mt-md">
                <a :href="previewUrl" :download="record.name">
                  <q-btn label="Download file" color="primary" />
                </a>
              </div>
            </div>
          </q-card-section>
        </q-card>
      </div>

      <q-page-sticky position="bottom-right" :offset="[18, 18]">
        <q-btn fab color="negative" icon="delete" @click="remove" />
      </q-page-sticky>
    </template>

    <div v-else class="text-center q-pa-xl text-grey">File not found</div>
  </q-page>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useQuasar } from 'quasar'

import { getImage, deleteImage } from 'src/db/vaultDB'
import { readPrivateFile, removePrivateFile } from 'src/services/fileService'

const route = useRoute()
const router = useRouter()
const $q = useQuasar()

const loading = ref(true)
const record = ref(null)
const previewUrl = ref('')
const isImage = ref(false)

const canPreviewDocument = computed(() => {
  return ['application/pdf', 'text/plain', 'text/html', 'application/xml'].includes(
    record.value?.mimeType,
  )
})

onMounted(async () => {
  const id = Number(route.params.id)
  const data = await getImage(id)

  if (data) {
    record.value = data
    const raw = await readPrivateFile(data.file)
    previewUrl.value = `data:${data.mimeType};base64,${raw}`
    isImage.value = data.mimeType?.startsWith('image/')
  }

  loading.value = false
})

async function remove() {
  if (!record.value) {
    return
  }

  $q.dialog({
    title: 'Delete file?',
    message: 'This cannot be undone.',
    cancel: true,
    persistent: true,
  }).onOk(async () => {
    await removePrivateFile(record.value.file)
    await deleteImage(record.value.id)
    $q.notify({ type: 'positive', message: 'File deleted' })
    router.replace('/gallery')
  })
}
</script>
