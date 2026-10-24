import { hasPassword } from 'src/services/authService'
import { clearSession, isSessionActive, resumeSessionClock } from 'src/services/sessionService'

export let isUnlocked = false

export function unlock() {
  isUnlocked = true
}

export function lock() {
  isUnlocked = false
  clearSession()
}

export function setupAuthGuard(router) {
  router.beforeEach(async (to) => {
    resumeSessionClock()
    if (!isUnlocked && isSessionActive()) {
      isUnlocked = true
    }

    const passwordExists = await hasPassword()
    const goingToLogin = to.path === '/login'

    if (!passwordExists) {
      isUnlocked = false
      return goingToLogin ? true : { path: '/login' }
    }

    if (goingToLogin && isUnlocked) {
      return { path: '/gallery' }
    }

    if (to.meta.requiresAuth && !isUnlocked) {
      return { path: '/login' }
    }

    return true
  })
}
