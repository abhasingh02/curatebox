import axios from 'axios'
import { setUserSetting } from 'src/db/vaultDB'

const API_URL = import.meta.env.VITE_AWS_API_URL
const GOOGLE_USER_KEY = 'suite-google-user'
const SESSION_TOKEN_KEY = 'curatebox-suite-session-token'
const APP_ID = 'curatebox'

function getApiUrl(path) {
  if (!API_URL) {
    throw new Error('Account services are not configured.')
  }
  return `${API_URL.replace(/\/$/, '')}${path}`
}

export async function linkGoogleAccount(credential) {
  const { data } = await axios.post(getApiUrl('/jb/user/login'), {
    credential,
    provider: 'google',
    appId: APP_ID,
    appName: 'CurateBox',
  })

  const account = data?.user
  const sessionToken = data?.sessionToken
  if (
    typeof account?.userId !== 'string' ||
    typeof account?.email !== 'string' ||
    account.userId.length === 0 ||
    account.email.length === 0 ||
    typeof sessionToken !== 'string' ||
    sessionToken.length === 0
  ) {
    throw new Error('The account service did not return a verified account and session.')
  }

  const user = {
    userId: account.userId,
    name: typeof account.name === 'string' ? account.name : '',
    email: account.email,
    picture: typeof account.picture === 'string' ? account.picture : '',
    provider: 'google',
  }
  try {
    sessionStorage.setItem(SESSION_TOKEN_KEY, sessionToken)
    await setUserSetting(GOOGLE_USER_KEY, user)
  } catch (error) {
    clearSessionToken()
    throw error
  }
  return user
}

export async function setSuiteSignInConsent(userId, consent) {
  await axios.post(getApiUrl('/auth/sso-consent'), {
    userId,
    appId: APP_ID,
    consent,
  }, {
    headers: { Authorization: `Bearer ${getSessionToken()}` },
  })
}

export function getSessionToken() {
  const token = sessionStorage.getItem(SESSION_TOKEN_KEY)
  if (!token) {
    throw new Error('Your suite sign-in has expired. Link your Google account again.')
  }
  return token
}

export function clearSessionToken() {
  sessionStorage.removeItem(SESSION_TOKEN_KEY)
}
