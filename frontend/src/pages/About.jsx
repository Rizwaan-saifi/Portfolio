import { useRef, useState } from 'react'
import DATA from '../data.js'
import MeshNet from '../components/MeshNet.jsx'
import Icon from '../components/Icon.jsx'
import { useOwner } from '../components/owner.js'
import { useContent } from '../components/content.js'
import { EducationEditor, SkillsEditor } from '../components/OwnerEditors.jsx'

export default function About() {
  const owner = useOwner()
  const { education, skills, edited } = useContent()
  const [editing, setEditing] = useState(null) // 'education' | 'skills' | null
  const openerRef = useRef(null)

  const openEditor = (which) => (e) => {
    openerRef.current = e.currentTarget
    setEditing(which)
  }
  const closeEditor = () => {
    setEditing(null)
    openerRef.current?.focus()
  }

  return (
    <section className="about" aria-label="About">
      {/* interactive mesh background */}
      <MeshNet />
      {/* soft glow to give the mesh depth */}
      <div className="about-glow" aria-hidden="true" />

      <div className="about-inner">
        <p className="eyebrow">About</p>

        <div className="about-extra">
          <section aria-labelledby="edu-title">
            <div className="section-head">
              <h2 id="edu-title" className="section-title">Education</h2>
              {owner && (
                <button type="button" className="btn btn-secondary btn-small" onClick={openEditor('education')}>
                  <Icon name="edit" size={14} />
                  <span className="btn-icon-gap">Edit<span className="visually-hidden"> education</span></span>
                </button>
              )}
            </div>
            <ol className="timeline">
              {education.map((item) => (
                <li key={item.title} className="timeline-item">
                  <p className="timeline-period">{item.period}</p>
                  <h3 className="timeline-title">{item.title}</h3>
                  <p className="timeline-place">{item.place}</p>
                  {item.note && <p className="timeline-note">{item.note}</p>}
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="skills-title">
            <div className="section-head">
              <h2 id="skills-title" className="section-title">Skills</h2>
              {owner && (
                <button type="button" className="btn btn-secondary btn-small" onClick={openEditor('skills')}>
                  <Icon name="edit" size={14} />
                  <span className="btn-icon-gap">Edit<span className="visually-hidden"> skills</span></span>
                </button>
              )}
            </div>
            <div className="skill-groups">
              {Object.entries(skills).map(([group, items]) => (
                <div key={group} className="skill-group">
                  <h3 className="skill-group-title">{group}</h3>
                  <ul className="chips">
                    {items.map((skill) => (
                      <li key={skill} className="chip">{skill}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        </div>

        <div className="about-intro">
          <h2 id="about-heading" className="about-heading">{DATA.aboutHeading}</h2>

          <div className="about-paras">
            {DATA.about.map((text, i) => (
              <p key={i} className="zoom-p">{text}</p>
            ))}
          </div>

          <blockquote className="about-quote">{DATA.aboutQuote}</blockquote>
        </div>
      </div>

      {owner && editing === 'education' && (
        <EducationEditor initial={education} edited={edited.education} onClose={closeEditor} />
      )}
      {owner && editing === 'skills' && (
        <SkillsEditor initial={skills} edited={edited.skills} onClose={closeEditor} />
      )}
    </section>
  )
}
