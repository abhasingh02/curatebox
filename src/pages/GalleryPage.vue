<template>
  <q-page class="gallery-page">
    <section class="gallery-intro q-mb-lg">
      <div>
        <div class="text-overline">YOUR PERSONAL LIBRARY</div>
        <h1 class="page-heading q-my-none">Everything you save, in one place.</h1>
        <div class="intro-caption">Links, videos and files — neatly kept in your CurateBox.</div>
      </div>
      <div class="intro-count">
        <span>{{ filteredItems.length }}</span>
        <small>{{ filteredItems.length === 1 ? 'saved item' : 'saved items' }}</small>
      </div>
    </section>

    <div class="gallery-filters row items-center q-col-gutter-sm q-mb-lg">
      <div class="col-12 col-sm-auto">
        <q-select
          v-model="filterBy"
          :options="filterOptions"
          outlined
          dense
          emit-value
          map-options
          label="Filter"
          style="min-width: 180px"
        />
      </div>
      <div class="col-12 col-sm-auto">
        <q-select
          v-model="collectionFilter"
          :options="collectionOptions"
          outlined
          dense
          emit-value
          map-options
          label="Box / folder"
          style="min-width: 180px"
        />
      </div>
    </div>

    <q-dialog v-model="showBrowserStorageInfo">
      <q-card style="width: 560px; max-width: 90vw">
        <q-card-section>
          <div class="text-h6">Where your files are saved</div>
        </q-card-section>

        <q-card-section class="q-pt-none">
          <p>
            Web files are stored in this website's private browser storage (IndexedDB), not in a
            folder on your computer. They are available in this browser profile when you use this
            website.
          </p>
          <div class="text-subtitle2 q-mb-sm">Saved files by category</div>
          <div v-if="browserStoredFileGroups.length" class="column q-gutter-md">
            <section v-for="group in browserStoredFileGroups" :key="group.category">
              <div class="text-subtitle2 q-mb-xs">
                {{ group.category }}
                <span class="text-caption text-grey">({{ group.files.length }})</span>
              </div>
              <q-list bordered separator>
                <q-item
                  v-for="file in group.files"
                  :key="file.id"
                  clickable
                  v-ripple
                  @click="downloadBrowserFile(file)"
                >
                  <q-item-section>
                    <q-item-label>{{ file.name }}</q-item-label>
                    <q-item-label caption>{{ file.file }}</q-item-label>
                  </q-item-section>
                  <q-item-section side>
                    <q-icon name="file_download" color="primary" />
                  </q-item-section>
                </q-item>
              </q-list>
            </section>
          </div>
          <div v-else class="text-grey">No saved files are currently in the gallery.</div>
        </q-card-section>

        <q-card-actions align="right">
          <q-btn flat label="Close" color="primary" v-close-popup />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <div v-if="loading" class="flex flex-center q-pa-xl">
      <q-spinner color="primary" size="3em" />
    </div>

    <div v-else-if="filteredItems.length === 0" class="empty-gallery text-center q-pa-xl">
      <q-avatar size="76px" color="blue-1" text-color="primary" icon="inventory_2" />
      <div class="text-h6 page-heading q-mt-md">Your box is ready</div>
      <div class="text-body2 text-grey q-mt-sm">
        No items here yet. Save a link, video or file to get started.
      </div>
    </div>

    <div v-else class="column q-gutter-md">
      <q-card v-for="group in groupedItems" :key="group.key" flat bordered class="gallery-group">
        <q-card-section
          class="row items-center q-pb-sm"
          :class="{ 'cursor-pointer': group.key }"
          :role="group.key ? 'button' : undefined"
          :tabindex="group.key ? 0 : undefined"
          :aria-expanded="group.key ? isGroupExpanded(group.key) : undefined"
          @click="toggleGroup(group.key)"
          @keyup.enter="toggleGroup(group.key)"
          @keyup.space.prevent="toggleGroup(group.key)"
        >
          <q-icon
            :name="isGroupExpanded(group.key) ? 'folder_open' : 'folder'"
            color="primary"
            size="28px"
          />
          <div class="q-ml-sm col">
            <div class="text-subtitle1 text-weight-bold">{{ group.name }}</div>
            <div class="text-caption text-grey">
              {{ group.items.length }} {{ group.items.length === 1 ? 'item' : 'items' }}
            </div>
          </div>
          <q-icon
            v-if="group.key"
            :name="isGroupExpanded(group.key) ? 'expand_less' : 'expand_more'"
            color="grey-7"
            size="24px"
          />
        </q-card-section>

        <template v-if="isGroupExpanded(group.key)">
          <q-separator />

          <q-list separator>
            <q-item
              v-for="item in group.items"
              :key="item.id"
              :clickable="!item.fileUnavailable"
              v-ripple
              @click="!item.fileUnavailable && viewItem(item)"
            >
              <q-item-section avatar>
                <div
                  v-if="isInstagramReel(item)"
                  class="reel-thumbnail"
                  aria-label="Instagram Reel preview"
                >
                  <iframe
                    :src="getInstagramEmbedUrl(item)"
                    :title="item.name"
                    loading="lazy"
                    referrerpolicy="strict-origin-when-cross-origin"
                  />
                </div>
                <q-avatar v-else rounded size="52px" color="grey-2" text-color="primary">
                  <q-img v-if="item.previewUrl" :src="item.previewUrl" fit="cover" />
                  <q-icon v-else :name="itemIcon(item)" size="28px" />
                </q-avatar>
              </q-item-section>

              <q-item-section>
                <q-item-label class="text-weight-medium">{{ item.name }}</q-item-label>
                <q-item-label caption>
                  {{ getItemDescription(item) }}
                  <span v-if="item.category"> · {{ item.category }}</span>
                  · {{ formatDate(item.date) }}
                </q-item-label>
              </q-item-section>

              <q-item-section side>
                <div class="row items-center no-wrap">
                  <q-btn
                    dense
                    round
                    flat
                    :icon="item.starred ? 'star' : 'star_border'"
                    :color="item.starred ? 'amber' : 'grey-7'"
                    :aria-label="item.starred ? 'Unstar item' : 'Star item'"
                    @click.stop="toggleStar(item)"
                  />
                  <q-btn
                    dense
                    round
                    flat
                    icon="more_vert"
                    aria-label="Item actions"
                    @click.stop="handleMenuToggle(item, true)"
                  />
                  <q-menu
                    anchor="top right"
                    self="top right"
                    :model-value="menuOpenId === item.id"
                    @update:model-value="(val) => handleMenuToggle(item, val)"
                  >
                    <q-list padding>
                      <q-item clickable v-ripple @click="viewItem(item)">
                        <q-item-section>Open</q-item-section>
                      </q-item>
                      <q-item clickable v-ripple @click="confirmDelete(item)">
                        <q-item-section>Delete</q-item-section>
                      </q-item>
                      <q-item clickable v-ripple @click="() => router.push(`/edit/${item.id}`)">
                        <q-item-section>Edit</q-item-section>
                      </q-item>
                      <q-item
                        clickable
                        v-ripple
                        :disable="!item.file || item.fileUnavailable"
                        @click="showInFolder(item)"
                      >
                        <q-item-section>Open in folder</q-item-section>
                      </q-item>
                      <q-item clickable v-ripple @click="toggleStar(item)">
                        <q-item-section>
                          {{ item.starred ? 'Unstar' : 'Star' }}
                        </q-item-section>
                      </q-item>
                      <q-item clickable v-ripple @click="uploadItem(item)">
                        <q-item-section>
                          {{
                            uploadingItemIds.has(item.id)
                              ? 'Uploading...'
                              : item.cloudFileId
                                ? 'Upload to cloud again'
                                : 'Upload to cloud'
                          }}
                        </q-item-section>
                        <q-item-section side>
                          <q-spinner v-if="uploadingItemIds.has(item.id)" color="primary" />
                          <q-icon v-else name="cloud_upload" color="primary" />
                        </q-item-section>
                      </q-item>
                    </q-list>
                  </q-menu>
                </div>
              </q-item-section>
            </q-item>
          </q-list>
        </template>
      </q-card>
    </div>

    <!-- Speed dial to add files or links -->
    <q-page-sticky position="bottom-right" :offset="[18, 18]">
      <q-fab color="primary" icon="add" direction="up">
        <q-fab-action color="primary" icon="upload_file" label="Add Files" to="/add" />
        <q-fab-action color="secondary" icon="link" label="Add a link" to="/add-link" />
      </q-fab>
    </q-page-sticky>
  </q-page>
</template>

<script setup>
import { ref, computed, onMounted, toRaw } from 'vue'
import { useRouter } from 'vue-router'
import { useQuasar } from 'quasar'
import { Capacitor } from '@capacitor/core'
import { useAuthStore } from 'src/stores/auth'
import { useJbLogin } from 'src/composables/useJbLogin'

import { getImages, deleteImage, saveImage } from 'src/db/vaultDB'
import {
  isPrivateFilePath,
  openPrivateFolder,
  readPrivateFile,
  removePrivateFile,
} from 'src/services/fileService'
import { getAllCategoryNames } from 'src/services/categoryService'
import { uploadToCloud } from 'src/services/awsService'

// const route = useRoute()
const router = useRouter()
const $q = useQuasar()
const authStore = useAuthStore()
const { openJbLogin } = useJbLogin()

const loading = ref(true)
const items = ref([])
const filterBy = ref('All')
const collectionFilter = ref('')
const menuOpenId = ref(null)
const expandedGroups = ref(new Set())
const categoryFilterNames = ref([])
const showBrowserStorageInfo = ref(false)
const browserStoredFiles = ref([])
const uploadingItemIds = ref(new Set())

const browserStoredFileGroups = computed(() => {
  const groups = new Map()
  for (const file of browserStoredFiles.value) {
    const category = file.category || 'Uncategorized'
    if (!groups.has(category)) groups.set(category, [])
    groups.get(category).push(file)
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([category, files]) => ({ category, files }))
})

const filterOptions = computed(() => {
  const quick = [
    { label: 'All items', value: 'All' },
    { label: 'YouTube Videos', value: 'Videos' },
    { label: 'Social Links', value: 'Social' },
    { label: 'Images & Documents', value: 'Files' },
    { label: 'Starred', value: 'Starred' },
  ]
  const byCategory = categoryFilterNames.value.map((name) => ({ label: name, value: name }))
  return [...quick, ...byCategory]
})

const collectionOptions = computed(() => [
  { label: 'All boxes', value: '' },
  ...[...new Set(items.value.map((item) => item.collection).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b))
    .map((name) => ({ label: name, value: name })),
])

const filteredItems = computed(() => {
  let list = items.value.filter(
    (item) => !collectionFilter.value || item.collection === collectionFilter.value,
  )

  switch (filterBy.value) {
    case 'Starred':
      list = list.filter((item) => item.starred)
      break
    case 'Videos':
      list = list.filter((item) => item.type === 'youtube')
      break
    case 'Social':
      list = list.filter((item) => item.type === 'social')
      break
    case 'Files':
      list = list.filter((item) => item.type !== 'youtube' && item.type !== 'social')
      break
    case 'All':
      break
    default:
      list = list.filter((item) => item.category === filterBy.value)
  }

  return list
})

const groupedItems = computed(() => {
  const groups = new Map()

  for (const item of filteredItems.value) {
    const key = item.collection || ''
    if (!groups.has(key)) {
      groups.set(key, { key, name: key || 'Unfiled', items: [] })
    }
    groups.get(key).items.push(item)
  }

  return [...groups.values()]
})

function isGroupExpanded(key) {
  return !key || expandedGroups.value.has(key)
}

function toggleGroup(key) {
  if (!key) return

  const updated = new Set(expandedGroups.value)
  if (updated.has(key)) {
    updated.delete(key)
  } else {
    updated.add(key)
  }
  expandedGroups.value = updated
}

onMounted(async () => {
  await authStore.initAuth()
  categoryFilterNames.value = await getAllCategoryNames()
  await loadItems()
})

async function loadItems() {
  loading.value = true

  try {
    const records = await getImages()
    records.sort((a, b) => new Date(b.date) - new Date(a.date))

    items.value = await Promise.all(
      records.map(async (record) => {
        let previewUrl = null
        let fileUnavailable = false
        if (record.type === 'youtube') {
          previewUrl = record.videoId
            ? `https://img.youtube.com/vi/${record.videoId}/hqdefault.jpg`
            : null
        } else if (record.type === 'social') {
          previewUrl = null
        } else if (record.file) {
          try {
            const rawData = await readPrivateFile(record.file)
            if (record.mimeType?.startsWith('image/')) {
              previewUrl = `data:${record.mimeType};base64,${rawData}`
            }
          } catch (error) {
            fileUnavailable = true
            console.warn(`Saved file is unavailable: ${record.name || record.file}`, error)
          }
        } else {
          fileUnavailable = true
        }

        return {
          ...record,
          contentKind:
            record.type === 'social'
              ? record.contentKind || inferSocialContentKind(record.url)
              : record.contentKind,
          starred: record.starred === true,
          fileUnavailable,
          previewUrl,
          name: record.name || 'Item',
          fileType: record.mimeType ? record.mimeType.split('/')[1]?.toUpperCase() : 'FILE',
        }
      }),
    )
  } catch (error) {
    console.error('Could not load gallery items:', error)
    $q.notify({ type: 'negative', message: 'Could not load gallery items.' })
  } finally {
    loading.value = false
  }
}

function viewItem(item) {
  router.push(`/view/${item.id}`)
}

function itemIcon(item) {
  if (item.type === 'youtube') return 'smart_display'
  if (item.type === 'social') return item.platform === 'Instagram' ? 'photo_camera' : 'public'
  return 'insert_drive_file'
}

function isInstagramReel(item) {
  return item.type === 'social' && item.platform === 'Instagram' && item.contentKind === 'Reel'
}

function inferSocialContentKind(url) {
  try {
    const parsedUrl = new URL(url)
    const firstPart = parsedUrl.pathname.split('/').filter(Boolean)[0]?.toLowerCase()
    if (['reel', 'reels'].includes(firstPart)) return 'Reel'
    if (firstPart === 'p') return 'Post'
    if (firstPart === 'stories') return 'Story'
    if (firstPart === 'tv') return 'Video'
  } catch {
    return 'link'
  }
  return 'link'
}

function getInstagramEmbedUrl(item) {
  try {
    const parsedUrl = new URL(item.url)
    const host = parsedUrl.hostname.toLowerCase().replace(/^www\./, '')
    const parts = parsedUrl.pathname.split('/').filter(Boolean)
    if (
      (host !== 'instagram.com' && !host.endsWith('.instagram.com')) ||
      !['reel', 'reels'].includes((parts[0] || '').toLowerCase()) ||
      !parts[1]
    ) {
      return ''
    }
    return `https://www.instagram.com/reel/${encodeURIComponent(parts[1])}/embed/`
  } catch {
    return ''
  }
}

function getItemDescription(item) {
  if (item.fileUnavailable) return 'File unavailable'
  if (item.type === 'youtube') return 'YouTube video'
  if (item.type === 'social') return `${item.platform} ${item.contentKind || 'link'}`
  return item.fileType
}

function formatDate(value) {
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date(value))
}

async function confirmDelete(item) {
  menuOpenId.value = null
  $q.dialog({
    title: 'Delete item?',
    message: 'This cannot be undone.',
    cancel: true,
    persistent: true,
  }).onOk(async () => {
    try {
      const filePathIsPrivate = !item.file || isPrivateFilePath(item.file)
      if (item.file && filePathIsPrivate && !item.fileUnavailable) {
        await removePrivateFile(item.file)
      }
      await deleteImage(item.id)
      items.value = items.value.filter((entry) => entry.id !== item.id)
      $q.notify({
        type: filePathIsPrivate ? 'positive' : 'warning',
        message: filePathIsPrivate
          ? 'Item deleted'
          : 'Saved entry removed. The file was left untouched because it is outside app storage.',
      })
    } catch (error) {
      console.error('Could not delete gallery item:', error)
      $q.notify({ type: 'negative', message: 'Could not delete this item.' })
    }
  })
}

async function toggleStar(item) {
  menuOpenId.value = null
  const starred = !item.starred
  const stored = { ...item }
  delete stored.previewUrl
  delete stored.fileType
  await saveImage(toRaw({ ...stored, starred }))
  item.starred = starred
}

function handleMenuToggle(item, isOpen) {
  menuOpenId.value = isOpen ? item.id : null
}

function promptForGoogleAccountLink() {
  $q.dialog({
    title: 'Sign in to JB Neo Tech',
    message:
      'Sign in in your browser. AWS-verified account details will be saved in CurateBox when you return.',
    ok: { label: 'Sign in', color: 'primary' },
    cancel: { label: 'Not now', flat: true },
  }).onOk(() => {
    void openJbLogin()
  })
}

async function uploadItem(item) {
  menuOpenId.value = null
  if (uploadingItemIds.value.has(item.id)) return

  uploadingItemIds.value = new Set([...uploadingItemIds.value, item.id])
  try {
    await authStore.initAuth()
    const user = authStore.user
    if (!user?.userId) {
      promptForGoogleAccountLink()
      return
    }

    const cloudFileId = await uploadToCloud(item, user)
    const storedItem = { ...toRaw(item), cloudFileId }
    delete storedItem.previewUrl
    delete storedItem.fileType
    delete storedItem.fileUnavailable
    await saveImage(storedItem)
    items.value = items.value.map((entry) =>
      entry.id === item.id ? { ...entry, cloudFileId } : entry,
    )
    $q.notify({ type: 'positive', message: `${item.name || 'Item'} uploaded to cloud.` })
  } catch (error) {
    console.error('Could not upload gallery item to cloud:', error)
    const requiresPlan = error?.response?.status === 402 || error?.response?.status === 403
    $q.notify({
      type: 'negative',
      message: requiresPlan
        ? 'Cloud upload requires an active subscription. Manage your plan in Settings.'
        : error?.response?.data?.message || error?.message || 'Could not upload this item.',
      ...(requiresPlan
        ? {
            actions: [
              { label: 'Settings', color: 'white', handler: () => router.push('/settings') },
            ],
          }
        : {}),
    })
  } finally {
    const updatedIds = new Set(uploadingItemIds.value)
    updatedIds.delete(item.id)
    uploadingItemIds.value = updatedIds
  }
}

async function showInFolder() {
  if (!Capacitor.isNativePlatform()) {
    browserStoredFiles.value = items.value.filter((item) => item.file)
    showBrowserStorageInfo.value = true
    return
  }

  try {
    await openPrivateFolder()
  } catch (err) {
    $q.notify({ type: 'negative', message: err.message || 'Could not open folder.' })
  }
}

async function downloadBrowserFile(file) {
  try {
    const base64 = await readPrivateFile(file.file)
    const binary = atob(base64)
    const bytes = new Uint8Array(binary.length)
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index)
    }

    const blob = new Blob([bytes], { type: file.mimeType || 'application/octet-stream' })
    const downloadUrl = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = downloadUrl
    link.download = file.name || 'saved-file'
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000)
  } catch (error) {
    console.error(`Could not download saved file: ${file.name || file.file}`, error)
    $q.notify({
      type: 'negative',
      message: `Could not download ${file.name || 'this file'}.`,
    })
  }
}
</script>

<style scoped>
.reel-thumbnail {
  width: 52px;
  height: 52px;
  overflow: hidden;
  flex: 0 0 52px;
  border-radius: 8px;
  background: #e8f1f6;
}

.reel-thumbnail iframe {
  width: 300px;
  height: 440px;
  border: 0;
  pointer-events: none;
  transform: scale(0.18);
  transform-origin: top left;
}

.gallery-intro {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  padding: clamp(22px, 4vw, 36px);
  color: #fff;
  border-radius: 22px;
  background:
    radial-gradient(circle at 90% 12%, rgb(0 180 235 / 25%), transparent 32%),
    linear-gradient(120deg, #071426, #0d2940);
  box-shadow: 0 16px 34px rgb(7 20 38 / 13%);
}

.gallery-intro .text-overline {
  color: #69d6ff;
  font-weight: 700;
  letter-spacing: 0.14em;
}

.gallery-intro .page-heading {
  max-width: 620px;
  margin-top: 6px;
  color: #fff;
  font-size: clamp(1.7rem, 3.8vw, 2.45rem);
  line-height: 1.12;
}

.intro-caption {
  margin-top: 12px;
  color: #c1d1df;
}

.intro-count {
  display: grid;
  min-width: 130px;
  padding: 18px;
  text-align: center;
  border: 1px solid rgb(255 255 255 / 14%);
  border-radius: 16px;
  background: rgb(255 255 255 / 8%);
}

.intro-count span {
  color: #69d6ff;
  font-size: 2rem;
  font-weight: 750;
  line-height: 1.1;
}

.intro-count small {
  margin-top: 5px;
  color: #d2e0eb;
}

.gallery-filters {
  padding: 14px;
  border: 1px solid #e2ebf1;
  border-radius: 16px;
  background: #fff;
}

.gallery-group {
  overflow: hidden;
}

.gallery-group .q-card__section {
  padding: 18px 20px;
}

.gallery-group .q-item {
  min-height: 76px;
  padding: 12px 20px;
  transition: background-color 160ms ease;
}

.gallery-group .q-item:hover {
  background: #f5fbfd;
}

.empty-gallery {
  padding: 52px 24px;
  border: 1px dashed #cbdbe5;
  border-radius: 20px;
  background: rgb(255 255 255 / 72%);
}

@media (max-width: 599px) {
  .gallery-intro {
    align-items: flex-start;
    flex-direction: column;
  }

  .intro-count {
    min-width: 110px;
    padding: 12px 18px;
  }

  .gallery-filters .col-12 {
    width: 100%;
  }
}
</style>
