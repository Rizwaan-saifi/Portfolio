import { useEffect, useRef, useState } from 'react'
import DATA from '../data.js'
import Icon from '../components/Icon.jsx'
import useInView from '../components/useInView.js'
import useModal from '../components/useModal.js'
import { useOwner } from '../components/owner.js'
import {
  MAX_VLOG_PHOTOS,
  createVlog,
  deleteVlog,
  formatVlogDate,
  photoUrl,
  preloadVlogPhotos,
  todayIso,
  updateVlog,
  useVlogs,
  validatePhotoFiles,
} from '../components/vlogs.js'

/* ---------------- Fast image with shimmer skeleton ---------------- */
function SmoothPhoto({ src, alt, priority = false, className = '', draggable = false }) {
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)
  const imgRef = useRef(null)

  useEffect(() => {
    if (imgRef.current?.complete && imgRef.current.naturalWidth > 0) {
      setLoaded(true)
    } else {
      setLoaded(false)
      setFailed(false)
    }
  }, [src])

  if (!src || failed) {
    return (
      <div className={`vlog-img-fallback ${className}`} aria-hidden="true">
        <Icon name="image" size={20} strokeWidth={1.5} />
      </div>
    )
  }

  return (
    <span className={`vlog-img-shell${loaded ? ' is-loaded' : ''} ${className}`}>
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        loading="eager"
        decoding="async"
        fetchpriority={priority ? 'high' : 'auto'}
        draggable={draggable}
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
      />
    </span>
  )
}

/* ---------------- Add / edit dialog ---------------- */
function VlogDialog({ initial, onClose, onSaved }) {
  const editing = !!initial
  const [form, setForm] = useState(() =>
    initial
      ? {
          title: initial.title || '',
          summary: initial.summary || '',
          description: initial.description || '',
          thoughts: initial.thoughts || '',
          date: initial.date || todayIso(),
        }
      : {
          title: '',
          summary: '',
          description: '',
          thoughts: '',
          date: todayIso(),
        },
  )
  const [existingPhotos, setExistingPhotos] = useState(() => initial?.photos || [])
  const [removedPhotoIds, setRemovedPhotoIds] = useState([])
  const [newPhotos, setNewPhotos] = useState([]) // [{ id, file, previewUrl }]
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const panelRef = useRef(null)
  const firstRef = useRef(null)
  const fileRef = useRef(null)
  const previewUrlsRef = useRef(new Set())

  useModal(panelRef, firstRef, onClose)

  useEffect(() => {
    const urls = previewUrlsRef.current
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url))
      urls.clear()
    }
  }, [])

  const totalPhotos = existingPhotos.length + newPhotos.length
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value })

  const handleFiles = (e) => {
    const { files, error: fileError } = validatePhotoFiles(e.target.files, totalPhotos)
    e.target.value = ''
    if (fileError) {
      setError(fileError)
      return
    }
    setError('')
    const added = files.map((file) => {
      const previewUrl = URL.createObjectURL(file)
      previewUrlsRef.current.add(previewUrl)
      return {
        id: `new-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        previewUrl,
      }
    })
    setNewPhotos((prev) => [...prev, ...added])
  }

  const removeExisting = (photoId) => {
    setExistingPhotos((prev) => prev.filter((p) => p.id !== photoId))
    setRemovedPhotoIds((prev) => (prev.includes(photoId) ? prev : [...prev, photoId]))
  }

  const removeNew = (item) => {
    URL.revokeObjectURL(item.previewUrl)
    previewUrlsRef.current.delete(item.previewUrl)
    setNewPhotos((prev) => prev.filter((p) => p.id !== item.id))
  }

  const submit = async (e) => {
    e.preventDefault()
    if (saving) return
    const payload = {
      title: form.title.trim(),
      summary: form.summary.trim(),
      description: form.description.trim(),
      thoughts: form.thoughts.trim(),
      date: form.date || todayIso(),
    }
    if (!payload.title || !payload.summary) {
      setError('Please add both a title and a short summary.')
      return
    }

    setSaving(true)
    setError('')
    const filesToUpload = newPhotos.map((p) => p.file)
    const res = editing
      ? await updateVlog(initial.id, payload, filesToUpload, removedPhotoIds)
      : await createVlog(payload, filesToUpload)

    if (!res.ok) {
      setError(res.error)
      setSaving(false)
      return
    }
    onSaved(res.data, editing)
  }

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={panelRef}
        className="modal vlog-editor-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="vlog-dialog-title"
      >
        <div className="modal-head">
          <h3 id="vlog-dialog-title" className="modal-title">
            {editing ? 'Edit vlog' : 'Write a new vlog'}
          </h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close dialog">
            <Icon name="close" size={18} />
          </button>
        </div>

        <form className="form" onSubmit={submit}>
          <div className="form-row">
            <div className="field">
              <label htmlFor="vlog-title">Title</label>
              <input
                id="vlog-title"
                ref={firstRef}
                required
                maxLength={120}
                placeholder="e.g. First week at IIT Dharwad"
                value={form.title}
                onChange={set('title')}
              />
            </div>
            <div className="field">
              <label htmlFor="vlog-date">Date</label>
              <input
                id="vlog-date"
                type="date"
                value={form.date}
                onChange={set('date')}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="vlog-summary">Summary</label>
            <input
              id="vlog-summary"
              required
              maxLength={300}
              placeholder="A short summary shown on the card and at the top of the vlog"
              value={form.summary}
              onChange={set('summary')}
            />
          </div>

          <div className="field">
            <label htmlFor="vlog-description">Description</label>
            <textarea
              id="vlog-description"
              rows="4"
              maxLength={4000}
              placeholder="Write what this vlog is about..."
              value={form.description}
              onChange={set('description')}
            />
          </div>

          <div className="field">
            <label htmlFor="vlog-thoughts">My thoughts</label>
            <textarea
              id="vlog-thoughts"
              rows="3"
              maxLength={2000}
              placeholder="Share your reflection, takeaways, or feelings..."
              value={form.thoughts}
              onChange={set('thoughts')}
            />
          </div>

          <div className="field">
            <div className="vlog-photo-label-row">
              <label htmlFor="vlog-photos">Photos (multiple allowed)</label>
              <span className="vlog-photo-count">
                {totalPhotos} / {MAX_VLOG_PHOTOS}
              </span>
            </div>

            <input
              ref={fileRef}
              id="vlog-photos"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              multiple
              hidden
              onChange={handleFiles}
            />

            <button
              type="button"
              className="btn btn-secondary btn-small"
              onClick={() => fileRef.current?.click()}
              disabled={totalPhotos >= MAX_VLOG_PHOTOS || saving}
            >
              <Icon name="upload" size={14} strokeWidth={2.2} />
              <span className="btn-icon-gap">Add photos</span>
            </button>

            {(existingPhotos.length > 0 || newPhotos.length > 0) && (
              <ul className="vlog-preview-grid" aria-label="Selected photos">
                {existingPhotos.map((photo, idx) => (
                  <li key={photo.id} className="vlog-preview-item">
                    <img src={photoUrl(photo)} alt={`Existing photo ${idx + 1}`} />
                    <button
                      type="button"
                      className="vlog-preview-remove"
                      onClick={() => removeExisting(photo.id)}
                      aria-label={`Remove existing photo ${idx + 1}`}
                    >
                      <Icon name="close" size={14} />
                    </button>
                  </li>
                ))}
                {newPhotos.map((item, idx) => (
                  <li key={item.id} className="vlog-preview-item is-new-upload">
                    <img src={item.previewUrl} alt={`New photo ${idx + 1}`} />
                    <button
                      type="button"
                      className="vlog-preview-remove"
                      onClick={() => removeNew(item)}
                      aria-label={`Remove new photo ${idx + 1}`}
                    >
                      <Icon name="close" size={14} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <p className="edit-note">
            Photos and text are saved in the database. Everyone sees them right away.
          </p>
          <p className="form-error" role="alert">{error}</p>

          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving…' : editing ? 'Save changes' : 'Publish vlog'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

/* ---------------- Fullscreen centered viewer ---------------- */
function VlogViewer({ vlog, isOwner, onClose, onEdit, onDelete }) {
  const photos = Array.isArray(vlog.photos) ? vlog.photos : []
  const [index, setIndex] = useState(0)
  const [dragOffset, setDragOffset] = useState(0)
  const [dragging, setDragging] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const panelRef = useRef(null)
  const closeRef = useRef(null)
  const pointerStartX = useRef(null)
  const activePointerId = useRef(null)

  useModal(panelRef, closeRef, onClose)

  useEffect(() => {
    setIndex(0)
    setConfirmDelete(false)
    preloadVlogPhotos(vlog)
  }, [vlog.id])

  const hasMultiple = photos.length > 1
  const goPrev = () => setIndex((i) => (photos.length ? (i - 1 + photos.length) % photos.length : 0))
  const goNext = () => setIndex((i) => (photos.length ? (i + 1) % photos.length : 0))

  useEffect(() => {
    if (!hasMultiple) return
    const onKey = (e) => {
      if (e.key === 'ArrowLeft') goPrev()
      else if (e.key === 'ArrowRight') goNext()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [hasMultiple, photos.length])

  const onPointerDown = (e) => {
    if (!hasMultiple) return
    if (e.target.closest('button')) return
    pointerStartX.current = e.clientX
    activePointerId.current = e.pointerId
    setDragging(true)
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }

  const onPointerMove = (e) => {
    if (pointerStartX.current === null || activePointerId.current !== e.pointerId) return
    setDragOffset(e.clientX - pointerStartX.current)
  }

  const finishDrag = (e) => {
    if (pointerStartX.current === null || activePointerId.current !== e.pointerId) return
    const delta = e.clientX - pointerStartX.current
    if (delta <= -50) goNext()
    else if (delta >= 50) goPrev()
    pointerStartX.current = null
    activePointerId.current = null
    setDragging(false)
    setDragOffset(0)
  }

  const handleDelete = () => {
    if (!confirmDelete) {
      setConfirmDelete(true)
      return
    }
    onDelete(vlog.id)
  }

  const dateText = formatVlogDate(vlog.date, vlog.createdAt)

  return (
    <div
      className="modal-backdrop vlog-backdrop"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={panelRef}
        className="modal vlog-viewer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="vlog-viewer-title"
      >
        <div className="vlog-viewer-head">
          <h3 id="vlog-viewer-title" className="vlog-viewer-title">{vlog.title}</h3>
          <button
            ref={closeRef}
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close vlog"
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        <div className="vlog-viewer-scroll">
          {photos.length > 0 && (
            <div className="vlog-carousel">
              <div
                className={`vlog-carousel-stage${hasMultiple ? ' is-swipeable' : ''}${dragging ? ' is-dragging' : ''}`}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={finishDrag}
                onPointerCancel={finishDrag}
              >
                <div
                  className="vlog-carousel-track"
                  style={{
                    transform: `translate3d(calc(-${index * 100}% + ${dragOffset}px), 0, 0)`,
                    transition: dragging ? 'none' : undefined,
                  }}
                >
                  {photos.map((photo, i) => (
                    <div key={photo.id} className="vlog-carousel-slide">
                      <SmoothPhoto
                        src={photoUrl(photo)}
                        alt={`${vlog.title} photo ${i + 1}`}
                        priority={i === index}
                        draggable={false}
                      />
                    </div>
                  ))}
                </div>

                {hasMultiple && (
                  <>
                    <button
                      type="button"
                      className="vlog-nav-btn is-prev"
                      onClick={goPrev}
                      aria-label="Previous photo"
                    >
                      <Icon name="chevronLeft" size={20} strokeWidth={2.2} />
                    </button>
                    <button
                      type="button"
                      className="vlog-nav-btn is-next"
                      onClick={goNext}
                      aria-label="Next photo"
                    >
                      <Icon name="chevronRight" size={20} strokeWidth={2.2} />
                    </button>
                    <span className="vlog-counter" aria-live="polite">
                      {index + 1} / {photos.length}
                    </span>
                  </>
                )}
              </div>

              {hasMultiple && (
                <div className="vlog-carousel-controls">
                  <div className="vlog-dots" role="tablist" aria-label="Photos">
                    {photos.map((photo, i) => (
                      <button
                        key={photo.id}
                        type="button"
                        role="tab"
                        aria-selected={i === index}
                        aria-label={`Show photo ${i + 1}`}
                        className={`vlog-dot${i === index ? ' is-active' : ''}`}
                        onClick={() => setIndex(i)}
                      />
                    ))}
                  </div>
                  <p className="vlog-swipe-hint">Swipe left or right to see more photos</p>
                </div>
              )}
            </div>
          )}

          <div className="vlog-viewer-content">
            {vlog.summary && (
              <div className="vlog-block">
                <h4 className="vlog-block-label">Summary</h4>
                <p className="vlog-viewer-summary">{vlog.summary}</p>
              </div>
            )}

            {vlog.description && (
              <div className="vlog-block">
                <h4 className="vlog-block-label">Description</h4>
                <p className="vlog-viewer-text">{vlog.description}</p>
              </div>
            )}

            {vlog.thoughts && (
              <div className="vlog-block vlog-thoughts-box">
                <h4 className="vlog-block-label">My thoughts</h4>
                <p className="vlog-viewer-text">{vlog.thoughts}</p>
              </div>
            )}
          </div>
        </div>

        <div className="vlog-viewer-foot">
          <span className="vlog-date">
            <Icon name="calendar" size={14} strokeWidth={2} />
            <time dateTime={vlog.date || undefined}>{dateText}</time>
          </span>

          <div className="vlog-viewer-actions">
            {isOwner && (
              <>
                <button
                  type="button"
                  className="btn btn-secondary btn-small"
                  onClick={() => onEdit(vlog)}
                >
                  <Icon name="edit" size={14} />
                  <span className="btn-icon-gap">Edit</span>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-small"
                  onClick={handleDelete}
                >
                  <Icon name="trash" size={14} />
                  <span className="btn-icon-gap">
                    {confirmDelete ? 'Click again to delete' : 'Delete'}
                  </span>
                </button>
              </>
            )}
            <button type="button" className="btn btn-primary btn-small" onClick={onClose}>
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

/* ---------------- Framer-style Folder Card ---------------- */
function VlogCard({ vlog, index, isOwner, confirming, onOpen, onEdit, onRemove }) {
  const photos = Array.isArray(vlog.photos) ? vlog.photos : []
  const previewPhotos = photos.slice(0, 3)
  const dateText = formatVlogDate(vlog.date, vlog.createdAt)
  const titleId = `vlog-title-${vlog.id}`
  const isPriority = index < 3

  const warmPhotos = () => preloadVlogPhotos(vlog)

  return (
    <li className="proj-item vlog-folder-item" style={{ '--i': index }}>
      <article
        className="vlog-folder"
        aria-labelledby={titleId}
        onPointerEnter={warmPhotos}
        onTouchStart={warmPhotos}
      >
        <button
          type="button"
          className="vlog-folder-trigger"
          onClick={(e) => onOpen(vlog, e.currentTarget)}
          aria-labelledby={titleId}
        >
          {/* Back shell & tab */}
          <div className="vlog-folder-back" aria-hidden="true">
            <span className="vlog-folder-tab" />
          </div>

          {/* Stacked inner photo sheets peeking out of the folder */}
          <div className={`vlog-folder-sheets count-${previewPhotos.length}`} aria-hidden="true">
            {previewPhotos.length === 0 ? (
              <>
                <span className="vlog-sheet vlog-sheet-empty is-slot-1" />
                <span className="vlog-sheet vlog-sheet-empty is-slot-0">
                  <Icon name="image" size={20} strokeWidth={1.5} />
                </span>
              </>
            ) : (
              previewPhotos
                .slice()
                .reverse()
                .map((photo, revIdx) => {
                  const slot = previewPhotos.length - 1 - revIdx
                  return (
                    <span key={photo.id} className={`vlog-sheet is-slot-${slot}`}>
                      <SmoothPhoto
                        src={photoUrl(photo)}
                        alt=""
                        priority={isPriority && slot === 0}
                      />
                    </span>
                  )
                })
            )}
          </div>

          {/* Front tactile folder pocket */}
          <div className="vlog-folder-front">
            <div className="vlog-folder-copy">
              <div className="vlog-folder-title-row">
                <h3 id={titleId} className="vlog-folder-title">{vlog.title}</h3>
                {photos.length > 0 && (
                  <span className="vlog-folder-count" aria-label={`${photos.length} photos`}>
                    <Icon name="image" size={11} strokeWidth={2} />
                    {photos.length}
                  </span>
                )}
              </div>
              <p className="vlog-folder-summary">{vlog.summary}</p>
            </div>

            <div className="vlog-folder-meta">
              <span className="vlog-date">
                <Icon name="calendar" size={12} strokeWidth={2} />
                <time dateTime={vlog.date || undefined}>{dateText}</time>
              </span>
              <span className="vlog-folder-open-hint">
                Open
                <Icon name="arrow" size={12} strokeWidth={2.2} />
              </span>
            </div>
          </div>
        </button>

        {isOwner && (
          <div className="vlog-folder-owner" aria-label={`Manage ${vlog.title}`}>
            <button
              type="button"
              className="vlog-owner-pill"
              onClick={(e) => onEdit(vlog, e.currentTarget)}
            >
              <Icon name="edit" size={12} />
              Edit
            </button>
            <button
              type="button"
              className={`vlog-owner-pill${confirming ? ' is-danger' : ''}`}
              onClick={() => onRemove(vlog.id)}
            >
              <Icon name="trash" size={12} />
              {confirming ? 'Confirm?' : 'Delete'}
            </button>
          </div>
        )}
      </article>
    </li>
  )
}

/* ---------------- Section ---------------- */
const PAGE_SIZE = 6

export default function Vlog() {
  const owner = useOwner()
  const { vlogs } = useVlogs()
  const [headRef, headSeen] = useInView(0.25)
  const [gridRef, gridSeen] = useInView(0.05)

  const [page, setPage] = useState(1)
  const [viewingId, setViewingId] = useState(null)
  const [dialog, setDialog] = useState(null) // { vlog: object | null }
  const [confirmId, setConfirmId] = useState(null)
  const [status, setStatus] = useState('')
  const openerRef = useRef(null)

  const totalPages = Math.max(1, Math.ceil(vlogs.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const startIdx = (currentPage - 1) * PAGE_SIZE
  const visibleVlogs = vlogs.slice(startIdx, startIdx + PAGE_SIZE)

  useEffect(() => {
    if (page !== currentPage) setPage(currentPage)
  }, [page, currentPage])

  const viewing = viewingId ? vlogs.find((v) => v.id === viewingId) || null : null

  const openAdd = (e) => {
    openerRef.current = e.currentTarget
    setDialog({ vlog: null })
  }
  const openEdit = (vlog, button) => {
    if (button) openerRef.current = button
    setViewingId(null)
    setDialog({ vlog })
  }
  const closeDialog = () => {
    setDialog(null)
    openerRef.current?.focus()
  }
  const openViewer = (vlog, button) => {
    openerRef.current = button
    setViewingId(vlog.id)
  }
  const closeViewer = () => {
    setViewingId(null)
    openerRef.current?.focus()
  }

  const handleSaved = (saved, wasEditing) => {
    setDialog(null)
    setStatus(wasEditing ? `Vlog "${saved.title}" updated.` : `Vlog "${saved.title}" published.`)
    if (!wasEditing) setPage(1)
    setViewingId(saved.id)
  }

  const handleRemove = async (id, fromViewer = false) => {
    if (!fromViewer && confirmId !== id) {
      setConfirmId(id)
      return
    }
    const res = await deleteVlog(id)
    setConfirmId(null)
    if (res.ok) {
      if (fromViewer) setViewingId(null)
      setStatus('Vlog deleted.')
    } else {
      setStatus(res.error)
    }
  }

  const goToPage = (nextPage) => {
    const target = Math.max(1, Math.min(totalPages, nextPage))
    setPage(target)
    document.getElementById('vlog')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <section className="vlog" aria-labelledby="vlog-heading">
      <div className="vlog-bg" aria-hidden="true" />

      <div className="projects-inner vlog-inner">
        <div className="projects-top vlog-top">
          <div ref={headRef} className={`projects-head${headSeen ? ' is-visible' : ''}`}>
            <h2 id="vlog-heading" className="projects-heading vlog-heading reveal-up">
              {DATA.vlogHeading}
            </h2>
            <p className="projects-intro vlog-intro reveal-up" style={{ '--i': 1 }}>
              {DATA.vlogIntro}
            </p>
          </div>

          {owner && (
            <div className="owner-tools">
              <button type="button" className="btn btn-primary" onClick={openAdd}>
                <Icon name="plus" size={16} strokeWidth={2.25} />
                <span className="btn-icon-gap">Make vlog</span>
              </button>
              {status && <p className="owner-note" aria-hidden="true">{status}</p>}
            </div>
          )}
        </div>

        <ul
          ref={gridRef}
          className={`vlog-grid${gridSeen ? ' is-visible' : ''}`}
          aria-label="Vlogs"
        >
          {visibleVlogs.map((vlog, i) => (
            <VlogCard
              key={vlog.id}
              vlog={vlog}
              index={i}
              isOwner={owner}
              confirming={confirmId === vlog.id}
              onOpen={openViewer}
              onEdit={openEdit}
              onRemove={(id) => handleRemove(id, false)}
            />
          ))}

          {owner && visibleVlogs.length < PAGE_SIZE && (
            <li className="proj-item vlog-folder-item" style={{ '--i': visibleVlogs.length }}>
              <button type="button" className="vlog-folder-add" onClick={openAdd}>
                <span className="vlog-folder-add-tab" aria-hidden="true" />
                <span className="vlog-folder-add-body">
                  <span className="proj-add-icon"><Icon name="plus" size={20} /></span>
                  <span>Write a new vlog</span>
                </span>
              </button>
            </li>
          )}
        </ul>

        {vlogs.length === 0 && !owner && (
          <p className="projects-intro">No vlogs published yet — check back soon!</p>
        )}

        {totalPages > 1 && (
          <nav className="vlog-pagination" aria-label="Vlog pages">
            <button
              type="button"
              className="vlog-page-btn"
              onClick={() => goToPage(currentPage - 1)}
              disabled={currentPage === 1}
              aria-label="Previous page"
            >
              <Icon name="chevronLeft" size={16} strokeWidth={2.2} />
              Prev
            </button>

            <div className="vlog-page-nums">
              {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((num) => (
                <button
                  key={num}
                  type="button"
                  className={`vlog-page-num${num === currentPage ? ' is-active' : ''}`}
                  onClick={() => goToPage(num)}
                  aria-current={num === currentPage ? 'page' : undefined}
                >
                  {num}
                </button>
              ))}
            </div>

            <button
              type="button"
              className="vlog-page-btn"
              onClick={() => goToPage(currentPage + 1)}
              disabled={currentPage === totalPages}
              aria-label="Next page"
            >
              Next
              <Icon name="chevronRight" size={16} strokeWidth={2.2} />
            </button>
          </nav>
        )}
      </div>

      <p className="visually-hidden" role="status" aria-live="polite">{status}</p>

      {viewing && (
        <VlogViewer
          vlog={viewing}
          isOwner={owner}
          onClose={closeViewer}
          onEdit={(v) => openEdit(v)}
          onDelete={(id) => handleRemove(id, true)}
        />
      )}

      {dialog && owner && (
        <VlogDialog
          initial={dialog.vlog}
          onClose={closeDialog}
          onSaved={handleSaved}
        />
      )}
    </section>
  )
}
