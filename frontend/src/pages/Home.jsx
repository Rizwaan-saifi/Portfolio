import { useState } from 'react'
import DATA from '../data.js'
import ParticleText from '../components/ParticleText.jsx'
import StarField from '../components/StarField.jsx'
import { useContent, FILE_NAME } from '../components/content.js'

export default function Home() {
  const [imageFailed, setImageFailed] = useState(false)
  const { resumeDownloadUrl } = useContent()

  return (
    <section className="home" aria-labelledby="home-title">
      {/* background layers */}
      <div className="home-bg" aria-hidden="true" />
      <StarField />
      <div className="home-vignette" aria-hidden="true" />
      <div className="home-fade" aria-hidden="true" />

      <div className="container hero">
        <div className="hero-photo">
          {imageFailed ? (
            <div
              className="avatar avatar-fallback"
              role="img"
              aria-label={`${DATA.name}, profile photo placeholder`}
            >
              {DATA.initials}
            </div>
          ) : (
            <img
              className="avatar"
              src={DATA.photo}
              alt={`Portrait of ${DATA.name}`}
              width="320"
              height="320"
              onError={() => setImageFailed(true)}
            />
          )}
        </div>

        <h1 id="home-title" className="hero-name">
          <ParticleText text={DATA.heroText} label={DATA.name} />
        </h1>

        <div className="hero-text">
          <p className="hero-role">{DATA.role}</p>
          <p className="hero-pitch">{DATA.pitch}</p>

          <div className="actions">
            <a className="btn btn-primary btn-glow" href="#projects">View projects</a>
            <a className="btn btn-secondary" href={resumeDownloadUrl} download={FILE_NAME}>Download resume</a>
            <a className="btn btn-secondary" href="#contact">Contact</a>
          </div>

          <ul className="hero-chips" aria-label="Focus areas">
            {DATA.focus.map((label) => (
              <li key={label} className="hero-chip">{label}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
