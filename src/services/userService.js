import { getUserSetting, setUserSetting } from 'src/db/vaultDB'

const PROFILE_NAME_KEY = 'profile-name'
const PROFILE_EMAIL_KEY = 'profile-email'
const AUTO_LOCK_KEY = 'auto-lock'

export async function getUserProfile() {
  return {
    name: (await getUserSetting(PROFILE_NAME_KEY)) || '',
    email: (await getUserSetting(PROFILE_EMAIL_KEY)) || '',
  }
}

export async function saveUserProfile({ name, email }) {
  await setUserSetting(PROFILE_NAME_KEY, name || '')
  await setUserSetting(PROFILE_EMAIL_KEY, email || '')
}

export async function getAutoLockPreference() {
  const value = await getUserSetting(AUTO_LOCK_KEY)
  return value === null || value === undefined ? true : value === true
}

export async function setAutoLockPreference(enabled) {
  return setUserSetting(AUTO_LOCK_KEY, !!enabled)
}
