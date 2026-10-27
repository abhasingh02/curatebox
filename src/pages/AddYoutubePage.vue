<template>
  <q-page padding>
    <q-form @submit.prevent="saveVideo" class="q-gutter-md">
      <q-card flat bordered>
        <q-card-section>
          <div class="text-h6 q-mb-md">Add YouTube Video</div>

          <q-input
            v-model="url"
            label="YouTube Video URL or Video ID"
            outlined
            dense
            placeholder="https://www.youtube.com/watch?v=..."
            :rules="[(val) => !!val || 'URL is required']"
            @update:model-value="extractVideoId"
          />

          <q-input
            v-model="title"
            label="Title"
            outlined
            dense
            class="q-mt-md"
            :rules="[(val) => !!val || 'Title is required']"
          />

          <q-select
            v-model="category"
            label="Category"
            :options="categories"
            dense
            outlined
            class="q-mt-md"
          />

          <q-input
            v-model="description"
            label="Description (Optional)"
            type="textarea"
            outlined
            dense
            rows="3"
            class="q-mt-md"
          />

          <!-- Live Preview -->
          <div v-if="videoId" class="q-mt-lg">
            <div class="text-subtitle2 q-mb-sm">Video Preview</div>
            <div class="video-container">
              <iframe
                :src="`https://www.youtube.com/embed/${videoId}`"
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
          </div>

          <div class="q-mt-lg row justify-end q-gutter-sm">
            <q-btn flat label="Cancel" color="primary" to="/gallery" />
            <q-btn color="primary" label="Save Video Link" type="submit" :loading="saving" />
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
import { saveImage } from 'src/db/vaultDB'

const router = useRouter()
const route = useRoute()
const $q = useQuasar()

const url = ref('')
const title = ref('')
const videoId = ref('')
const category = ref('All')
const description = ref('')
const saving = ref(false)

const categories = ['All', 'Favorites', 'Personal', 'Work', 'Travel', 'Tutorials']

onMounted(() => {
  applySharedLink()
})

watch(() => [route.query.url, route.query.shared], applySharedLink)

function applySharedLink() {
  const sharedUrl = route.query.url
  if (typeof sharedUrl !== 'string') return

  url.value = sharedUrl
  extractVideoId()
  if (typeof route.query.title === 'string') {
    title.value = route.query.title
  } else if (videoId.value) {
    title.value = 'YouTube video'
  }
}

function extractVideoId() {
  const input = url.value.trim()
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/
  const match = input.match(regExp)

  if (match && match[2].length === 11) {
    videoId.value = match[2]
  } else if (input.length === 11) {
    videoId.value = input
  } else {
    videoId.value = ''
  }
}

async function saveVideo() {
  if (!videoId.value) {
    $q.notify({ type: 'negative', message: 'Please provide a valid YouTube URL or ID.' })
    return
  }

  saving.value = true

  try {
    const record = {
      id: Date.now(),
      type: 'youtube',
      name: title.value,
      url: url.value,
      videoId: videoId.value,
      description: description.value,
      category: category.value,
      mimeType: 'video/youtube',
      date: new Date().toISOString(),
    }

    await saveImage(toRaw(record))
    $q.notify({ type: 'positive', message: 'YouTube video link added!' })
    router.replace('/gallery')
  } catch (err) {
    $q.notify({ type: 'negative', message: err.message || 'Could not save video link' })
  } finally {
    saving.value = false
  }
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
