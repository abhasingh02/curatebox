<template>
  <q-page padding>
    <div class="row items-center q-col-gutter-sm q-mb-md">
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
      <div class="col-auto">
        <q-btn flat label="Clear" @click="resetFilters" />
        <q-btn color="red" flat label="show in folder" @click="showInFolder" />
      </div>
    </div>

    <div v-if="loading" class="flex flex-center q-pa-xl">
      <q-spinner color="primary" size="3em" />
    </div>

    <div v-else-if="filteredItems.length === 0" class="text-center text-grey q-pa-xl">
      No items found. Add files or YouTube videos to get started.
    </div>

    <div v-else class="column q-gutter-md">
      <q-card v-for="group in groupedItems" :key="group.key" flat bordered>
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
            <div class="text-h6">{{ group.name }}</div>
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
                    </q-list>
                  </q-menu>
                </div>
              </q-item-section>
            </q-item>
          </q-list>
        </template>
      </q-card>
    </div>

    <!-- Speed dial to add files or YouTube videos -->
    <q-page-sticky position="bottom-right" :offset="[18, 18]">
      <q-fab color="primary" icon="add" direction="up">
        <q-fab-action color="primary" icon="upload_file" label="Add Files" to="/add" />
        <q-fab-action color="red" icon="smart_display" label="Add YouTube" to="/add-youtube" />
        <q-fab-action
          color="blue"
          icon="link"
          label="Add Instagram / Facebook"
          to="/add-social-link"
        />
      </q-fab>
    </q-page-sticky>
  </q-page>
</template>

<script setup>
import { ref, computed, onMounted, toRaw } from 'vue'
import { useRouter } from 'vue-router'
import { useQuasar } from 'quasar'

import { getImages, deleteImage, saveImage } from 'src/db/vaultDB'
import {
  isPrivateFilePath,
  openPrivateFolder,
  readPrivateFile,
  removePrivateFile,
} from 'src/services/fileService'
import { getAllCategoryNames } from 'src/services/categoryService'

// const route = useRoute()
const router = useRouter()
const $q = useQuasar()

const loading = ref(true)
const items = ref([])
const filterBy = ref('All')
const collectionFilter = ref('')
const menuOpenId = ref(null)
const expandedGroups = ref(new Set())
const categoryFilterNames = ref([])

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

function resetFilters() {
  filterBy.value = 'All'
  collectionFilter.value = ''
}

function handleMenuToggle(item, isOpen) {
  menuOpenId.value = isOpen ? item.id : null
}

async function showInFolder() {
  try {
    await openPrivateFolder()
  } catch (err) {
    $q.notify({ type: 'negative', message: err.message || 'Could not open folder.' })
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
  background: #eee;
}

.reel-thumbnail iframe {
  width: 300px;
  height: 440px;
  border: 0;
  pointer-events: none;
  transform: scale(0.18);
  transform-origin: top left;
}
</style>
