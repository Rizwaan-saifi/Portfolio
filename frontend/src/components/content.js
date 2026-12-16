import { useSyncExternalStore } from 'react'
import DATA from '../data.js'
import { API_URL, ApiError, apiGet, apiPut, apiDelete, apiUpload } from '../api.js'
import { lock } from './owner.js'

// Education, skills, projects and the resume live in the backend database.
// Until the server answers (or if it is down) the site shows what was last seen, or the
// defaults from src/data.js, so it never looks empty.
const CACHE_KEY = 'portfolio.cache.v2'
const MAX_PDF_BYTES = 5 * 1024 * 1024
export const FILE_NAME = `${DATA.name.replace(/\s+/g, '-')}-Resume.pdf`

const EMPTY = { education: null, skills: null, projects: null, resume: { exists: false } }

function loadCache() {
  try {
    const c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null')
    if (c && typeof c === 'object') {
      return {
        education: Array.isArray(c.education) ? c.education : null,
        skills: c.skills && typeof c.skills === 'object' && !Array.isArray(c.skills) ? c.skills : null,
        projects: Array.isArray(c.projects) ? c.projects : null,
        resume: c.resume && typeof c.resume === 'object' ? c.resume : { exists: false },
      }
    }
  } catch {
    /* ignore */
  }
  return EMPTY
}

function derive(s) {
  const remote = !!s.resume?.exists
  const v = encodeURIComponent(s.resume?.version ?? '')
  const base = `${API_URL}/api/resume`
  return {
    education: s.education ?? DATA.education,
    skills: s.skills ?? DATA.skills,
    projects: s.projects ?? DATA.projects,
    edited: {
      education: s.education != null,
      skills: s.skills != null,
      projects: s.projects != null,
      resume: remote,
    },
    resumeUrl: remote ? `${base}?v=${v}` : DATA.resume,
    resumeDownloadUrl: remote ? `${base}?download=1&v=${v}` : DATA.resume,
  }
}

let server = loadCache()
let state = derive(server)
const listeners = new Set()

function setServer(next) {
  server = next
  state = derive(server)
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(server))
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l())
}

function subscribe(cb) {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

export function useContent() {
  return useSyncExternalStore(subscribe, () => state, () => state)
}

export async function refreshContent() {
  if (!API_URL) return
  try {
    const d = await apiGet('/api/content')
    setServer({
      education: d.education ?? null,
      skills: d.skills ?? null,
      projects: d.projects ?? null,
      resume: d.resume ?? { exists: false },
    })
  } catch {
    /* keep showing what we already have */
  }
}

// ---- owner actions: every one returns { ok: true } or { ok: false, error } ----
async function run(fn) {
  try {
    await fn()
    return { ok: true }
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) lock()
    return { ok: false, error: err.message || 'Something went wrong. Please try again.' }
  }
}

const putKey = (key, value) =>
  run(async () => {
    const saved = await apiPut(`/api/content/${key}`, value)
    setServer({ ...server, [key]: saved })
  })

export const saveEducation = (list) => putKey('education', list)
export const saveSkills = (obj) => putKey('skills', obj)
export const saveProjects = (list) => putKey('projects', list)

export const resetContent = (key) =>
  run(async () => {
    await apiDelete(`/api/content/${key}`)
    setServer({ ...server, [key]: null })
  })

export async function saveResumeFile(file) {
  const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name)
  if (!isPdf) return { ok: false, error: 'Please choose a PDF file.' }
  if (file.size > MAX_PDF_BYTES) return { ok: false, error: 'The PDF must be smaller than 5 MB.' }
  return run(async () => {
    const info = await apiUpload('/api/resume', file)
    setServer({ ...server, resume: info })
  })
}

export const resetResume = () =>
  run(async () => {
    await apiDelete('/api/resume')
    setServer({ ...server, resume: { exists: false } })
  })

// load the latest content now, and again whenever the tab is focused
refreshContent()
window.addEventListener('focus', refreshContent)
