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
        </template>
        <div v-else class="text-body2">
          Link your Google account to use the same verified identity across JB Neo Tech apps.
        </div>
        <div v-if="!googleUser && !isNativeApp" ref="googleButton" class="q-mt-md"></div>
        <div v-if="isNativeApp && !googleUser" class="text-caption text-grey q-mt-sm">
          Google account linking is available on the web.
        </div>
        <q-btn
          v-if="googleUser"
          flat
          color="negative"
          label="Unlink Google account"
          class="q-mt-sm"
          :loading="accountBusy"
          @click="unlinkGoogleAccount"
        />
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
          Link a Google account before subscribing.
        </div>
      </q-card-section>
    </q-card>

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
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { useQuasar } from 'quasar'
import { Capacitor } from '@capacitor/core'

import { getAutoLockPreference, setAutoLockPreference } from 'src/services/userService'
import { activateSession } from 'src/services/sessionService'
import { isUnlocked } from 'src/router/authGuard'
import { getUserSetting, setUserSetting } from 'src/db/vaultDB'
import {
  clearSessionToken,
  linkGoogleAccount,
  setSuiteSignInConsent,
} from 'src/services/accountService'
import { startCloudUploadCheckout } from 'src/services/paymentService'

const $q = useQuasar()
const autoLock = ref(true)
const googleUser = ref(null)
const googleButton = ref(null)
const accountBusy = ref(false)
const paymentBusy = ref(false)
const isNativeApp = Capacitor.isNativePlatform()
const GOOGLE_SCRIPT_ID = 'google-identity-services-script'
let googleScript = null

onMounted(async () => {
  try {
    autoLock.value = await getAutoLockPreference()
    googleUser.value = await getUserSetting('suite-google-user')

    if (!googleUser.value && !isNativeApp) {
      await renderGoogleButton()
    }
  } catch (error) {
    $q.notify({
      type: 'negative',
      message: error?.message || 'Unable to load account settings.',
    })
  }
})

onBeforeUnmount(() => {
  googleButton.value?.replaceChildren()
})

function loadGoogleIdentity() {
  if (window.google?.accounts?.id) {
    return Promise.resolve()
  }

  return new Promise((resolve, reject) => {
    googleScript = document.getElementById(GOOGLE_SCRIPT_ID)
    if (!googleScript) {
      googleScript = document.createElement('script')
      googleScript.id = GOOGLE_SCRIPT_ID
      googleScript.src = 'https://accounts.google.com/gsi/client'
      googleScript.async = true
      googleScript.defer = true
      googleScript.addEventListener('load', resolve, { once: true })
      googleScript.addEventListener(
        'error',
        () => reject(new Error('Unable to load Google sign-in.')),
        { once: true },
      )
      document.head.appendChild(googleScript)
      return
    }

    googleScript.addEventListener('load', resolve, { once: true })
    googleScript.addEventListener(
      'error',
      () => reject(new Error('Unable to load Google sign-in.')),
      { once: true },
    )
  })
}

async function renderGoogleButton() {
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID
  if (!clientId) {
    throw new Error('Google sign-in is not configured.')
  }

  await loadGoogleIdentity()
  if (!googleButton.value || !window.google?.accounts?.id) {
    throw new Error('Google sign-in is unavailable.')
  }

  window.google.accounts.id.initialize({
    client_id: clientId,
    callback: handleGoogleCredential,
  })
  window.google.accounts.id.renderButton(googleButton.value, {
    theme: 'outline',
    size: 'large',
    text: 'continue_with',
  })
}

async function handleGoogleCredential(response) {
  if (!response?.credential) {
    $q.notify({ type: 'negative', message: 'Google did not return a sign-in credential.' })
    return
  }

  accountBusy.value = true
  try {
    googleUser.value = await linkGoogleAccount(response.credential)
    $q.notify({ type: 'positive', message: 'Google account linked.' })
    $q.dialog({
      title: 'Sign in across JB apps?',
      message: 'Allow this Google account to be used across JB Neo Tech apps?',
      cancel: { label: 'Not now', flat: true },
      ok: { label: 'Allow', color: 'primary' },
    }).onOk(async () => {
      try {
        await setSuiteSignInConsent(googleUser.value.userId, true)
        $q.notify({ type: 'positive', message: 'Suite sign-in enabled.' })
      } catch (error) {
        $q.notify({
          type: 'negative',
          message: error?.message || 'Could not save suite sign-in consent.',
        })
      }
    })
  } catch (error) {
    $q.notify({
      type: 'negative',
      message: error?.response?.data?.message || error?.message || 'Unable to link Google account.',
    })
  } finally {
    accountBusy.value = false
  }
}

async function unlinkGoogleAccount() {
  accountBusy.value = true
  try {
    await setSuiteSignInConsent(googleUser.value.userId, false)
    await setUserSetting('suite-google-user', null)
    clearSessionToken()
    googleUser.value = null
    window.google?.accounts?.id?.disableAutoSelect()
    await renderGoogleButton()
  } catch (error) {
    $q.notify({
      type: 'negative',
      message: error?.response?.data?.message || error?.message || 'Unable to unlink Google account.',
    })
  } finally {
    accountBusy.value = false
  }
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
