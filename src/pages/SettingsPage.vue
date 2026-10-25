<template>
  <q-page padding>
    <div class="text-h6 q-mb-md">Settings</div>

    <q-card>
      <q-card-section>
        <div class="text-subtitle2 q-mb-sm">Security</div>

        <q-toggle
          v-model="autoLock"
          label="Lock app after 2 minutes of inactivity"
          true-value
          false-value
        />

        <div class="text-caption text-grey q-mt-sm">
          When enabled, the app locks after 2 minutes without activity. Browsing files or opening
          the device folder does not lock the app immediately.
        </div>
      </q-card-section>

      <q-card-actions align="right">
        <q-btn label="Save settings" color="primary" @click="saveSettings" />
      </q-card-actions>
    </q-card>
  </q-page>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useQuasar } from 'quasar'

import { getAutoLockPreference, setAutoLockPreference } from 'src/services/userService'
import { activateSession } from 'src/services/sessionService'
import { isUnlocked } from 'src/router/authGuard'

const $q = useQuasar()
const autoLock = ref(true)

onMounted(async () => {
  autoLock.value = await getAutoLockPreference()
})

async function saveSettings() {
  await setAutoLockPreference(autoLock.value)
  if (isUnlocked) {
    await activateSession()
  }
  window.dispatchEvent(
    new CustomEvent('app-settings-updated', { detail: { autoLock: autoLock.value } }),
  )
  $q.notify({ type: 'positive', message: 'Settings saved' })
}
</script>
