import { useEffect, useRef, useState } from 'react'
import { API_URL } from '../api.js'
import Icon from './Icon.jsx'
import useModal from './useModal.js'
import { useOwner, unlock, lock, clearAdminParam } from './owner.js'

function UnlockDialog({ onClose, onUnlocked }) {
  const panelRef = useRef(null)
  const inputRef = useRef(null)
  const [pass, setPass] = useState('')
  const [error, setError] = useState(API_URL ? '' : 'The website is not connected to a server yet.')
  const [busy, setBusy] = useState(false)

  useModal(panelRef, inputRef, onClose)

  const submit = async (e) => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await unlock(pass)
      onUnlocked()
      return
    } catch (err) {
      setError(err.message || 'Could not sign in.')
    }
    setBusy(false)
  }

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={panelRef} className="modal modal-sm" role="dialog" aria-modal="true" aria-labelledby="unlock-title">
        <div className="modal-head">
          <h3 id="unlock-title" className="modal-title">Owner access</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close dialog">
            <Icon name="close" size={18} />
          </button>
        </div>
        <form className="form" onSubmit={submit}>
          <div className="field">
            <label htmlFor="owner-pass">Passcode</label>
            <input
              id="owner-pass"
              ref={inputRef}
              type="password"
              autoComplete="current-password"
              required
              value={pass}
              onChange={(e) => setPass(e.target.value)}
            />
          </div>
          <p className="form-error" role="alert">{error}</p>
          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? 'Checking…' : 'Unlock'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default function OwnerGate() {
  const owner = useOwner()
  const [open, setOpen] = useState(false)

  // Owner link: https://your-site.com/?admin asks for the passcode
  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has('admin')) return
    if (owner) {
      clearAdminParam()
      return
    }
    setOpen(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const close = () => {
    clearAdminParam()
    setOpen(false)
  }

  return (
    <>
      {owner && (
        <div className="owner-bar" role="region" aria-label="Owner mode">
          <span className="owner-dot" aria-hidden="true" />
          Owner mode is on
          <button type="button" onClick={lock}>Lock</button>
        </div>
      )}
      {open && <UnlockDialog onClose={close} onUnlocked={close} />}
    </>
  )
}
