<template>
  <router-view />
</template>

<script setup>
import { onMounted, onBeforeUnmount } from 'vue'
import { lock } from 'src/router/authGuard'

function handleUnload() {
  try {
    lock()
  } catch (err) {
    console.error('Error locking the app on unload:', err)
    // ignore
  }
}

onMounted(() => {
  window.addEventListener('beforeunload', handleUnload)
})

onBeforeUnmount(() => {
  window.removeEventListener('beforeunload', handleUnload)
})
</script>
