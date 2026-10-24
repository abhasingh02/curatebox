<template>
  <q-page padding>
    <q-dialog v-model="categoryDialogOpen">
      <q-card>
        <q-card-section>
          <div class="text-h6">Change category</div>
          <div class="text-subtitle2 q-mt-sm">Select a category for this file.</div>
          <q-select
            v-model="categorySelection"
            :options="categoryOptions"
            label="Category"
            outlined
            dense
            class="q-mt-md"
            emit-value
            map-options
          />
        </q-card-section>

        <q-card-actions align="right">
          <q-btn flat label="Cancel" color="primary" v-close-popup @click="cancelCategoryChange" />
          <q-btn flat label="OK" color="primary" @click="saveCategoryChange" />
        </q-card-actions>
      </q-card>
    </q-dialog>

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
          v-model="sortBy"
          :options="sortOptions"
          outlined
          dense
          emit-value
          map-options
          label="Sort"
          style="min-width: 160px"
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
      No files found. Upload files to get started.
    </div>

    <div v-else class="row q-col-gutter-md">
      <div v-for="item in filteredItems" :key="item.id" class="col-12 col-sm-6 col-md-4">
        <q-card flat bordered>
          <div v-if="item.previewUrl">
            <q-img :src="item.previewUrl" ratio="1" class="cursor-pointer" @click="viewItem(item)">
              <template #after>
                <q-badge color="primary" class="q-ma-sm">{{ item.fileType }}</q-badge>
              </template>
            </q-img>
          </div>
          <div v-else class="q-pa-md cursor-pointer" @click="viewItem(item)">
            <div class="row items-center q-gutter-sm">
              <q-icon name="description" size="48px" />
              <div>
                <div class="text-subtitle2">{{ item.name }}</div>
                <div class="text-caption text-grey">
                  {{ item.fileType }} • {{ item.mimeType || 'Unknown' }}
                </div>
              </div>
            </div>
          </div>

          <q-card-section>
            <div class="row justify-between items-start">
              <div>
                <div class="text-caption text-grey">{{ item.category || 'Uncategorized' }}</div>
                <div class="text-caption text-grey">{{ formatDate(item.date) }}</div>
              </div>

              <div class="row items-center no-wrap">
                <q-btn
                  dense
                  round
                  flat
                  :icon="item.starred ? 'star' : 'star_border'"
                  :color="item.starred ? 'amber' : undefined"
                  aria-label="Toggle star"
                  @click.stop="toggleStar(item)"
                />
                <q-btn
                  dense
                  round
                  flat
                  icon="more_vert"
                  @click.stop="handleMenuToggle(item, true)"
                />
                <q-menu
                  anchor="top right"
                  self="top right"
                  :model-value="menuOpenId === item.id"
                  @update:model-value="(val) => handleMenuToggle(item, val, item)"
                >
                  <q-list padding>
                    <q-item clickable v-ripple @click="viewItem(item)">
                      <q-item-section>View</q-item-section>
                    </q-item>
                    <q-item clickable v-ripple @click="confirmDelete(item)">
                      <q-item-section>Delete</q-item-section>
                    </q-item>
                    <q-item clickable v-ripple @click="changeCategory(item)">
                      <q-item-section>Category</q-item-section>
                    </q-item>
                    <q-item clickable v-ripple @click="toggleStar(item)">
                      <q-item-section>{{ item.starred ? 'Unstar' : 'Star' }}</q-item-section>
                    </q-item>
                  </q-list>
                </q-menu>
              </div>
            </div>
          </q-card-section>
        </q-card>
      </div>
    </div>

    <q-page-sticky position="bottom-right" :offset="[18, 18]">
      <q-btn fab color="primary" icon="add" to="/add" />
    </q-page-sticky>
  </q-page>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useQuasar } from 'quasar'
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf'

import { getImages, deleteImage, saveImage } from 'src/db/vaultDB'
import { openPrivateFolder, readPrivateFile, removePrivateFile } from 'src/services/fileService'
import {
  RECENT_DAYS,
  getAllCategoryNames,
  getAssignableCategoryOptions,
} from 'src/services/categoryService'

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/legacy/build/pdf.worker.min.js',
  import.meta.url,
).toString()

const route = useRoute()
const router = useRouter()
const $q = useQuasar()

const loading = ref(true)
const items = ref([])
const filterBy = ref('All')
const sortBy = ref('recent')
const menuOpenId = ref(null)
const categoryDialogOpen = ref(false)
const categoryDialogItem = ref(null)
const categorySelection = ref('')
const categoryOptions = ref([])
const categoryFilterNames = ref([])

const sortOptions = [
  { label: 'Newest first', value: 'recent' },
  { label: 'Oldest first', value: 'oldest' },
  { label: 'Name (A–Z)', value: 'name_asc' },
  { label: 'Name (Z–A)', value: 'name_desc' },
]

const filterOptions = computed(() => {
  const quick = [
    { label: 'All files', value: 'All' },
    { label: 'Starred', value: 'Starred' },
    { label: `Recent (${RECENT_DAYS} days)`, value: 'Recent' },
    { label: 'Images', value: 'Images' },
    { label: 'Documents', value: 'Documents' },
    { label: 'Uncategorized', value: 'Uncategorized' },
  ]
  const byCategory = categoryFilterNames.value.map((name) => ({
    label: name,
    value: name,
  }))
  return [...quick, ...byCategory]
})

const filteredItems = computed(() => {
  let list = items.value

  switch (filterBy.value) {
    case 'Starred':
      list = list.filter((item) => item.starred)
      break
    case 'Recent': {
      const cutoff = Date.now() - RECENT_DAYS * 24 * 60 * 60 * 1000
      list = list.filter((item) => new Date(item.date).getTime() >= cutoff)
      break
    }
    case 'Images':
      list = list.filter((item) => item.isImage)
      break
    case 'Documents':
      list = list.filter((item) => !item.isImage)
      break
    case 'Uncategorized':
      list = list.filter((item) => !item.category)
      break
    case 'All':
      break
    default:
      list = list.filter((item) => item.category === filterBy.value)
  }

  const sorted = [...list]
  sorted.sort((a, b) => {
    if (sortBy.value === 'name_asc' || sortBy.value === 'name_desc') {
      const cmp = (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' })
      return sortBy.value === 'name_asc' ? cmp : -cmp
    }
    const aTime = new Date(a.date).getTime()
    const bTime = new Date(b.date).getTime()
    return sortBy.value === 'oldest' ? aTime - bTime : bTime - aTime
  })

  return sorted
})

function applyFilterFromRoute() {
  const queryFilter = route.query.filter
  if (typeof queryFilter === 'string' && queryFilter) {
    filterBy.value = queryFilter
  }
}

function resetFilters() {
  filterBy.value = 'All'
  sortBy.value = 'recent'
  if (route.query.filter) {
    router.replace({ path: '/gallery' })
  }
}

async function refreshCategoryLists() {
  categoryFilterNames.value = await getAllCategoryNames()
  categoryOptions.value = await getAssignableCategoryOptions()
}

function onCategoriesUpdated() {
  void refreshCategoryLists()
}

onMounted(async () => {
  applyFilterFromRoute()
  await refreshCategoryLists()
  await loadItems()
  window.addEventListener('categories-updated', onCategoriesUpdated)
})

onBeforeUnmount(() => {
  window.removeEventListener('categories-updated', onCategoriesUpdated)
})

watch(
  () => route.query.filter,
  () => {
    applyFilterFromRoute()
  },
)

async function loadItems() {
  loading.value = true

  const records = await getImages()

  items.value = await Promise.all(
    records.map(async (record) => {
      const rawData = await readPrivateFile(record.file)
      let previewUrl = null

      if (record.mimeType?.startsWith('image/')) {
        previewUrl = `data:${record.mimeType};base64,${rawData}`
      } else if (record.mimeType?.includes('pdf')) {
        try {
          const pdfData = Uint8Array.from(atob(rawData), (c) => c.charCodeAt(0))
          const pdf = await pdfjsLib.getDocument({ data: pdfData }).promise
          const page = await pdf.getPage(1)
          const viewport = page.getViewport({ scale: 1.5 })
          const canvas = document.createElement('canvas')
          const context = canvas.getContext('2d')
          if (context) {
            canvas.width = viewport.width
            canvas.height = viewport.height
            await page.render({ canvasContext: context, viewport }).promise
            previewUrl = canvas.toDataURL('image/png')
          }
        } catch (err) {
          console.log('PDF preview failed:', err)
          previewUrl = null
        }
      }

      return {
        ...record,
        starred: record.starred === true,
        isImage: record.mimeType?.startsWith('image/'),
        previewUrl,
        name: record.name || record.file,
        fileType: record.mimeType
          ? record.mimeType.split('/')[1]?.toUpperCase()
          : record.file.split('.').pop()?.toUpperCase() || 'FILE',
      }
    }),
  )

  loading.value = false
}

function open(id) {
  router.push(`/view/${id}`)
}

function handleMenuToggle(item, isOpen) {
  menuOpenId.value = isOpen ? item.id : null
}

function viewItem(item) {
  menuOpenId.value = null
  open(item.id)
}

function formatDate(value) {
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

async function confirmDelete(item) {
  menuOpenId.value = null
  $q.dialog({
    title: 'Delete file?',
    message: 'This cannot be undone.',
    cancel: true,
    persistent: true,
  }).onOk(async () => {
    await removePrivateFile(item.file)
    await deleteImage(item.id)
    items.value = items.value.filter((entry) => entry.id !== item.id)
    $q.notify({ type: 'positive', message: 'File deleted' })
  })
}

function changeCategory(item) {
  menuOpenId.value = null
  categoryDialogItem.value = item
  categorySelection.value = item.category || ''
  categoryDialogOpen.value = true
}

function cancelCategoryChange() {
  categoryDialogOpen.value = false
  categoryDialogItem.value = null
}

async function saveCategoryChange() {
  if (!categoryDialogItem.value) {
    return
  }

  categoryDialogOpen.value = false

  const item = categoryDialogItem.value
  const option = categorySelection.value

  const updatedRecord = {
    id: item.id,
    file: item.file,
    name: item.name,
    mimeType: item.mimeType,
    category: option,
    date: item.date,
    starred: item.starred === true,
  }

  await saveImage(updatedRecord)
  await loadItems()
  $q.notify({ type: 'positive', message: 'Category updated' })
}

async function toggleStar(item) {
  menuOpenId.value = null
  const starred = !item.starred
  await saveImage({
    id: item.id,
    file: item.file,
    name: item.name,
    mimeType: item.mimeType,
    category: item.category,
    date: item.date,
    starred,
  })
  item.starred = starred
  $q.notify({ type: 'positive', message: starred ? 'Starred' : 'Unstarred' })
}

async function showInFolder() {
  if (filteredItems.value.length === 0) {
    $q.notify({ type: 'warning', message: 'No files to show in folder.' })
    return
  }

  try {
    await openPrivateFolder()
  } catch (err) {
    console.log('Error opening shared Documents folder:', err)
    $q.notify({
      type: 'negative',
      message: err.message || 'Could not open the shared Documents folder.',
    })
  }
}
</script>
