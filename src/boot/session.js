import { boot } from 'quasar/wrappers'
import { Capacitor } from '@capacitor/core'

import { isUnlocked, lock } from 'src/router/authGuard'
import {
  isSessionActive,
  pauseSessionClock,
  refreshSessionActivity,
  resumeSessionClock,
} from 'src/services/sessionService'
import { getAutoLockPreference } from 'src/services/userService'

const ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'touchstart', 'scroll']

export default boot(({ router }) => {
  if (typeof window === 'undefined') {
    return
  }

  let idleTimer = null
  let autoLockEnabled = true

  async function syncAutoLockPreference() {
    autoLockEnabled = await getAutoLockPreference()
  }

  function clearIdleTimer() {
    if (idleTimer !== null) {
      window.clearTimeout(idleTimer)
      idleTimer = null
    }
  }

  async function lockFromIdle() {
    if (!isUnlocked || !autoLockEnabled) {
      return
    }
    if (!isSessionActive()) {
      lock()
      await router.replace('/login')
    }
  }

  function scheduleIdleCheck() {
    clearIdleTimer()
    if (!isUnlocked || !autoLockEnabled) {
      return
    }

    idleTimer = window.setTimeout(async () => {
      await lockFromIdle()
      if (isUnlocked) {
        scheduleIdleCheck()
      }
    }, 1000)
  }

  async function onUserActivity() {
    if (!isUnlocked || !autoLockEnabled) {
      return
    }
    await refreshSessionActivity()
    scheduleIdleCheck()
  }

  async function onAppHidden() {
    pauseSessionClock()
    clearIdleTimer()
  }

  async function onAppVisible() {
    resumeSessionClock()
    await syncAutoLockPreference()

    if (isUnlocked && !isSessionActive()) {
      lock()
      await router.replace('/login')
      return
    }

    if (isUnlocked && autoLockEnabled) {
      scheduleIdleCheck()
    }
  }

  function onSettingsUpdated(event) {
    if (event?.detail?.autoLock !== undefined) {
      autoLockEnabled = event.detail.autoLock
      if (!autoLockEnabled) {
        clearIdleTimer()
      } else if (isUnlocked) {
        void refreshSessionActivity().then(scheduleIdleCheck)
      }
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      void onAppHidden()
    } else {
      void onAppVisible()
    }
  })

  ACTIVITY_EVENTS.forEach((eventName) => {
    window.addEventListener(eventName, onUserActivity, { passive: true })
  })

  window.addEventListener('app-settings-updated', onSettingsUpdated)

  void syncAutoLockPreference().then(() => {
    if (document.visibilityState !== 'hidden' && isUnlocked && autoLockEnabled) {
      scheduleIdleCheck()
    }
  })

  if (Capacitor.isNativePlatform()) {
    void import('@capacitor/app')
      .then(({ App }) => {
        App.addListener('appStateChange', ({ isActive }) => {
          if (isActive) {
            void onAppVisible()
          } else {
            void onAppHidden()
          }
        })
      })
      .catch(() => {
        // Capacitor App plugin unavailable in this build.
      })
  }

})
