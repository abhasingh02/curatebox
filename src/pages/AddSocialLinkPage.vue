<template>
  <q-page padding>
    <q-form @submit.prevent="saveLink" class="q-gutter-md">
      <q-card flat bordered>
        <q-card-section>
          <div class="text-h6 q-mb-md">Save a shared link</div>

          <q-input
            v-model="url"
            label="Link URL"
            outlined
            dense
            placeholder="https://..."
            :rules="[(value) => !!value || 'Link is required']"
            @update:model-value="detectLink"
          />

          <q-banner v-if="platform" dense rounded class="bg-grey-2 q-mt-md">
            Detected {{ platform }}
          </q-banner>

          <q-input
            v-model="title"
            label="Title"
            outlined
            dense
            class="q-mt-md"
            hint="A title is suggested from the link type. You can edit it."
            :rules="[(value) => !!value.trim() || 'Title is required']"
            @update:model-value="titleEdited = true"
          />

          <q-select
            v-model="category"
            label="Category"
            :options="categories"
            dense
            outlined
            class="q-mt-md"
            emit-value
            map-options
          />

          <div class="q-mt-lg row justify-end q-gutter-sm">
            <q-btn flat label="Cancel" color="primary" to="/gallery" />
            <q-btn color="primary" label="Save Link" type="submit" :loading="saving" />
          </div>
        </q-card-section>
      </q-card>
    </q-form>
  </q-page>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useQuasar } from 'quasar'
import { getImages, saveImage } from 'src/db/vaultDB'
import { getAssignableCategoryOptions } from 'src/services/categoryService'

const router = useRouter()
const route = useRoute()
const $q = useQuasar()

const url = ref('')
const title = ref('')
const titleEdited = ref(false)
const platform = ref('')
const category = ref('')
const categories = ref([])
const saving = ref(false)

async function loadCategories() {
  categories.value = await getAssignableCategoryOptions()
}

function onCategoriesUpdated() {
  void loadCategories()
}

onMounted(() => {
  void loadCategories()
  applySharedLink()
  window.addEventListener('categories-updated', onCategoriesUpdated)
})

watch(() => [route.query.url, route.query.shared], applySharedLink)

function applySharedLink() {
  if (typeof route.query.url !== 'string') return
  url.value = route.query.url
  detectLink()
  if (typeof route.query.title === 'string') {
    title.value = route.query.title
    titleEdited.value = true
  }
}

onBeforeUnmount(() => {
  window.removeEventListener('categories-updated', onCategoriesUpdated)
})

function detectLink() {
  const parsed = parseSocialUrl(url.value)
  platform.value = parsed?.platform || ''
  if (!titleEdited.value) {
    title.value = parsed ? createSuggestedTitle(parsed) : ''
  }
}

function parseSocialUrl(value) {
  try {
    const parsedUrl = new URL(value.trim())
    if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') return null

    const host = parsedUrl.hostname.toLowerCase().replace(/^www\./, '')
    const pathParts = parsedUrl.pathname.split('/').filter(Boolean)
    if (host === 'instagram.com' || host.endsWith('.instagram.com')) {
      return { platform: 'Instagram', kind: getInstagramLinkKind(pathParts), pathParts }
    }
    if (
      host === 'facebook.com' ||
      host.endsWith('.facebook.com') ||
      host === 'fb.com' ||
      host === 'fb.me'
    ) {
      return { platform: 'Facebook', kind: getFacebookLinkKind(pathParts), pathParts }
    }
    if (host === 'fb.watch') {
      return { platform: 'Facebook', kind: 'Video', pathParts }
    }
    if (host === 'instagr.am' || host.endsWith('.instagr.am')) {
      return { platform: 'Instagram', kind: getInstagramLinkKind(pathParts), pathParts }
    }
    return { platform: 'Website', kind: 'Link', pathParts }
  } catch {
    return null
  }
}

function getInstagramLinkKind(parts) {
  const first = (parts[0] || '').toLowerCase()
  if (first === 'reel' || first === 'reels') return 'Reel'
  if (first === 'p') return 'Post'
  if (first === 'stories') return 'Story'
  if (first === 'tv') return 'Video'
  return 'Profile'
}

function getFacebookLinkKind(parts) {
  const first = (parts[0] || '').toLowerCase()
  if (first === 'share') return 'Post'
  if (first === 'watch' || first === 'videos') return 'Video'
  if (first === 'reel' || first === 'reels') return 'Reel'
  if (first === 'groups') return 'Group'
  if (first === 'events') return 'Event'
  if (first === 'photo.php' || first === 'photos') return 'Photo'
  if (first === 'story.php' || first === 'permalink.php' || first === 'posts') return 'Post'
  return 'Page or profile'
}

function createSuggestedTitle(parsed) {
  const firstPathPart = parsed.pathParts[0]
  const reservedFacebookPaths = new Set([
    'watch',
    'videos',
    'reel',
    'reels',
    'groups',
    'events',
    'photo.php',
    'photos',
    'story.php',
    'permalink.php',
    'posts',
    'share',
  ])

  if (parsed.platform === 'Instagram' && parsed.kind === 'Profile' && firstPathPart) {
    return `Instagram profile: @${firstPathPart}`
  }
  if (
    parsed.platform === 'Facebook' &&
    parsed.kind === 'Page or profile' &&
    firstPathPart &&
    !reservedFacebookPaths.has(firstPathPart.toLowerCase())
  ) {
    return `Facebook page: ${firstPathPart.replace(/[-_]/g, ' ')}`
  }
  return `${parsed.platform} ${parsed.kind}`
}

async function saveLink() {
  const parsed = parseSocialUrl(url.value)
  if (!parsed) {
    $q.notify({
      type: 'negative',
      message: 'Enter a valid web link.',
    })
    return
  }

  saving.value = true
  try {
    const existingIds = new Set((await getImages()).map((record) => record.id))
    let id = Date.now()
    while (existingIds.has(id)) id += 1

    await saveImage({
      id,
      type: 'social',
      platform: parsed.platform,
      contentKind: parsed.kind,
      name: title.value.trim() || createSuggestedTitle(parsed),
      url: new URL(url.value.trim()).href,
      category: category.value,
      mimeType: 'text/uri-list',
      date: new Date().toISOString(),
      starred: false,
    })

    $q.notify({ type: 'positive', message: `${parsed.platform} link saved` })
    router.replace('/gallery')
  } catch (error) {
    $q.notify({ type: 'negative', message: error.message || 'Could not save link.' })
  } finally {
    saving.value = false
  }
}
</script>
