import { useSyncExternalStore } from 'react'
import { API_URL, ApiError, apiGet, apiPost, apiPut, apiDelete, apiUploadFiles } from '../api.js'
import { lock } from './owner.js'

const CACHE_KEY = 'portfolio.vlogs.v1'
export const MAX_VLOG_PHOTOS = 12
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024
const MAX_RAW_PHOTO_BYTES = 15 * 1024 * 1024
const MAX_IMAGE_DIM = 1400
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
const ALLOWED_EXT = /\.(jpe?g|png|webp|gif)$/i

function loadCache() {
  try {
    const parsed = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null')
    if (Array.isArray(parsed)) return parsed
  } catch {
    /* ignore */
  }
  return []
}

let vlogs = loadCache()
let loaded = false
const listeners = new Set()

const emit = () => listeners.forEach((l) => l())

function setVlogs(next) {
  vlogs = Array.isArray(next) ? next : []
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(vlogs))
  } catch {
    /* ignore */
  }
  emit()
}

function subscribe(cb) {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

export function useVlogs() {
  const list = useSyncExternalStore(subscribe, () => vlogs, () => vlogs)
  return { vlogs: list, loaded }
}

export function photoUrl(photo) {
  if (!photo?.id) return ''
  return `${API_URL}/api/vlogs/photos/${encodeURIComponent(photo.id)}`
}

const preloadedUrls = new Set()

export function preloadVlogPhotos(vlog, maxCount = MAX_VLOG_PHOTOS) {
  if (!vlog || !Array.isArray(vlog.photos)) return
  vlog.photos.slice(0, maxCount).forEach((photo) => {
    const url = photoUrl(photo)
    if (!url || preloadedUrls.has(url)) return
    preloadedUrls.add(url)
    const img = new Image()
    img.decoding = 'async'
    img.src = url
  })
}

export function todayIso() {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function formatVlogDate(dateStr, createdAt) {
  let d = null
  if (typeof dateStr === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const [y, m, day] = dateStr.split('-').map(Number)
    d = new Date(y, m - 1, day)
  } else if (createdAt) {
    d = new Date(createdAt)
  }
  if (!d || Number.isNaN(d.getTime())) return dateStr || ''
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function validatePhotoFiles(fileList, existingCount = 0) {
  const files = Array.from(fileList || [])
  if (!files.length) return { files: [], error: '' }
  if (existingCount + files.length > MAX_VLOG_PHOTOS) {
    return { files: [], error: `Each vlog can have up to ${MAX_VLOG_PHOTOS} photos.` }
  }
  for (const file of files) {
    const validType = ALLOWED_TYPES.has(file.type) || ALLOWED_EXT.test(file.name)
    if (!validType) {
      return { files: [], error: `"${file.name}" is not a supported image (use JPG, PNG, WebP, or GIF).` }
    }
    if (file.size > MAX_RAW_PHOTO_BYTES) {
      return { files: [], error: `"${file.name}" is too large (max 15 MB before optimization).` }
    }
  }
  return { files, error: '' }
}

function loadImageElement(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Could not decode image'))
    }
    img.src = url
  })
}

/**
 * Resizes & compresses new vlog photos client-side (WebP/JPEG, max 1400px)
 * so they load quickly on mobile without hurting visual quality.
 */
async function compressPhotoFile(file) {
  // Keep GIFs untouched so animations are preserved
  if (file.type === 'image/gif' || /\.gif$/i.test(file.name)) return file
  // Skip tiny already-optimized images
  if (file.size <= 220 * 1024 && (file.type === 'image/webp' || file.type === 'image/jpeg')) return file

  try {
    const img = await loadImageElement(file)
    const srcW = img.naturalWidth || img.width
    const srcH = img.naturalHeight || img.height
    if (!srcW || !srcH) return file

    const scale = Math.min(1, MAX_IMAGE_DIM / Math.max(srcW, srcH))
    const targetW = Math.max(1, Math.round(srcW * scale))
    const targetH = Math.max(1, Math.round(srcH * scale))

    const canvas = document.createElement('canvas')
    canvas.width = targetW
    canvas.height = targetH
    const ctx = canvas.getContext('2d')
    if (!ctx) return file
    ctx.drawImage(img, 0, 0, targetW, targetH)

    const blob = await new Promise((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/webp', 0.82),
    )
    const finalBlob =
      blob && blob.type === 'image/webp'
        ? blob
        : await new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.84))

    if (!finalBlob || (finalBlob.size >= file.size && scale === 1)) return file
    const ext = finalBlob.type === 'image/webp' ? '.webp' : '.jpg'
    const baseName = file.name.replace(/\.[^.]+$/, '') || 'photo'
    return new File([finalBlob], `${baseName}${ext}`, { type: finalBlob.type })
  } catch {
    return file
  }
}

async function preparePhotos(files) {
  const out = await Promise.all(files.map(compressPhotoFile))
  for (const f of out) {
    if (f.size > MAX_PHOTO_BYTES) {
      throw new Error(`"${f.name}" is still larger than 5 MB after optimization.`)
    }
  }
  return out
}

export async function refreshVlogs() {
  if (!API_URL) {
    loaded = true
    emit()
    return
  }
  try {
    const list = await apiGet('/api/vlogs')
    loaded = true
    setVlogs(list)
  } catch {
    loaded = true
    emit()
  }
}

async function run(fn) {
  try {
    const data = await fn()
    return { ok: true, data }
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) lock()
    return { ok: false, error: err.message || 'Something went wrong. Please try again.' }
  }
}

export async function createVlog(body, newFiles = []) {
  return run(async () => {
    const readyFiles = newFiles.length ? await preparePhotos(newFiles) : []
    let saved = await apiPost('/api/vlogs', body)
    if (readyFiles.length) {
      try {
        saved = await apiUploadFiles(`/api/vlogs/${encodeURIComponent(saved.id)}/photos`, readyFiles)
      } catch (err) {
        // Keep the created vlog in state even if photo upload failed, and surface the error
        setVlogs([saved, ...vlogs.filter((v) => v.id !== saved.id)])
        throw err
      }
    }
    setVlogs([saved, ...vlogs.filter((v) => v.id !== saved.id)])
    return saved
  })
}

export async function updateVlog(vlogId, body, newFiles = [], removedPhotoIds = []) {
  return run(async () => {
    const readyFiles = newFiles.length ? await preparePhotos(newFiles) : []
    let saved = await apiPut(`/api/vlogs/${encodeURIComponent(vlogId)}`, body)
    for (const pid of removedPhotoIds) {
      saved = await apiDelete(`/api/vlogs/${encodeURIComponent(vlogId)}/photos/${encodeURIComponent(pid)}`)
    }
    if (readyFiles.length) {
      saved = await apiUploadFiles(`/api/vlogs/${encodeURIComponent(vlogId)}/photos`, readyFiles)
    }
    setVlogs(vlogs.map((v) => (v.id === saved.id ? saved : v)))
    return saved
  })
}

export async function deleteVlog(vlogId) {
  return run(async () => {
    await apiDelete(`/api/vlogs/${encodeURIComponent(vlogId)}`)
    setVlogs(vlogs.filter((v) => v.id !== vlogId))
    return true
  })
}

refreshVlogs()
window.addEventListener('focus', refreshVlogs)
