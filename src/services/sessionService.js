import { getAutoLockPreference } from 'src/services/userService'

const SESSION_UNTIL_KEY = 'curatebox-session-until'
const SESSION_REMAINING_KEY = 'curatebox-session-remaining'
const SESSION_PAUSED_KEY = 'curatebox-session-paused'

export const IDLE_TIMEOUT_MS = 2 * 60 * 1000

function readUntilRaw() {
  if (typeof sessionStorage === 'undefined') {
    return null
  }
  return sessionStorage.getItem(SESSION_UNTIL_KEY)
}

export function clearSession() {
  if (typeof sessionStorage === 'undefined') {
    return
  }
  sessionStorage.removeItem(SESSION_UNTIL_KEY)
  sessionStorage.removeItem(SESSION_REMAINING_KEY)
  sessionStorage.removeItem(SESSION_PAUSED_KEY)
}

export async function activateSession() {
  if (typeof sessionStorage === 'undefined') {
    return
  }

  const autoLock = await getAutoLockPreference()
  if (!autoLock) {
    sessionStorage.setItem(SESSION_UNTIL_KEY, 'never')
    sessionStorage.removeItem(SESSION_REMAINING_KEY)
    sessionStorage.removeItem(SESSION_PAUSED_KEY)
    return
  }

  sessionStorage.setItem(SESSION_UNTIL_KEY, String(Date.now() + IDLE_TIMEOUT_MS))
  sessionStorage.removeItem(SESSION_REMAINING_KEY)
  sessionStorage.removeItem(SESSION_PAUSED_KEY)
}

export async function refreshSessionActivity() {
  const autoLock = await getAutoLockPreference()
  if (!autoLock) {
    return
  }

  if (typeof sessionStorage === 'undefined') {
    return
  }

  if (sessionStorage.getItem(SESSION_PAUSED_KEY) === '1') {
    return
  }

  sessionStorage.setItem(SESSION_UNTIL_KEY, String(Date.now() + IDLE_TIMEOUT_MS))
}

export function isSessionActive() {
  const raw = readUntilRaw()
  if (!raw) {
    return false
  }
  if (raw === 'never') {
    return true
  }
  const until = Number(raw)
  return Number.isFinite(until) && until > Date.now()
}

export function pauseSessionClock() {
  if (typeof sessionStorage === 'undefined') {
    return
  }

  const raw = readUntilRaw()
  if (!raw || raw === 'never') {
    return
  }

  const until = Number(raw)
  if (!Number.isFinite(until)) {
    return
  }

  const remaining = Math.max(0, until - Date.now())
  sessionStorage.setItem(SESSION_REMAINING_KEY, String(remaining))
  sessionStorage.setItem(SESSION_PAUSED_KEY, '1')
}

export function resumeSessionClock() {
  if (typeof sessionStorage === 'undefined') {
    return
  }

  if (sessionStorage.getItem(SESSION_PAUSED_KEY) !== '1') {
    return
  }

  const remaining = Number(sessionStorage.getItem(SESSION_REMAINING_KEY))
  sessionStorage.removeItem(SESSION_PAUSED_KEY)
  sessionStorage.removeItem(SESSION_REMAINING_KEY)

  if (!Number.isFinite(remaining) || remaining <= 0) {
    sessionStorage.removeItem(SESSION_UNTIL_KEY)
    return
  }

  sessionStorage.setItem(SESSION_UNTIL_KEY, String(Date.now() + remaining))
}

export function msUntilSessionExpires() {
  const raw = readUntilRaw()
  if (!raw || raw === 'never') {
    return null
  }
  const until = Number(raw)
  if (!Number.isFinite(until)) {
    return 0
  }
  return Math.max(0, until - Date.now())
}
