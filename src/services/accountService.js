const SESSION_TOKEN_KEY = 'curatebox-suite-session-token'

export function getSessionToken() {
  const token = sessionStorage.getItem(SESSION_TOKEN_KEY)
  if (!token) {
    throw new Error('A payment session is unavailable. Please try again later.')
  }
  return token
}
