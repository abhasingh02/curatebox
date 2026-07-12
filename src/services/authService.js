import PBKDF2 from 'crypto-js/pbkdf2'
import encBase64 from 'crypto-js/enc-base64'

import { getUserSetting, setUserSetting } from 'src/db/vaultDB'

const PASSWORD_KEY = 'password'
const SALT_KEY = 'password-salt'
const MIN_LENGTH = 5

function generateSalt(length = 16) {
  const array = new Uint8Array(length)
  crypto.getRandomValues(array)
  return Array.from(array)
    .map((b) => ('00' + b.toString(16)).slice(-2))
    .join('')
}

function derivePassword(pass, salt) {
  return PBKDF2(pass, salt, {
    keySize: 256 / 32,
    iterations: 1000,
  }).toString(encBase64)
}

export function validatePassword(pass) {
  if (typeof pass !== 'string') {
    return { valid: false, message: 'Password must be text.' }
  }

  if (pass.length < MIN_LENGTH) {
    return { valid: false, message: `Password must be at least ${MIN_LENGTH} characters.` }
  }

  // if (!/[A-Z]/.test(pass)) {
  //   return { valid: false, message: 'Password must contain at least one uppercase letter.' }
  // }

  // if (!/[a-z]/.test(pass)) {
  //   return { valid: false, message: 'Password must contain at least one lowercase letter.' }
  // }

  if (!/[0-9]/.test(pass)) {
    return { valid: false, message: 'Password must contain at least one number.' }
  }

  // if (!/[!@#$%^&*(),.?":{}|<>]/.test(pass)) {
  //   return { valid: false, message: 'Password must contain at least one symbol.' }
  // }

  return { valid: true }
}

export async function hasPassword() {
  const hash = await getUserSetting(PASSWORD_KEY)
  const salt = await getUserSetting(SALT_KEY)
  return typeof hash === 'string' && hash.length > 0 && typeof salt === 'string' && salt.length > 0
}

export async function savePassword(pass) {
  const { valid, message } = validatePassword(pass)
  if (!valid) {
    throw new Error(message)
  }

  const salt = generateSalt()
  const hash = derivePassword(pass, salt)

  await setUserSetting(PASSWORD_KEY, hash)
  await setUserSetting(SALT_KEY, salt)
}

export async function verifyPassword(pass) {
  const savedHash = await getUserSetting(PASSWORD_KEY)
  const salt = await getUserSetting(SALT_KEY)
  if (!savedHash || !salt) {
    return false
  }
  return savedHash === derivePassword(pass, salt)
}
