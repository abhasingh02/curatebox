import { hasPassword } from 'src/services/authService'

export let isUnlocked = false

export function unlock() {
  isUnlocked = true
}

export function lock() {
  isUnlocked = false
}

export function setupAuthGuard(router) {
  router.beforeEach(async (to) => {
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
