// Talks to the backend (FastAPI + MongoDB).
export const API_URL = (
  import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? 'http://localhost:8000' : '')
).replace(/\/$/, '')

const TOKEN_KEY = 'portfolio.token.v1'

export function getToken() {
  try {
    const saved = JSON.parse(localStorage.getItem(TOKEN_KEY) || 'null')
    if (saved && saved.token && saved.exp * 1000 > Date.now()) return saved
  } catch {
    /* ignore */
  }
  return null
}

export function setToken(token, expiresIn) {
  try {
    localStorage.setItem(
      TOKEN_KEY,
      JSON.stringify({ token, exp: Math.floor(Date.now() / 1000) + expiresIn }),
    )
  } catch {
    /* ignore */
  }
}

export function clearToken() {
  try {
    localStorage.removeItem(TOKEN_KEY)
  } catch {
    /* ignore */
  }
}

export const TOKEN_STORAGE_KEY = TOKEN_KEY

export class ApiError extends Error {
  constructor(message, status) {
    super(message)
    this.status = status
  }
}

function messageFor(status, detail) {
  if (typeof detail === 'string' && detail) return detail
  if (Array.isArray(detail) && detail[0]?.msg) return String(detail[0].msg).replace(/^Value error, /, '')
  if (status === 401) return 'Your session has ended. Unlock owner mode again.'
  if (status === 413) return 'That file is too large.'
  return 'Something went wrong. Please try again.'
}

async function request(method, path, { json, form, auth = false } = {}) {
  if (!API_URL) throw new ApiError('The website is not connected to a server yet.', 0)

  const headers = {}
  if (auth) {
    const saved = getToken()
    if (!saved) throw new ApiError('Your session has ended. Unlock owner mode again.', 401)
    headers.Authorization = `Bearer ${saved.token}`
  }
  let body
  if (json !== undefined) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(json)
  } else if (form) {
    body = form
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 45000) // a sleeping free server can take a while
  try {
    const res = await fetch(API_URL + path, { method, headers, body, signal: controller.signal })
    const data = await res.json().catch(() => null)
    if (!res.ok) throw new ApiError(messageFor(res.status, data?.detail), res.status)
    return data
  } catch (err) {
    if (err instanceof ApiError) throw err
    throw new ApiError('Could not reach the server. Please check your connection and try again.', 0)
  } finally {
    clearTimeout(timer)
  }
}

export const apiGet = (path) => request('GET', path)
export const apiPost = (path, json) => request('POST', path, { json, auth: true })
export const apiPut = (path, json) => request('PUT', path, { json, auth: true })
export const apiDelete = (path) => request('DELETE', path, { auth: true })
export const apiLogin = (passcode) => request('POST', '/api/auth/login', { json: { passcode } })
export const apiUpload = (path, file) => {
  const form = new FormData()
  form.append('file', file)
  return request('POST', path, { form, auth: true })
}
export const apiUploadFiles = (path, files) => {
  const form = new FormData()
  for (const file of files) form.append('files', file)
  return request('POST', path, { form, auth: true })
}
