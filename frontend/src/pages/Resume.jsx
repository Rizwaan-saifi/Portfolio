import { useRef, useState } from 'react'
import DATA from '../data.js'
import StarField from '../components/StarField.jsx'
import Icon from '../components/Icon.jsx'
import ResumeArt from '../components/ResumeArt.jsx'
import useModal from '../components/useModal.js'
import { useOwner } from '../components/owner.js'
import { useContent, saveResumeFile, resetResume, FILE_NAME } from '../components/content.js'

function ResumeViewer({ url, downloadUrl, onClose }) {
  const panelRef = useRef(null)
  const closeRef = useRef(null)
  useModal(panelRef, closeRef, onClose)

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={panelRef}
        className="modal resume-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="resume-viewer-title"
      >
        <div className="resume-modal-head">
          <h3 id="resume-viewer-title" className="modal-title">{DATA.name}, Resume</h3>
          <div className="resume-modal-actions">
            <a className="btn btn-primary btn-small" href={downloadUrl} download={FILE_NAME}>
              <Icon name="download" size={16} />
              <span className="btn-icon-gap">Download</span>
            </a>
            <a className="btn btn-secondary btn-small" href={url} target="_blank" rel="noopener noreferrer">
              Open in new tab<span className="visually-hidden"> (opens in a new tab)</span>
            </a>
            <button ref={closeRef} type="button" className="icon-btn" onClick={onClose} aria-label="Close resume">
              <Icon name="close" size={18} />
            </button>
          </div>
        </div>

        <div className="resume-modal-body">
          <object data={`${url}#view=FitH`} type="application/pdf" aria-label={`Resume of ${DATA.name}`}>
            <p className="pdf-fallback">
              Your browser cannot show PDFs here. Use{' '}
              <a href={url} target="_blank" rel="noopener noreferrer">Open in new tab</a>{' '}
              or the Download button above.
            </p>
          </object>
        </div>
      </div>
    </div>
  )
}

export default function Resume() {
  const owner = useOwner()
  const { resumeUrl, resumeDownloadUrl, edited } = useContent()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const openerRef = useRef(null)
  const fileRef = useRef(null)

  const openViewer = (e) => {
    openerRef.current = e.currentTarget
    setOpen(true)
  }
  const closeViewer = () => {
    setOpen(false)
    openerRef.current?.focus()
  }

  const onPick = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setBusy(true)
    setMsg('Uploading…')
    const res = await saveResumeFile(file)
    setBusy(false)
    setMsg(res.ok ? 'Resume updated. Everyone sees the new one right away.' : res.error)
  }

  const onReset = async () => {
    setBusy(true)
    const res = await resetResume()
    setBusy(false)
    setMsg(res.ok ? 'Back to the original resume.' : res.error)
  }

  return (
    <section className="resume" aria-labelledby="resume-heading">
      {/* same background as Home */}
      <div className="home-bg" aria-hidden="true" />
      <StarField />
      <div className="home-vignette" aria-hidden="true" />

      <div className="container resume-inner">
        <div className="resume-grid">
          <div className="resume-copy">
            <h2 id="resume-heading" className="page-title">Resume</h2>
            <p className="lead">My education, skills and projects, all on one page.</p>

            <div className="actions">
              <button type="button" className="btn btn-primary btn-glow" onClick={openViewer} aria-haspopup="dialog">
                <Icon name="file" size={16} />
                <span className="btn-icon-gap">View resume</span>
              </button>
              <a className="btn btn-secondary" href={resumeDownloadUrl} download={FILE_NAME}>
                <Icon name="download" size={16} />
                <span className="btn-icon-gap">Download PDF</span>
              </a>
            </div>

            {owner && (
              <div className="owner-resume">
                <input ref={fileRef} type="file" accept="application/pdf,.pdf" hidden onChange={onPick} />
                <button
                  type="button"
                  className="btn btn-secondary btn-small"
                  onClick={() => fileRef.current?.click()}
                  disabled={busy}
                >
                  <Icon name="upload" size={14} />
                  <span className="btn-icon-gap">Update resume</span>
                </button>
                {edited.resume && (
                  <button type="button" className="btn btn-secondary btn-small" onClick={onReset} disabled={busy}>
                    Reset to original
                  </button>
                )}
                <p className="owner-resume-note" role="status">
                  {msg || 'A new PDF (up to 5 MB) is saved on the server and shown to every visitor right away.'}
                </p>
              </div>
            )}
          </div>

          <div className="resume-art-wrap">
            <ResumeArt />
          </div>
        </div>
      </div>

      {open && <ResumeViewer url={resumeUrl} downloadUrl={resumeDownloadUrl} onClose={closeViewer} />}
    </section>
  )
}
