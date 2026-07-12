<template>
  <q-layout view="lHh Lpr lFf">
    <q-drawer v-model="drawerOpen" show-if-above bordered>
      <q-toolbar>
        <q-toolbar-title>Menu</q-toolbar-title>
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

        <q-toolbar-title>Curate Box</q-toolbar-title>

        <q-btn flat dense round icon="lock" aria-label="Lock" @click="lockApp" />
      </q-toolbar>
    </q-header>

    <q-page-container>
      <router-view />
    </q-page-container>
  </q-layout>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { lock } from 'src/router/authGuard'
import { getAutoLockPreference } from 'src/services/userService'

const route = useRoute()
const router = useRouter()
const drawerOpen = ref(false)
const autoLockEnabled = ref(true)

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

function lockApp() {
  lock()
  router.replace('/login')
}

function handleVisibilityChange() {
  if (autoLockEnabled.value && document.visibilityState === 'hidden') {
    lock()
    if (route.path !== '/login') {
      router.replace('/login')
    }
  }
}

function onSettingsUpdated(event) {
  if (event?.detail?.autoLock !== undefined) {
    autoLockEnabled.value = event.detail.autoLock
  }
}

onMounted(async () => {
  autoLockEnabled.value = await getAutoLockPreference()
  document.addEventListener('visibilitychange', handleVisibilityChange)
  window.addEventListener('beforeunload', lock)
  window.addEventListener('app-settings-updated', onSettingsUpdated)
})

onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', handleVisibilityChange)
  window.removeEventListener('beforeunload', lock)
  window.removeEventListener('app-settings-updated', onSettingsUpdated)
})
</script>
