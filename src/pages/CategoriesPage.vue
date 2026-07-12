<template>
  <q-page padding>
    <div class="text-h6 q-mb-md">Categories</div>

    <q-banner class="q-mb-md" dense>
      Choose a category to organize your images. Categories are currently static, but they help keep
      the app organized.
    </q-banner>

    <div class="row q-col-gutter-md">
      <div v-for="category in categories" :key="category.name" class="col-12 col-sm-6 col-md-4">
        <q-card clickable bordered v-ripple>
          <q-card-section class="row items-center">
            <q-icon :name="category.icon" class="text-primary" size="32px" />
            <div class="q-ml-sm">
              <div class="text-subtitle1">{{ category.name }}</div>
              <div class="text-caption text-grey">{{ category.description }}</div>
            </div>
          </q-card-section>
        </q-card>
      </div>
    </div>
  </q-page>
</template>

<script setup>
const categories = [
  { name: 'All Images', icon: 'photo_library', description: 'View every saved image.' },
  { name: 'Favorites', icon: 'favorite', description: 'Keep your most important items handy.' },
  { name: 'Receipts', icon: 'receipt', description: 'Store receipts and invoices.' },
  { name: 'Personal', icon: 'person', description: 'Private personal images and notes.' },
  { name: 'Travel', icon: 'flight', description: 'Trips, tickets, and travel documents.' },
  { name: 'Work', icon: 'work', description: 'Work-related documents and photos.' },
]
</script>
