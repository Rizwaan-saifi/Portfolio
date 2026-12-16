import { useRef, useState } from 'react'
import Icon from './Icon.jsx'
import useModal from './useModal.js'
import { saveEducation, saveSkills, resetContent } from './content.js'

let counter = 0
const nextKey = () => `k${++counter}`

const NOTE = 'Saved to the website database. Everyone sees the change right away.'

function DialogFrame({ titleId, title, onClose, children }) {
  const panelRef = useRef(null)
  const closeRef = useRef(null)
  useModal(panelRef, closeRef, onClose)
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={panelRef} className="modal" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className="modal-head">
          <h3 id={titleId} className="modal-title">{title}</h3>
          <button ref={closeRef} type="button" className="icon-btn" onClick={onClose} aria-label="Close dialog">
            <Icon name="close" size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

/* ---------------- Education ---------------- */
export function EducationEditor({ initial, edited, onClose }) {
  const [items, setItems] = useState(() =>
    initial.map((e) => ({ _k: nextKey(), title: e.title || '', place: e.place || '', period: e.period || '', note: e.note || '' })),
  )
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const setField = (k, field) => (e) =>
    setItems((prev) => prev.map((it) => (it._k === k ? { ...it, [field]: e.target.value } : it)))
  const move = (i, dir) =>
    setItems((prev) => {
      const j = i + dir
      if (j < 0 || j >= prev.length) return prev
      const next = [...prev]
      ;[next[i], next[j]] = [next[j], next[i]]
      return next
    })
  const remove = (k) => setItems((prev) => prev.filter((it) => it._k !== k))
  const add = () => setItems((prev) => [...prev, { _k: nextKey(), title: '', place: '', period: '', note: '' }])

  const clean = () =>
    items
      .map((it) => ({ title: it.title.trim(), place: it.place.trim(), period: it.period.trim(), note: it.note.trim() }))
      .filter((e) => e.title)

  const save = async (e) => {
    e.preventDefault()
    if (saving) return
    const list = clean()
    if (!list.length) {
      setError('Add at least one entry with a title.')
      return
    }
    setSaving(true)
    setError('')
    const res = await saveEducation(list)
    setSaving(false)
    if (!res.ok) {
      setError(res.error)
      return
    }
    onClose()
  }

  const reset = async () => {
    setSaving(true)
    const res = await resetContent('education')
    setSaving(false)
    if (!res.ok) {
      setError(res.error)
      return
    }
    onClose()
  }

  return (
    <DialogFrame titleId="edu-editor-title" title="Edit education" onClose={onClose}>
      <form className="form" onSubmit={save}>
        <div className="edit-list">
          {items.map((it, i) => (
            <fieldset key={it._k} className="edit-item">
              <legend className="visually-hidden">Entry {i + 1}</legend>
              <div className="edit-item-head">
                <span className="edit-item-title">Entry {i + 1}</span>
                <span className="edit-item-actions">
                  <button type="button" className="mini-btn" onClick={() => move(i, -1)} disabled={i === 0}>Up</button>
                  <button type="button" className="mini-btn" onClick={() => move(i, 1)} disabled={i === items.length - 1}>Down</button>
                  <button type="button" className="mini-btn" onClick={() => remove(it._k)}>Remove</button>
                </span>
              </div>
              <div className="field">
                <label htmlFor={`${it._k}-title`}>Course / degree</label>
                <input id={`${it._k}-title`} maxLength={140} value={it.title} onChange={setField(it._k, 'title')} />
              </div>
              <div className="form-row">
                <div className="field">
                  <label htmlFor={`${it._k}-place`}>Institute</label>
                  <input id={`${it._k}-place`} maxLength={160} value={it.place} onChange={setField(it._k, 'place')} />
                </div>
                <div className="field">
                  <label htmlFor={`${it._k}-period`}>Period</label>
                  <input id={`${it._k}-period`} maxLength={60} placeholder="e.g. 2024 – 2026" value={it.period} onChange={setField(it._k, 'period')} />
                </div>
              </div>
              <div className="field">
                <label htmlFor={`${it._k}-note`}>Note (optional)</label>
                <textarea id={`${it._k}-note`} rows="2" maxLength={240} value={it.note} onChange={setField(it._k, 'note')} />
              </div>
            </fieldset>
          ))}
        </div>

        <button type="button" className="btn btn-secondary btn-small add-entry" onClick={add}>
          <Icon name="plus" size={14} strokeWidth={2.25} />
          <span className="btn-icon-gap">Add entry</span>
        </button>

        <p className="edit-note">{NOTE}</p>
        <p className="form-error" role="alert">{error}</p>

        <div className="modal-actions-split">
          <span className="edit-side">
            {edited && (
              <button type="button" className="btn btn-secondary btn-small" onClick={reset} disabled={saving}>
                Reset to original
              </button>
            )}
          </span>
          <span className="edit-side">
            <button type="button" className="btn btn-secondary btn-small" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary btn-small" disabled={saving}>
              {saving ? 'Saving…' : 'Save'}
            </button>
          </span>
        </div>
      </form>
    </DialogFrame>
  )
}

/* ---------------- Skills ---------------- */
export function SkillsEditor({ initial, edited, onClose }) {
  const [groups, setGroups] = useState(() =>
    Object.entries(initial).map(([name, list]) => ({ _k: nextKey(), name, items: list.join(', ') })),
  )
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const setField = (k, field) => (e) =>
    setGroups((prev) => prev.map((g) => (g._k === k ? { ...g, [field]: e.target.value } : g)))
  const remove = (k) => setGroups((prev) => prev.filter((g) => g._k !== k))
  const add = () => setGroups((prev) => [...prev, { _k: nextKey(), name: '', items: '' }])

  const build = () => {
    const obj = {}
    const names = new Set()
    for (const g of groups) {
      const name = g.name.trim()
      const list = g.items.split(',').map((s) => s.trim()).filter(Boolean)
      if (!name || !list.length) continue
      if (names.has(name)) return { duplicate: name }
      names.add(name)
      obj[name] = list
    }
    return { obj }
  }

  const save = async (e) => {
    e.preventDefault()
    if (saving) return
    const { obj, duplicate } = build()
    if (duplicate) {
      setError(`Two groups are named "${duplicate}". Give each group its own name.`)
      return
    }
    if (!Object.keys(obj).length) {
      setError('Add at least one group with a name and some skills.')
      return
    }
    setSaving(true)
    setError('')
    const res = await saveSkills(obj)
    setSaving(false)
    if (!res.ok) {
      setError(res.error)
      return
    }
    onClose()
  }

  const reset = async () => {
    setSaving(true)
    const res = await resetContent('skills')
    setSaving(false)
    if (!res.ok) {
      setError(res.error)
      return
    }
    onClose()
  }

  return (
    <DialogFrame titleId="skills-editor-title" title="Edit skills" onClose={onClose}>
      <form className="form" onSubmit={save}>
        <div className="edit-list">
          {groups.map((g, i) => (
            <fieldset key={g._k} className="edit-item">
              <legend className="visually-hidden">Group {i + 1}</legend>
              <div className="edit-item-head">
                <span className="edit-item-title">Group {i + 1}</span>
                <span className="edit-item-actions">
                  <button type="button" className="mini-btn" onClick={() => remove(g._k)}>Remove</button>
                </span>
              </div>
              <div className="field">
                <label htmlFor={`${g._k}-name`}>Group name</label>
                <input id={`${g._k}-name`} maxLength={40} value={g.name} onChange={setField(g._k, 'name')} />
              </div>
              <div className="field">
                <label htmlFor={`${g._k}-items`}>Skills (comma separated)</label>
                <textarea id={`${g._k}-items`} rows="2" value={g.items} onChange={setField(g._k, 'items')} />
              </div>
            </fieldset>
          ))}
        </div>

        <button type="button" className="btn btn-secondary btn-small add-entry" onClick={add}>
          <Icon name="plus" size={14} strokeWidth={2.25} />
          <span className="btn-icon-gap">Add group</span>
        </button>

        <p className="edit-note">{NOTE}</p>
        <p className="form-error" role="alert">{error}</p>

        <div className="modal-actions-split">
          <span className="edit-side">
            {edited && (
              <button type="button" className="btn btn-secondary btn-small" onClick={reset} disabled={saving}>
                Reset to original
              </button>
            )}
          </span>
          <span className="edit-side">
            <button type="button" className="btn btn-secondary btn-small" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary btn-small" disabled={saving}>
              {saving ? 'Saving…' : 'Save'}
            </button>
          </span>
        </div>
      </form>
    </DialogFrame>
  )
}
