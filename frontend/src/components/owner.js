import { useSyncExternalStore } from 'react'
import { apiLogin, getToken, setToken, clearToken, TOKEN_STORAGE_KEY } from '../api.js'

const listeners = new Set()
let current = !!getToken()
let expiryTimer = 0

const emit = () => listeners.forEach((l) => l())

function scheduleExpiry() {
  clearTimeout(expiryTimer)
  const saved = getToken()
  if (!saved) return
  const ms = Math.min(saved.exp * 1000 - Date.now(), 2 ** 31 - 1)
  expiryTimer = setTimeout(lock, Math.max(ms, 0))
}

function subscribe(cb) {
  listeners.add(cb)
  const onStorage = (e) => {
    if (e.key === TOKEN_STORAGE_KEY) {
      current = !!getToken()
      scheduleExpiry()
      emit()
    }
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(cb)
    window.removeEventListener('storage', onStorage)
  }
}

export function useOwner() {
  return useSyncExternalStore(subscribe, () => current, () => false)
}

// Asks the server to check the passcode. Throws an Error with a readable message if it fails.
export async function unlock(passcode) {
  const { token, expiresIn } = await apiLogin(passcode)
  setToken(token, expiresIn)
  current = true
  scheduleExpiry()
  emit()
}

export function lock() {
  clearTimeout(expiryTimer)
  clearToken()
  current = false
  emit()
}

export function clearAdminParam() {
  const url = new URL(window.location.href)
  if (!url.searchParams.has('admin')) return
  url.searchParams.delete('admin')
  window.history.replaceState(null, '', url.pathname + url.search + url.hash)
}

scheduleExpiry()
