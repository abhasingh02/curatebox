<template>
  <q-layout view="lHh Lpr lFf">
    <q-drawer v-model="drawerOpen" show-if-above bordered :width="280">
      <q-toolbar class="drawer-brand">
        <q-img src="icons/curatebox-logo.svg" alt="" width="42px" height="42px" />
        <q-toolbar-title class="row items-center no-wrap q-gutter-sm text-weight-bold">
          <q-img src="icons/curatebox-logo.svg" alt="" width="34px" height="34px" />
          <span>CurateBox</span>
        </q-toolbar-title>
      </q-toolbar>

      <q-list separator inset>
        <q-item
          clickable
          v-ripple
          @click="navigate('/gallery')"
          :active="route.path === '/gallery'"
        >
          <q-item-section avatar>
            <q-icon name="photo_library" />
          </q-item-section>
          <q-item-section>Gallery</q-item-section>
        </q-item>

        <q-item
          clickable
          v-ripple
          @click="navigate('/add-youtube')"
          :active="route.path === '/add-youtube'"
        >
          <q-item-section avatar>
            <q-icon name="smart_display" />
          </q-item-section>
          <q-item-section>Save YouTube video</q-item-section>
        </q-item>

        <q-item clickable v-ripple @click="navigate('/add')" :active="route.path === '/add'">
          <q-item-section avatar>
            <q-icon name="upload_file" />
          </q-item-section>
          <q-item-section>Save files</q-item-section>
        </q-item>

        <q-item
          clickable
          v-ripple
          @click="navigate('/add-social-link')"
          :active="route.path === '/add-social-link'"
        >
          <q-item-section avatar>
            <q-icon name="link" />
          </q-item-section>
          <q-item-section>Save a link</q-item-section>
        </q-item>

        <q-item
          clickable
          v-ripple
          @click="navigate('/categories')"
          :active="route.path === '/categories'"
        >
          <q-item-section avatar>
            <q-icon name="category" />
          </q-item-section>
          <q-item-section>Categories</q-item-section>
        </q-item>

        <q-item
          clickable
          v-ripple
          @click="navigate('/profile')"
          :active="route.path === '/profile'"
        >
          <q-item-section avatar>
            <q-icon name="person" />
          </q-item-section>
          <q-item-section>Profile</q-item-section>
        </q-item>

        <q-item
          clickable
          v-ripple
          @click="navigate('/settings')"
          :active="route.path === '/settings'"
        >
          <q-item-section avatar>
            <q-icon name="settings" />
          </q-item-section>
          <q-item-section>Settings</q-item-section>
        </q-item>
      </q-list>

      <q-separator spaced />

      <q-list inset>
        <q-item clickable v-ripple @click="logout()">
          <q-item-section avatar>
            <q-icon name="logout" />
          </q-item-section>
          <q-item-section>Log out</q-item-section>
        </q-item>
      </q-list>
    </q-drawer>

    <q-header elevated>
      <q-toolbar>
        <q-btn
          flat
          dense
          round
          icon="menu"
          aria-label="Menu"
          @click="drawerOpen = !drawerOpen"
          v-if="route.path !== '/login'"
        />

        <q-btn
          v-if="showBack"
          flat
          dense
          round
          icon="arrow_back"
          aria-label="Back"
          @click="$router.back()"
        />

        <q-toolbar-title class="text-weight-bold">CurateBox</q-toolbar-title>
      </q-toolbar>
    </q-header>

    <q-page-container>
      <router-view />
    </q-page-container>
  </q-layout>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { lock } from 'src/router/authGuard'

const route = useRoute()
const router = useRouter()
const drawerOpen = ref(false)

const showBack = computed(() => route.path !== '/gallery' && route.path !== '/login')

function navigate(path) {
  drawerOpen.value = false
  router.push(path)
}

function logout() {
  drawerOpen.value = false
  lock()
  router.replace('/login')
}
</script>
