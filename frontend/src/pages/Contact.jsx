import { useState } from 'react'
import DATA from '../data.js'
import Icon from '../components/Icon.jsx'
import ShaderBackground from '../components/ShaderBackground.jsx'

const tidy = (url) => url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')

const SOCIALS = [
  { label: 'Email', handle: DATA.contact.email, href: `mailto:${DATA.contact.email}`, icon: 'mail' },
  { label: 'LinkedIn', handle: tidy(DATA.contact.linkedin), href: DATA.contact.linkedin, icon: 'linkedin', external: true },
  { label: 'GitHub', handle: tidy(DATA.contact.github), href: DATA.contact.github, icon: 'github', external: true },
  { label: 'X', handle: tidy(DATA.contact.x), href: DATA.contact.x, icon: 'x', external: true },
]

const NAV = [
  ['home', 'Home'],
  ['about', 'About'],
  ['projects', 'Projects'],
  ['resume', 'Resume'],
  ['contact', 'Contact'],
]

export default function Contact() {
  const [form, setForm] = useState({ name: '', email: '', message: '' })
  const [status, setStatus] = useState({ type: 'idle', text: '' })
  const [botcheck, setBotcheck] = useState(false) // hidden spam trap, real people never tick it

  const ACCESS_KEY = DATA.contact.formAccessKey
  const sending = status.type === 'sending'

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value })

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (sending) return
    if (botcheck) return // a bot filled the hidden box, drop it quietly

    // no access key set yet: fall back to opening the visitor's email app
    if (!ACCESS_KEY) {
      const subject = `Portfolio message from ${form.name}`
      const body = `${form.message}\n\nFrom: ${form.name} (${form.email})`
      window.location.href = `mailto:${DATA.contact.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
      setStatus({ type: 'idle', text: 'Opening your email app. If nothing happens, email me directly using the link on this page.' })
      return
    }

    setStatus({ type: 'sending', text: 'Sending your message…' })
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 15000)
    try {
      const res = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          access_key: ACCESS_KEY,
          subject: `New portfolio message from ${form.name.trim()}`,
          from_name: 'Portfolio website',
          name: form.name.trim(),
          email: form.email.trim(),
          message: form.message.trim(),
          botcheck: false,
        }),
        signal: controller.signal,
      })
      const data = await res.json().catch(() => ({}))
      if (res.ok && data.success) {
        setForm({ name: '', email: '', message: '' })
        setStatus({ type: 'success', text: 'Thank you! Your message was sent. I will reply to your email soon.' })
      } else {
        setStatus({ type: 'error', text: `Sorry, the message could not be sent. Please email me directly at ${DATA.contact.email}.` })
      }
    } catch {
      setStatus({ type: 'error', text: `Sorry, the message could not be sent. Please check your connection or email me directly at ${DATA.contact.email}.` })
    } finally {
      clearTimeout(timer)
    }
  }

  const focusForm = () => {
    const field = document.getElementById('contact-name')
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    field?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' })
    field?.focus({ preventScroll: true })
  }

  const backToTop = () => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })
  }

  return (
    <section className="contact" aria-labelledby="contact-heading">
      <ShaderBackground hostSelector=".contact" />

      {/* giant decorative wordmark */}
      <div className="contact-wordmark" aria-hidden="true">{DATA.heroText}</div>

      <div className="contact-inner">
        {/* CTA */}
        <div className="contact-cta">
          <h2 id="contact-heading" className="contact-heading">
            Let&rsquo;s build something<br className="br-desktop" /> remarkable together.
          </h2>
          <div className="contact-actions">
            <button type="button" className="btn btn-primary btn-lg" onClick={focusForm}>
              Send a message
              <span className="btn-icon-gap"><Icon name="arrow" size={16} strokeWidth={2.25} /></span>
            </button>
            <a className="btn btn-glass btn-lg" href={`mailto:${DATA.contact.email}`}>
              {DATA.contact.email}
            </a>
          </div>
        </div>

        {/* glass panel */}
        <div className="contact-panel">
          <div className="contact-col">
            <div className="contact-brand">
              <p className="contact-brand-name">{DATA.name}</p>
              <p className="contact-brand-role">{DATA.role}</p>
              <p className="contact-brand-text">
                Data analytics, machine learning and full-stack development with the FARM stack.
              </p>
            </div>

            <h3 className="col-heading">Find me online</h3>
            <ul className="social-list">
              {SOCIALS.map((s) => (
                <li key={s.label}>
                  <a
                    className="social-link"
                    href={s.href}
                    target={s.external ? '_blank' : undefined}
                    rel={s.external ? 'noopener noreferrer' : undefined}
                  >
                    <span className="social-icon"><Icon name={s.icon} size={20} /></span>
                    <span className="social-text">
                      <span className="social-label">{s.label}</span>
                      <span className="social-handle">
                        {s.handle}
                        <span className="underline" aria-hidden="true" />
                      </span>
                    </span>
                    <span className="social-arrow"><Icon name="arrow" size={16} strokeWidth={2} /></span>
                    {s.external && <span className="visually-hidden"> (opens in a new tab)</span>}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="contact-col">
            <h3 className="col-heading">Send a message</h3>
            <form className="form" onSubmit={handleSubmit}>
              <div className="field">
                <label htmlFor="contact-name">Name</label>
                <input id="contact-name" type="text" name="name" autoComplete="name" required maxLength={80} value={form.name} onChange={update('name')} />
              </div>
              <div className="field">
                <label htmlFor="contact-email">Email</label>
                <input id="contact-email" type="email" name="email" autoComplete="email" required maxLength={120} value={form.email} onChange={update('email')} />
              </div>
              <div className="field">
                <label htmlFor="contact-message">Message</label>
                <textarea id="contact-message" name="message" rows="5" required maxLength={2000} value={form.message} onChange={update('message')} />
              </div>
              {/* spam trap: hidden from people, bots tend to tick it */}
              <input
                type="checkbox"
                name="botcheck"
                className="hp"
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                checked={botcheck}
                onChange={(e) => setBotcheck(e.target.checked)}
              />
              <button className="btn btn-primary" type="submit" disabled={sending}>
                {sending ? 'Sending…' : 'Send message'}
              </button>
              <p className={`form-status is-${status.type}`} role="status" aria-live="polite">{status.text}</p>
            </form>
          </div>
        </div>

        {/* bottom row */}
        <div className="contact-bottom">
          <p className="contact-copy">&copy; {new Date().getFullYear()} {DATA.name}</p>

          <nav aria-label="Footer navigation">
            <ul className="contact-nav">
              {NAV.map(([id, label]) => (
                <li key={id}><a href={`#${id}`}>{label}</a></li>
              ))}
            </ul>
          </nav>

          <button type="button" className="to-top" onClick={backToTop}>
            Back to top
            <span className="to-top-icon"><Icon name="arrowUp" size={13} strokeWidth={2} /></span>
          </button>
        </div>

        {/* room so the wordmark peeks out under the bottom row */}
        <div aria-hidden="true" className="contact-spacer" />
      </div>
    </section>
  )
}
