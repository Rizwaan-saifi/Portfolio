import { useCallback, useEffect, useRef, useState } from 'react'
import DATA from './data.js'
import Home from './pages/Home.jsx'
import About from './pages/About.jsx'
import Projects from './pages/Projects.jsx'
import Vlog from './pages/Vlog.jsx'
import Resume from './pages/Resume.jsx'
import Contact from './pages/Contact.jsx'
import Header from './components/Header.jsx'
import OwnerGate from './components/OwnerGate.jsx'

const PAGES = [
  { id: 'home', label: 'Home', Component: Home },
  { id: 'about', label: 'About', Component: About },
  { id: 'projects', label: 'Projects', Component: Projects },
  { id: 'vlog', label: 'Vlog', Component: Vlog },
  { id: 'resume', label: 'Resume', Component: Resume },
  { id: 'contact', label: 'Contact', Component: Contact },
]

const idFromHash = () => {
  const id = window.location.hash.replace(/^#\/?/, '')
  return PAGES.some((p) => p.id === id) ? id : 'home'
}

export default function App() {
  const [active, setActive] = useState(idFromHash)
  const mainRef = useRef(null)
  const clickTarget = useRef(null) // set when a nav link is clicked, so the highlight doesn't flicker while smooth-scrolling

  // Called by the header when a link is chosen
  const navigate = useCallback((id) => {
    clickTarget.current = id
    setActive(id)
  }, [])

  // On load, jump to the section named in the URL hash (e.g. #projects).
  useEffect(() => {
    if (window.location.hash) {
      document.getElementById(idFromHash())?.scrollIntoView({ behavior: 'instant' })
    }
  }, [])

  // Highlight the nav link of the section currently in view.
  useEffect(() => {
    let ticking = false
    let timer

    const update = () => {
      ticking = false
      if (clickTarget.current) {
        setActive(clickTarget.current)
        return
      }
      const line = window.innerHeight * 0.35
      let current = PAGES[0].id
      for (const p of PAGES) {
        const el = document.getElementById(p.id)
        if (el && el.getBoundingClientRect().top <= line) current = p.id
      }
      const atBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4
      if (atBottom) current = PAGES[PAGES.length - 1].id
      setActive(current)
    }

    const onScroll = () => {
      if (clickTarget.current) {
        clearTimeout(timer)
        timer = setTimeout(() => {
          clickTarget.current = null
          update()
        }, 150)
      }
      if (!ticking) {
        ticking = true
        requestAnimationFrame(update)
      }
    }

    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  // Keep the URL hash and tab title in step with the visible section.
  useEffect(() => {
    const current = PAGES.find((p) => p.id === active)
    document.title = `${current.label} | ${DATA.name}`
    if (!window.location.hash && active === 'home') return
    if (window.location.hash !== `#${active}`) {
      history.replaceState(null, '', `#${active}`)
    }
  }, [active])

  return (
    <>
      <a
        className="skip-link"
        href="#main-content"
        onClick={(e) => {
          e.preventDefault()
          mainRef.current?.focus()
        }}
      >
        Skip to content
      </a>

      <Header links={PAGES} active={active} onNavigate={navigate} />
      <OwnerGate />

      <main id="main-content" ref={mainRef} tabIndex={-1}>
        {PAGES.map(({ id, Component }) => (
          <div key={id} id={id} className="page-section">
            <Component />
          </div>
        ))}
      </main>
    </>
  )
}
