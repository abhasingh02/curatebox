<template>
  <q-page class="flex flex-center">
    <q-card v-if="!checking" style="width: 350px">
      <q-card-section>
        <div class="text-h6 text-center">🔒 Curate Box</div>
      </q-card-section>

      <q-card-section>
        <div class="text-subtitle2 q-mb-md">
          {{ firstTime ? 'Create Password' : 'Enter Password' }}
        </div>

        <q-input v-model="password" type="password" outlined label="Password" />

        <q-input
          v-if="firstTime"
          v-model="confirmPassword"
          type="password"
          outlined
          label="Confirm Password"
          class="q-mt-md"
        />
      </q-card-section>

      <q-card-actions align="right">
        <q-btn color="primary" :label="firstTime ? 'Create' : 'Unlock'" @click="submit" />
      </q-card-actions>
    </q-card>

    <q-spinner v-else color="primary" size="3em" />
  </q-page>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useQuasar } from 'quasar'

import {
  hasPassword,
  savePassword,
  verifyPassword,
  validatePassword,
} from 'src/services/authService'
import { unlock } from 'src/router/authGuard'
import { activateSession } from 'src/services/sessionService'

const router = useRouter()
const $q = useQuasar()

const checking = ref(true)
const firstTime = ref(false)
const password = ref('')
const confirmPassword = ref('')

onMounted(async () => {
  firstTime.value = !(await hasPassword())
  checking.value = false
})

async function submit() {
  if (firstTime.value) {
    const { valid, message } = validatePassword(password.value)
    if (!valid) {
      $q.notify({ type: 'negative', message })
      return
    }

    if (password.value !== confirmPassword.value) {
      $q.notify({ type: 'negative', message: 'Passwords do not match.' })
      return
    }

    try {
      await savePassword(password.value)
      unlock()
      await activateSession()
      router.replace('/gallery')
    } catch (error) {
      $q.notify({ type: 'negative', message: error?.message || 'Unable to save password.' })
    }

    return
  }

  const valid = await verifyPassword(password.value)

  if (valid) {
    unlock()
    await activateSession()
    router.replace('/gallery')
  } else {
    $q.notify({ type: 'negative', message: 'Incorrect password' })
  }
}
</script>
