<template>
  <q-page class="flex flex-center">
    <q-card v-if="!checking" class="login-card">
      <q-card-section class="login-brand">
        <div class="text-h6 text-center row items-center justify-center q-gutter-sm">
          <q-img src="icons/curatebox-logo.svg" alt="" width="62px" height="62px" />
          <div class="text-left">
            <div class="text-h5 text-weight-bold">CurateBox</div>
            <div class="text-caption">Your personal save space</div>
          </div>
        </div>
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

<style scoped>
.login-card {
  width: min(100% - 32px, 390px);
  overflow: hidden;
}

.login-brand {
  padding: 28px 24px;
  color: #fff;
  background: linear-gradient(120deg, #071426, #0d2940);
}

.login-brand .text-caption {
  color: #b9d1e0;
}

.login-card :deep(.q-card__section):not(.login-brand) {
  padding: 24px;
}
</style>
