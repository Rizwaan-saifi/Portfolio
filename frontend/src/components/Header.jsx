import { useState, useEffect, useCallback, useRef } from 'react'
import DATA from '../data.js'

const secondaryLinks = [
  { label: 'Email', href: `mailto:${DATA.contact.email}` },
  { label: 'LinkedIn', href: DATA.contact.linkedin, external: true },
  { label: 'GitHub', href: DATA.contact.github, external: true },
  { label: 'X', href: DATA.contact.x, external: true },
]

const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Rounded pill navbar that opens a fullscreen overlay menu
 * (circular reveal, staggered blur-to-sharp links, morphing icon).
 * links: [{ id, label }]; active: id of the section in view.
 */
export default function Header({ links, active, onNavigate }) {
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [hovered, setHovered] = useState(null)
  const [origin, setOrigin] = useState(() => ({ x: window.innerWidth - 48, y: 44 }))

  const headerRef = useRef(null)
  const overlayRef = useRef(null)
  const toggleRef = useRef(null)
  const firstLinkRef = useRef(null)
  const wasOpen = useRef(false)

  // Scroll state for navbar styling
  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 20)
    handler()
    window.addEventListener('scroll', handler, { passive: true })
    return () => window.removeEventListener('scroll', handler)
  }, [])

  const openMenu = useCallback(() => {
    // the circle grows out of the toggle button
    const r = toggleRef.current?.getBoundingClientRect()
    if (r) setOrigin({ x: r.left + r.width / 2, y: r.top + r.height / 2 })
    setMenuOpen(true)
  }, [])

  const closeMenu = useCallback(() => setMenuOpen(false), [])

  // Escape closes; Tab stays inside the header + menu
  useEffect(() => {
    if (!menuOpen) return
    const handler = (e) => {
      if (e.key === 'Escape') {
        setMenuOpen(false)
        return
      }
      if (e.key !== 'Tab') return
      const nodes = [
        ...(headerRef.current?.querySelectorAll('a[href], button') ?? []),
        ...(overlayRef.current?.querySelectorAll('a[href], button') ?? []),
      ]
      if (!nodes.length) return
      const first = nodes[0]
      const last = nodes[nodes.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [menuOpen])

  // Lock page scroll while the menu is open
  useEffect(() => {
    document.body.style.overflow = menuOpen ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [menuOpen])

  // Focus management: first link on open, toggle button on close
  useEffect(() => {
    if (menuOpen) {
      const t = window.setTimeout(
        () => firstLinkRef.current?.focus(),
        prefersReducedMotion() ? 0 : 350,
      )
      wasOpen.current = true
      return () => window.clearTimeout(t)
    }
    if (wasOpen.current) {
      toggleRef.current?.focus()
      wasOpen.current = false
    }
  }, [menuOpen])

  const goTo = useCallback(
    (id) => {
      onNavigate(id)
      setMenuOpen(false)
      const el = document.getElementById(id)
      if (el) {
        setTimeout(() => {
          el.scrollIntoView({
            behavior: prefersReducedMotion() ? 'auto' : 'smooth',
            block: 'start',
          })
        }, 120)
      }
    },
    [onNavigate],
  )

  // Stagger delay (used only while opening; closing is instant)
  const reveal = (i, base = 250) => ({ '--d': `${base + i * 80}ms` })

  const cls = (...parts) => parts.filter(Boolean).join(' ')

  return (
    <>
      {/* ───────── Floating pill navbar ───────── */}
      <div ref={headerRef} className="nav-wrap">
        <header
          className={cls('nav-pill', scrolled && 'is-scrolled', menuOpen && 'is-open')}
        >
          <a
            href="#home"
            className="nav-brand"
            aria-label={`${DATA.name}, return to top`}
            onClick={(e) => {
              e.preventDefault()
              goTo('home')
            }}
          >
            {DATA.brand}
          </a>

          <button
            ref={toggleRef}
            type="button"
            className={cls('menu-toggle', menuOpen && 'is-open')}
            onClick={() => (menuOpen ? closeMenu() : openMenu())}
            aria-expanded={menuOpen}
            aria-controls="site-menu"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          >
            <span className="menu-label">
              <span className="label-menu">Menu</span>
              <span className="label-close" aria-hidden="true">Close</span>
            </span>
            <span className="menu-icon" aria-hidden="true">
              <i className="bar bar-1" />
              <i className="bar bar-2" />
            </span>
          </button>
        </header>
      </div>

      {/* ───────── Fullscreen overlay ───────── */}
      <div
        ref={overlayRef}
        id="site-menu"
        role="dialog"
        aria-modal="true"
        aria-label="Navigation menu"
        className={cls('menu-overlay', menuOpen && 'is-open')}
        style={{ '--ox': `${origin.x}px`, '--oy': `${origin.y}px` }}
      >
        <div className="menu-glow" aria-hidden="true" />

        <div className="container menu-inner">
          <nav aria-label="Main navigation" onMouseLeave={() => setHovered(null)}>
            <ul className="menu-links">
              {links.map((link, i) => (
                <li key={link.id} className="reveal" style={reveal(i)}>
                  <a
                    ref={i === 0 ? firstLinkRef : undefined}
                    href={`#${link.id}`}
                    aria-current={link.id === active ? 'page' : undefined}
                    className={cls(
                      'menu-link',
                      hovered !== null && hovered !== i && 'is-dim',
                      hovered === i && 'is-hover',
                    )}
                    onClick={(e) => {
                      e.preventDefault()
                      goTo(link.id)
                    }}
                    onMouseEnter={() => setHovered(i)}
                    onFocus={() => setHovered(i)}
                    onBlur={() => setHovered(null)}
                  >
                    <span className="menu-num">{String(i + 1).padStart(2, '0')}</span>
                    <span className="menu-link-text">{link.label}</span>
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="menu-footer">
            <div className="reveal" style={reveal(links.length + 1, 300)}>
              <p className="menu-cta-text">
                Open to internships and entry-level roles. Let&apos;s talk.
              </p>
              <a
                href="#contact"
                className="menu-cta"
                onClick={(e) => {
                  e.preventDefault()
                  goTo('contact')
                }}
              >
                Get in touch
              </a>
            </div>

            <ul
              className="menu-secondary reveal"
              style={reveal(links.length + 2, 300)}
              aria-label="Secondary navigation"
            >
              {secondaryLinks.map((s) => (
                <li key={s.label}>
                  <a
                    href={s.href}
                    target={s.external ? '_blank' : undefined}
                    rel={s.external ? 'noopener noreferrer' : undefined}
                  >
                    {s.label}
                    {s.external && <span className="visually-hidden"> (opens in a new tab)</span>}
                    <span className="underline" aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </>
  )
}
