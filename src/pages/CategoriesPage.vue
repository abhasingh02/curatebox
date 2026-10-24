<template>
  <q-page padding>
    <div class="text-h6 q-mb-md">Categories</div>

    <q-banner class="q-mb-md" dense>
      Tap a category to filter the gallery. Use the plus button to add your own categories.
    </q-banner>

    <div class="row q-col-gutter-md">
      <div v-for="category in categories" :key="category.name" class="col-12 col-sm-6 col-md-4">
        <q-card clickable bordered v-ripple @click="openInGallery(category.name)">
          <q-card-section class="row items-center no-wrap">
            <q-icon :name="category.icon" class="text-primary" size="32px" />
            <div class="q-ml-sm col">
              <div class="text-subtitle1">{{ category.name }}</div>
              <div class="text-caption text-grey">{{ category.description }}</div>
            </div>
            <q-btn
              v-if="category.custom"
              flat
              round
              dense
              icon="delete"
              color="negative"
              aria-label="Delete category"
              @click.stop="confirmDeleteCategory(category.name)"
            />
          </q-card-section>
        </q-card>
      </div>
    </div>

    <q-dialog v-model="addDialogOpen">
      <q-card style="min-width: 320px">
        <q-card-section>
          <div class="text-h6">New category</div>
          <q-input
            v-model="newCategoryName"
            class="q-mt-md"
            outlined
            dense
            label="Category name"
            maxlength="40"
            autofocus
            @keyup.enter="saveNewCategory"
          />
        </q-card-section>
        <q-card-actions align="right">
          <q-btn flat label="Cancel" color="primary" v-close-popup />
          <q-btn flat label="Add" color="primary" :loading="saving" @click="saveNewCategory" />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <q-page-sticky position="bottom-right" :offset="[18, 88]">
      <q-btn fab color="primary" icon="add" aria-label="Add category" @click="openAddDialog" />
    </q-page-sticky>
  </q-page>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { useQuasar } from 'quasar'

import {
  addCustomCategory,
  getAllCategories,
  removeCustomCategory,
} from 'src/services/categoryService'

const router = useRouter()
const $q = useQuasar()

const categories = ref([])
const addDialogOpen = ref(false)
const newCategoryName = ref('')
const saving = ref(false)

async function loadCategories() {
  categories.value = await getAllCategories()
}

function openAddDialog() {
  newCategoryName.value = ''
  addDialogOpen.value = true
}

async function saveNewCategory() {
  saving.value = true
  try {
    await addCustomCategory(newCategoryName.value)
    addDialogOpen.value = false
    await loadCategories()
    $q.notify({ type: 'positive', message: 'Category added' })
  } catch (error) {
    $q.notify({ type: 'negative', message: error?.message || 'Could not add category.' })
  } finally {
    saving.value = false
  }
}

function openInGallery(categoryName) {
  router.push({ path: '/gallery', query: { filter: categoryName } })
}

function confirmDeleteCategory(name) {
  $q.dialog({
    title: 'Delete category?',
    message: `Remove "${name}" from your list. Files already tagged with it keep their label.`,
    cancel: true,
    persistent: true,
  }).onOk(async () => {
    await removeCustomCategory(name)
    await loadCategories()
    $q.notify({ type: 'positive', message: 'Category removed' })
  })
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
</script>
