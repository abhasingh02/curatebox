import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useQuasar } from 'quasar'
import { Capacitor } from '@capacitor/core'
import { App } from '@capacitor/app'
import { Browser } from '@capacitor/browser'
import { useAuthStore } from 'src/stores/auth'

const JB_LOGIN_ORIGIN = 'https://jbneotech.com'
const JB_LOGIN_ORIGINS = new Set([JB_LOGIN_ORIGIN, 'https://www.jbneotech.com'])
const LOGIN_COMPLETE_MESSAGE = 'jbneotech-login-complete'
const LOGIN_COMPLETE_ACK_MESSAGE = 'curatebox-login-complete-ack'

export function useJbLogin() {
  const $q = useQuasar()
  const authStore = useAuthStore()
  const isNativeApp = Capacitor.isNativePlatform()
  const loginBusy = ref(false)
  let loginPopup = null
  let appUrlOpenListener = null

  onMounted(() => {
    window.addEventListener('message', handleLoginMessage)
    if (isNativeApp) {
      void App.addListener('appUrlOpen', handleAppUrlOpen)
        .then((listener) => {
          appUrlOpenListener = listener
        })
        .catch((error) => {
          console.error('Could not listen for the JB Neo Tech login return:', error)
          $q.notify({ type: 'negative', message: 'Login return handling is unavailable.' })
        })
    }
  })

  onBeforeUnmount(() => {
    window.removeEventListener('message', handleLoginMessage)
    loginPopup = null
    if (appUrlOpenListener) {
      appUrlOpenListener.remove().catch((error) => {
        console.warn('Could not remove the JB Neo Tech login listener:', error)
      })
    }
  })

  async function handleLoginMessage(event) {
    if (event.data?.type !== LOGIN_COMPLETE_MESSAGE) return
    if (!JB_LOGIN_ORIGINS.has(event.origin)) {
      console.warn('Ignored login handoff from unexpected origin:', event.origin)
      return
    }
    if (event.source !== loginPopup) {
      console.warn('Ignored login handoff from an unexpected window.')
      return
    }

    const hasVerifiedIdentity =
      event.data?.awsVerified === true &&
      typeof event.data.userId === 'string' &&
      event.data.userId.trim().length > 0 &&
      typeof event.data.email === 'string' &&
      event.data.email.trim().length > 0

    if (!hasVerifiedIdentity) {
      acknowledgeLoginPopup(event, false)
      $q.notify({
        type: 'warning',
        message: 'Returned to CurateBox, but AWS could not verify the account details.',
      })
      return
    }

    loginPopup = null
    try {
      const handoffUser =
        event.data.user && typeof event.data.user === 'object' ? event.data.user : {}
      const profile = {
        userId: event.data.userId.trim(),
        name: typeof handoffUser.name === 'string' ? handoffUser.name : '',
        email: event.data.email.trim(),
        picture: typeof handoffUser.picture === 'string' ? handoffUser.picture : '',
        provider: typeof handoffUser.provider === 'string' ? handoffUser.provider : 'google',
        entitlements: event.data.entitlements ?? handoffUser.entitlements ?? [],
      }

      await authStore.login(profile)
      await authStore.fetchEntitlements()
      acknowledgeLoginPopup(event, true)
      $q.notify({
        type: 'positive',
        message: `Signed in to JB Neo Tech as ${profile.email}.`,
      })
    } catch (error) {
      acknowledgeLoginPopup(event, false)
      console.error('Could not save the JB Neo Tech login to CurateBox:', error)
      $q.notify({
        type: 'negative',
        message: error?.message || 'Could not save your JB Neo Tech account in CurateBox.',
      })
    }
  }

  function acknowledgeLoginPopup(event, success) {
    try {
      event.source.postMessage({ type: LOGIN_COMPLETE_ACK_MESSAGE, success }, event.origin)
    } catch (error) {
      console.warn('Could not confirm the JB Neo Tech login handoff:', error)
    }
  }

  async function handleAppUrlOpen({ url }) {
    try {
      const returnUrl = new URL(url)
      if (
        returnUrl.protocol !== 'org.capacitor.quasar.app:' ||
        returnUrl.hostname !== 'auth-complete'
      ) {
        return
      }
    } catch {
      return
    }

    try {
      await Browser.close()
    } catch (error) {
      console.warn('Could not close the JB Neo Tech login browser:', error)
    }

    $q.notify({
      type: 'warning',
      message:
        'Returned to CurateBox, but this native login flow cannot transfer account details. Use CurateBox in a browser to link your account.',
    })
  }

  async function openJbLogin() {
    loginBusy.value = true
    const query = new URLSearchParams({ closeAfterLogin: '1' })
    if (isNativeApp) {
      query.set('nativeReturn', 'curatebox')
    } else {
      query.set('returnOrigin', window.location.origin)
    }

    const loginUrl = `${JB_LOGIN_ORIGIN}/#/login?${query.toString()}`
    if (isNativeApp) {
      try {
        await Browser.open({ url: loginUrl })
      } catch (error) {
        console.error('Could not open JB Neo Tech login:', error)
        $q.notify({ type: 'negative', message: 'Could not open JB Neo Tech login.' })
      } finally {
        loginBusy.value = false
      }
      return
    }

    loginPopup = window.open(loginUrl, 'jbneotech-login', 'popup,width=500,height=700')
    loginBusy.value = false
    if (!loginPopup) {
      $q.notify({
        type: 'warning',
        message: 'The login popup was blocked. Allow popups for CurateBox, then try again.',
      })
    }
  }

  return { openJbLogin, loginBusy }
}
