<template>
  <q-page padding>
    <div class="text-h6 q-mb-md">Settings</div>

    <q-card class="q-mb-md">
      <q-card-section>
        <div class="text-subtitle2 q-mb-sm">JB Neo Tech account</div>
        <template v-if="googleUser">
          <div class="row items-center q-gutter-sm">
            <q-avatar v-if="googleUser.picture" size="40px">
              <img :src="googleUser.picture" alt="" />
            </q-avatar>
            <div>
              <div>{{ googleUser.name || googleUser.email }}</div>
              <div class="text-caption text-grey">{{ googleUser.email }}</div>
            </div>
          </div>
          <div class="text-caption text-grey q-mt-sm">
            Google is linked to your suite account. Your CurateBox vault still requires its local
            password.
          </div>
          <q-btn
            flat
            color="negative"
            label="Sign out of Google"
            class="q-mt-sm"
            @click="signOutOfGoogle"
          />
          <div class="text-caption text-grey q-mt-xs">
            This removes the linked account from CurateBox; it does not sign you out of Google in
            other apps or browser tabs.
          </div>
        </template>
        <div v-else>
          <div class="text-body2">
            Sign in with your JB Neo Tech account to enable account features in CurateBox.
          </div>
          <q-btn
            color="primary"
            icon="login"
            label="Sign in with Google"
            class="q-mt-md"
            :loading="loginBusy"
            :disable="loginBusy"
            @click="openJbLogin"
          />
        </div>
      </q-card-section>
    </q-card>

    <q-card class="q-mb-md">
      <q-card-section>
        <div class="text-subtitle2">Cloud upload</div>
        <div class="text-body2 q-mt-sm">
          Subscribe to enable cloud upload for your CurateBox account. The price and currency are
          provided by the payment service at checkout.
        </div>
        <div class="text-caption text-grey q-mt-sm">
          AWS upload and subscription activation must be enabled in the backend before this plan
          provides cloud storage.
        </div>
        <div v-if="isNativeApp" class="text-caption text-grey q-mt-sm">
          Razorpay checkout is available on the web only.
        </div>
        <q-btn
          v-else
          color="primary"
          label="Subscribe to cloud upload"
          class="q-mt-md"
          :disable="!googleUser || paymentBusy"
          :loading="paymentBusy"
          @click="subscribeToCloudUpload"
        />
        <div v-if="!googleUser && !isNativeApp" class="text-caption text-grey q-mt-sm">
          Sign in from the Gallery page before subscribing.
        </div>
      </q-card-section>
    </q-card>

    <q-card>
      <q-card-section>
        <div class="text-subtitle2 q-mb-sm">Security</div>

        <q-toggle
          v-model="autoLock"
          :true-value="true"
          :false-value="false"
          label="Lock app after 2 minutes of inactivity"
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
import { ref, computed, onMounted } from 'vue'
import { useQuasar } from 'quasar'
import { Capacitor } from '@capacitor/core'

import { useAuthStore } from 'src/stores/auth'
import { getAutoLockPreference, setAutoLockPreference } from 'src/services/userService'
import { activateSession } from 'src/services/sessionService'
import { isUnlocked } from 'src/router/authGuard'
import { getUserSetting, setUserSetting } from 'src/db/vaultDB'
import { startCloudUploadCheckout } from 'src/services/paymentService'
import { useJbLogin } from 'src/composables/useJbLogin'

const $q = useQuasar()
const authStore = useAuthStore()
const { openJbLogin, loginBusy } = useJbLogin()
const autoLock = ref(true)
const googleUser = computed(() => authStore.user)
const paymentBusy = ref(false)
const isNativeApp = Capacitor.isNativePlatform()

onMounted(async () => {
  try {
    autoLock.value = await getAutoLockPreference()
    await authStore.initAuth()

    if (!googleUser.value) {
      const legacyUser = await getUserSetting('suite-google-user')
      if (legacyUser?.userId && legacyUser?.email) {
        await authStore.login({ ...legacyUser, entitlements: [] })
        await setUserSetting('suite-google-user', null)
      }
    }
  } catch (error) {
    $q.notify({
      type: 'negative',
      message: error?.message || 'Unable to load account settings.',
    })
  }
})

function signOutOfGoogle() {
  $q.dialog({
    title: 'Sign out of Google?',
    message: 'Remove the linked Google account from CurateBox?',
    cancel: true,
    persistent: true,
  }).onOk(async () => {
    try {
      await authStore.logout()
      await setUserSetting('suite-google-user', null)
      $q.notify({ type: 'positive', message: 'Google account removed from CurateBox.' })
    } catch (error) {
      console.error('Could not sign out the linked Google account:', error)
      $q.notify({
        type: 'negative',
        message: error?.message || 'Could not remove the linked Google account.',
      })
    }
  })
}

async function subscribeToCloudUpload() {
  if (!googleUser.value || isNativeApp) {
    return
  }

  paymentBusy.value = true
  try {
    await startCloudUploadCheckout(
      googleUser.value,
      () => {
        paymentBusy.value = false
        $q.notify({ type: 'positive', message: 'Payment verified successfully.' })
      },
      (error) => {
        paymentBusy.value = false
        $q.notify({
          type: 'negative',
          message:
            error?.response?.data?.message ||
            error?.message ||
            'Payment verification failed. Please contact support if you were charged.',
          timeout: 0,
        })
      },
    )
  } catch (error) {
    paymentBusy.value = false
    $q.notify({
      type: 'negative',
      message:
        error?.response?.data?.message ||
        error?.message ||
        'Could not start payment. Please try again.',
    })
  }
}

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
