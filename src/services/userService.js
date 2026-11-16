import { getUserSetting, setUserSetting } from 'src/db/vaultDB'

const AUTO_LOCK_KEY = 'auto-lock'

export async function getAutoLockPreference() {
  const value = await getUserSetting(AUTO_LOCK_KEY)
  return value === null || value === undefined ? true : value === true
}

export async function setAutoLockPreference(enabled) {
  return setUserSetting(AUTO_LOCK_KEY, !!enabled)
}
