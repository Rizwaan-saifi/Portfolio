import { useEffect, useRef, useState } from 'react'
import DATA from '../data.js'
import DotGrid from '../components/DotGrid.jsx'
import Icon from '../components/Icon.jsx'
import useInView from '../components/useInView.js'
import useModal from '../components/useModal.js'
import { useOwner } from '../components/owner.js'
import { useContent, saveProjects } from '../components/content.js'

const ICON_CHOICES = [
  { value: 'code', label: 'Code' },
  { value: 'chart', label: 'Chart / data' },
  { value: 'layout', label: 'Dashboard' },
  { value: 'calendar', label: 'Calendar' },
]
const EMPTY_FORM = {
  title: '', tag: '', icon: 'code', summary: '', problem: '',
  stack: '', learned: '', live: '', github: '',
}

// only allow plain web links on cards
const safeUrl = (u) => (typeof u === 'string' && /^https?:\/\//i.test(u.trim()) ? u.trim() : '')
const newId = () => `p-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

/* ---------------- Add / edit dialog ---------------- */
function ProjectDialog({ initial, onClose, onSave }) {
  const editing = !!initial
  const [form, setForm] = useState(() =>
    initial
      ? {
          title: initial.title || '',
          tag: initial.tag || '',
          icon: initial.icon || 'code',
          summary: initial.summary || '',
          problem: initial.problem || '',
          stack: (initial.stack || []).join(', '),
          learned: initial.learned || '',
          live: initial.live || '',
          github: initial.github || '',
        }
      : EMPTY_FORM,
  )
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const panelRef = useRef(null)
  const firstRef = useRef(null)

  useModal(panelRef, firstRef, onClose)

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    if (saving) return
    const live = form.live.trim()
    const github = form.github.trim()
    if ((live && !safeUrl(live)) || (github && !safeUrl(github))) {
      setError('Links must start with http:// or https://')
      return
    }
    const stack = form.stack.split(',').map((s) => s.trim()).filter(Boolean)
    if (!stack.length) {
      setError('Add at least one technology, separated by commas.')
      return
    }
    if (stack.length > 20 || stack.some((s) => s.length > 40)) {
      setError('Use up to 20 technologies, each up to 40 characters.')
      return
    }
    setSaving(true)
    setError('')
    const message = await onSave({
      id: initial?.id || newId(),
      title: form.title.trim(),
      tag: form.tag.trim() || 'Project',
      icon: form.icon,
      summary: form.summary.trim(),
      problem: form.problem.trim(),
      stack,
      learned: form.learned.trim(),
      live,
      github,
    })
    if (message) {
      setError(message)
      setSaving(false)
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={panelRef} className="modal" role="dialog" aria-modal="true" aria-labelledby="project-dialog-title">
        <div className="modal-head">
          <h3 id="project-dialog-title" className="modal-title">{editing ? 'Edit project' : 'Add a project'}</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close dialog">
            <Icon name="close" size={18} />
          </button>
        </div>

        <form className="form" onSubmit={submit}>
          <div className="form-row">
            <div className="field">
              <label htmlFor="np-title">Title</label>
              <input id="np-title" ref={firstRef} required maxLength={80} value={form.title} onChange={set('title')} />
            </div>
            <div className="field">
              <label htmlFor="np-tag">Category (optional)</label>
              <input id="np-tag" maxLength={30} placeholder="e.g. Data Science" value={form.tag} onChange={set('tag')} />
            </div>
          </div>

          <div className="field">
            <label htmlFor="np-summary">One-line summary</label>
            <input id="np-summary" required maxLength={140} value={form.summary} onChange={set('summary')} />
          </div>

          <div className="field">
            <label htmlFor="np-problem">Problem it solves</label>
            <textarea id="np-problem" rows="2" maxLength={300} value={form.problem} onChange={set('problem')} />
          </div>

          <div className="field">
            <label htmlFor="np-stack">Tech stack (comma separated)</label>
            <input id="np-stack" required placeholder="Python, FastAPI, React" value={form.stack} onChange={set('stack')} />
          </div>

          <div className="field">
            <label htmlFor="np-learned">What I learned</label>
            <textarea id="np-learned" rows="2" maxLength={300} value={form.learned} onChange={set('learned')} />
          </div>

          <div className="form-row">
            <div className="field">
              <label htmlFor="np-live">Live demo link (optional)</label>
              <input id="np-live" type="url" maxLength={300} placeholder="https://" value={form.live} onChange={set('live')} />
            </div>
            <div className="field">
              <label htmlFor="np-github">GitHub link (optional)</label>
              <input id="np-github" type="url" maxLength={300} placeholder="https://github.com/" value={form.github} onChange={set('github')} />
            </div>
          </div>

          <div className="field">
            <label htmlFor="np-icon">Card icon</label>
            <select id="np-icon" value={form.icon} onChange={set('icon')}>
              {ICON_CHOICES.map((c) => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
          </div>

          <p className="edit-note">Saved to the website database. Everyone sees the change right away.</p>
          <p className="form-error" role="alert">{error}</p>

          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving…' : editing ? 'Save changes' : 'Add project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

/* ---------------- Card ---------------- */
function ProjectCard({ project, index, isNew, isOwner, confirming, onEdit, onRemove }) {
  const number = String(index + 1).padStart(2, '0')
  const titleId = `project-title-${project.id}`
  const live = safeUrl(project.live)
  const github = safeUrl(project.github)
  const stack = Array.isArray(project.stack) ? project.stack : []

  // spotlight that follows the cursor (via CSS variables)
  const handleMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect()
    e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`)
    e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`)
  }

  return (
    <li
      id={`project-item-${project.id}`}
      className={`proj-item${isNew ? ' is-new' : ''}`}
      style={{ '--i': index }}
    >
      <article
        id={`project-card-${project.id}`}
        tabIndex={-1}
        className="proj-card"
        aria-labelledby={titleId}
        onPointerMove={handleMove}
      >
        <div className="proj-spot" aria-hidden="true" />

        <div className="proj-body">
          <div className="proj-top">
            <span className="proj-tag">{project.tag}</span>
            <div className="proj-icon" aria-hidden="true">
              <Icon name={project.icon} size={20} />
            </div>
          </div>

          <h3 id={titleId} className="proj-title">{project.title}</h3>
          <p className="proj-summary">{project.summary}</p>

          {(project.problem || project.learned) && (
            <dl className="proj-details">
              {project.problem && (
                <div>
                  <dt>Problem it solves</dt>
                  <dd>{project.problem}</dd>
                </div>
              )}
              {project.learned && (
                <div>
                  <dt>What I learned</dt>
                  <dd>{project.learned}</dd>
                </div>
              )}
            </dl>
          )}

          {stack.length > 0 && (
            <ul className="chips" aria-label={`Tech stack for ${project.title}`}>
              {stack.map((tech) => (
                <li key={tech} className="chip">{tech}</li>
              ))}
            </ul>
          )}
        </div>

        <div className="proj-bottom">
          <span className="proj-num">{number}</span>
          <div className="proj-links">
            {live && (
              <a className="proj-link" href={live} target="_blank" rel="noopener noreferrer">
                Live demo
                <Icon name="arrow" size={16} strokeWidth={2} />
                <span className="visually-hidden"> of {project.title} (opens in a new tab)</span>
              </a>
            )}
            {github && (
              <a className="proj-link" href={github} target="_blank" rel="noopener noreferrer">
                GitHub
                <Icon name="arrow" size={16} strokeWidth={2} />
                <span className="visually-hidden"> repository for {project.title} (opens in a new tab)</span>
              </a>
            )}
            {isOwner && (
              <>
                <button type="button" className="proj-remove" onClick={(e) => onEdit(project, e.currentTarget)}>
                  <Icon name="edit" size={14} />
                  Edit<span className="visually-hidden"> {project.title}</span>
                </button>
                <button type="button" className="proj-remove" onClick={() => onRemove(project.id)}>
                  <Icon name="trash" size={14} />
                  {confirming ? 'Click again to remove' : 'Remove'}
                  <span className="visually-hidden"> {project.title}</span>
                </button>
              </>
            )}
          </div>
        </div>
      </article>
    </li>
  )
}

/* ---------------- Section ---------------- */
export default function Projects() {
  const owner = useOwner()
  const { projects } = useContent()
  const [headRef, headSeen] = useInView(0.4)
  const [gridRef, gridSeen] = useInView(0.1)
  const [dialog, setDialog] = useState(null) // { project: object | null }
  const [addedId, setAddedId] = useState(null)
  const [confirmId, setConfirmId] = useState(null)
  const [status, setStatus] = useState('')
  const openerRef = useRef(null)

  // projects that came from src/data.js have no id yet, so give them stable ones
  const all = projects.map((p, i) => ({ ...p, id: p.id || `base-${i}` }))

  const openAdd = (e) => {
    openerRef.current = e.currentTarget
    setDialog({ project: null })
  }
  const openEdit = (project, button) => {
    openerRef.current = button
    setDialog({ project })
  }
  const closeDialog = () => {
    setDialog(null)
    openerRef.current?.focus()
  }

  // returns an error message, or null when saved
  const handleSave = async (project) => {
    const exists = all.some((p) => p.id === project.id)
    const next = exists ? all.map((p) => (p.id === project.id ? project : p)) : [...all, project]
    const res = await saveProjects(next)
    if (!res.ok) return res.error
    setStatus(exists ? `Project ${project.title} updated.` : `Project ${project.title} added.`)
    if (exists) {
      closeDialog()
    } else {
      setAddedId(project.id)
      setDialog(null)
    }
    return null
  }

  const handleRemove = async (id) => {
    if (confirmId !== id) {
      setConfirmId(id)
      return
    }
    const res = await saveProjects(all.filter((p) => p.id !== id))
    setConfirmId(null)
    setStatus(res.ok ? 'Project removed.' : res.error)
  }

  // after adding: bring the new card into view and move focus to it
  useEffect(() => {
    if (!addedId) return
    const t = setTimeout(() => {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      document.getElementById(`project-item-${addedId}`)?.scrollIntoView({
        behavior: reduced ? 'auto' : 'smooth',
        block: 'center',
      })
      document.getElementById(`project-card-${addedId}`)?.focus({ preventScroll: true })
    }, 60)
    return () => clearTimeout(t)
  }, [addedId])

  return (
    <section className="projects" aria-labelledby="projects-heading">
      <DotGrid />

      <div className="projects-inner">
        <div className="projects-top">
          <div ref={headRef} className={`projects-head${headSeen ? ' is-visible' : ''}`}>
            <h2 id="projects-heading" className="projects-heading reveal-up">
              {DATA.projectsHeading}
            </h2>
            <p className="projects-intro reveal-up" style={{ '--i': 1 }}>
              {DATA.projectsIntro}
            </p>
          </div>

          {owner && (
            <div className="owner-tools">
              <button type="button" className="btn btn-primary" onClick={openAdd}>
                <Icon name="plus" size={16} strokeWidth={2.25} />
                <span className="btn-icon-gap">Add project</span>
              </button>
              {status && <p className="owner-note" aria-hidden="true">{status}</p>}
            </div>
          )}
        </div>

        <ul
          ref={gridRef}
          className={`proj-grid${gridSeen ? ' is-visible' : ''}`}
          aria-label="Projects"
        >
          {all.map((project, i) => (
            <ProjectCard
              key={project.id}
              project={project}
              index={i}
              isNew={project.id === addedId}
              isOwner={owner}
              confirming={confirmId === project.id}
              onEdit={openEdit}
              onRemove={handleRemove}
            />
          ))}

          {owner && (
            <li className="proj-item" style={{ '--i': all.length }}>
              <button type="button" className="proj-add" onClick={openAdd}>
                <span className="proj-add-icon"><Icon name="plus" size={22} /></span>
                Add a project
              </button>
            </li>
          )}
        </ul>

        {all.length === 0 && !owner && <p className="projects-intro">Projects will appear here soon.</p>}
      </div>

      <p className="visually-hidden" role="status" aria-live="polite">{status}</p>

      {dialog && owner && (
        <ProjectDialog initial={dialog.project} onClose={closeDialog} onSave={handleSave} />
      )}
    </section>
  )
}
