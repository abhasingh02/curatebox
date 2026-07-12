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
            <div v-if="isPdf">
              <div class="row items-center justify-between q-mb-md">
                <div class="text-subtitle2">PDF preview</div>
              </div>
              <div style="width: 100%; min-height: 90vh; max-height: 90vh">
                <object :data="previewUrl" type="application/pdf" width="100%" height="100%">
                  <div class="text-center q-pa-xl">
                    <q-icon name="file_download" size="56px" class="text-grey" />
                    <div class="text-subtitle2 q-mt-sm">Cannot preview PDF here</div>
                    <div class="text-caption text-grey">
                      Open the file in a browser tab instead.
                    </div>
                  </div>
                </object>
              </div>
            </div>
            <div v-else-if="isHtml">
              <iframe
                :src="previewUrl"
                frameborder="0"
                class="q-mt-md"
                style="width: 100%; min-height: 75vh"
              ></iframe>
            </div>
            <div v-else-if="isText">
              <pre
                class="q-pa-md bg-grey-1"
                style="
                  white-space: pre-wrap;
                  word-break: break-word;
                  max-height: 75vh;
                  overflow: auto;
                "
              >
                {{ decodedText }}
              </pre>
            </div>
            <div v-else class="text-center q-pa-xl">
              <q-icon name="description" size="56px" class="text-grey" />
              <div class="text-subtitle2 q-mt-sm">Cannot preview here</div>
              <div class="text-caption text-grey">
                This file can be opened in a browser tab instead.
              </div>
              <div class="row items-center justify-center q-mt-md">
                <a :href="previewUrl" :download="record.name">
                  <q-btn label="Download file" color="secondary" />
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
const decodedText = ref('')

const isPdf = computed(() => record.value?.mimeType?.toLowerCase().includes('pdf'))
const isHtml = computed(() => record.value?.mimeType?.toLowerCase().includes('html'))
const isText = computed(
  () =>
    record.value?.mimeType?.toLowerCase().includes('text/plain') ||
    record.value?.mimeType?.toLowerCase().startsWith('text/'),
)

onMounted(async () => {
  const id = Number(route.params.id)
  const data = await getImage(id)

  if (data) {
    record.value = data
    const raw = await readPrivateFile(data.file)
    previewUrl.value = `data:${data.mimeType};base64,${raw}`
    isImage.value = data.mimeType?.startsWith('image/')

    if (isText.value) {
      decodedText.value = decodeURIComponent(escape(atob(raw)))
    }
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
