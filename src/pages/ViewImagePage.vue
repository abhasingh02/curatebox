<template>
  <q-page padding>
    <div v-if="loading" class="flex flex-center q-pa-xl">
      <q-spinner color="primary" size="3em" />
    </div>

    <template v-else-if="record">
      <q-card flat bordered class="q-pa-md">
        <div v-if="record.type === 'social'" class="q-pa-md">
          <div class="row items-center q-gutter-sm q-mb-md">
            <q-icon
              :name="record.platform === 'Instagram' ? 'photo_camera' : 'public'"
              color="primary"
              size="48px"
            />
            <div>
              <div class="text-h6">{{ record.name }}</div>
              <div class="text-caption text-grey">{{ record.platform }} link</div>
              <div class="text-caption text-grey">{{ record.category || 'Uncategorized' }}</div>
            </div>
          </div>
          <a :href="record.url" target="_blank" rel="noopener noreferrer">
            <q-btn
              :label="`Open ${record.platform}`"
              color="primary"
              icon="open_in_new"
            />
          </a>
        </div>

        <!-- YouTube Video Display -->
        <div v-else-if="record.type === 'youtube'">
          <div class="video-container q-mb-md">
            <iframe
              :src="`https://www.youtube.com/embed/${record.videoId}`"
              frameborder="0"
              allow="
                accelerometer;
                autoplay;
                clipboard-write;
                encrypted-media;
                gyroscope;
                picture-in-picture;
              "
              allowfullscreen
            ></iframe>
          </div>
          <div class="text-h6">{{ record.name }}</div>
          <div class="text-caption text-grey">
            Category: {{ record.category || 'Uncategorized' }}
          </div>
          <div class="q-mt-sm">{{ record.description }}</div>
        </div>

        <!-- Image File Display -->
        <div v-else-if="fileUnavailable" class="q-pa-md">
          <div class="row items-center q-gutter-sm">
            <q-icon name="warning" color="orange" size="48px" />
            <div>
              <div class="text-subtitle1">{{ record.name || 'Saved file' }}</div>
              <div class="text-caption text-grey">File is unavailable on this device.</div>
            </div>
          </div>
        </div>

        <div v-else-if="isImage">
          <q-img :src="previewUrl" fit="contain" style="max-height: 80vh" />
        </div>

        <!-- Document / Generic File Display -->
        <div v-else class="q-pa-md">
          <div class="row items-center q-gutter-sm q-mb-md">
            <q-icon name="description" size="56px" />
            <div>
              <div class="text-h6">{{ record.name }}</div>
              <div class="text-caption text-grey">{{ record.mimeType }}</div>
              <div v-if="record.folder" class="text-caption text-primary">
                Folder: {{ record.folder }}
              </div>
            </div>
          </div>
          <a :href="previewUrl" :download="record.name">
            <q-btn label="Download File" color="primary" icon="file_download" />
          </a>
        </div>
      </q-card>

      <q-page-sticky position="bottom-right" :offset="[18, 18]">
        <q-btn fab color="negative" icon="delete" @click="remove" />
      </q-page-sticky>
    </template>

    <div v-else class="text-center q-pa-xl text-grey">Item not found</div>
  </q-page>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useQuasar } from 'quasar'
import { getImage, deleteImage } from 'src/db/vaultDB'
import { isPrivateFilePath, readPrivateFile, removePrivateFile } from 'src/services/fileService'

const route = useRoute()
const router = useRouter()
const $q = useQuasar()

const loading = ref(true)
const record = ref(null)
const previewUrl = ref('')
const isImage = ref(false)
const fileUnavailable = ref(false)

onMounted(async () => {
  try {
    const id = Number(route.params.id)
    const data = await getImage(id)

    if (data) {
      record.value = data
      if (data.type !== 'youtube' && data.type !== 'social' && data.file) {
        try {
          const raw = await readPrivateFile(data.file)
          previewUrl.value = `data:${data.mimeType};base64,${raw}`
          isImage.value = data.mimeType?.startsWith('image/')
        } catch (error) {
          fileUnavailable.value = true
          console.warn(`Saved file is unavailable: ${data.name || data.file}`, error)
          $q.notify({
            type: 'warning',
            message: 'This file is no longer available on this device.',
          })
        }
      } else if (data.type !== 'youtube' && data.type !== 'social') {
        fileUnavailable.value = true
      }
    }
  } catch (error) {
    console.error('Could not load saved item:', error)
    $q.notify({ type: 'negative', message: 'Could not load this saved item.' })
  } finally {
    loading.value = false
  }
})

async function remove() {
  $q.dialog({
    title: 'Delete Item?',
    message: 'This cannot be undone.',
    cancel: true,
    persistent: true,
  }).onOk(async () => {
    try {
      const filePathIsPrivate = !record.value.file || isPrivateFilePath(record.value.file)
      if (record.value.file && filePathIsPrivate && !fileUnavailable.value) {
        await removePrivateFile(record.value.file)
      }
      await deleteImage(record.value.id)
      $q.notify({
        type: filePathIsPrivate ? 'positive' : 'warning',
        message: filePathIsPrivate
          ? 'Item deleted'
          : 'Saved entry removed. The file was left untouched because it is outside app storage.',
      })
      router.replace('/gallery')
    } catch (error) {
      console.error('Could not delete saved item:', error)
      $q.notify({ type: 'negative', message: 'Could not delete this item.' })
    }
  })
}
</script>

<style scoped>
.video-container {
  position: relative;
  padding-bottom: 56.25%;
  height: 0;
  overflow: hidden;
  border-radius: 8px;
}
.video-container iframe {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
}
</style>
