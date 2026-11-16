import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { ArrowLeft, CaretRight } from '@phosphor-icons/react'
import { getSim } from '../interactives/registry'
import { LABS, getLab } from '../content/labs'
import { MODULES } from '../content'
import { groupLabs, moduleLine, moduleNumbersFor, type LabKind } from '../lib/labsGallery'
import { labName } from '../lib/course'
import { Chip } from '../ui/kit'
import { LabFrame } from '../ui/player/LabFrame'

/**
 * The Labs gallery (screens/labs-gallery.md): every simulation, open for extra practice.
 * Titles, blurbs, kinds and order are the registry's. Nothing here reads progress, so a
 * card has no done state and no score, and a run from here records under 'labs'.
 */
export function LabsGallery() {
  const [filter, setFilter] = useState<LabKind | 'all'>('all')
  const groups = groupLabs(LABS)
  const shown = filter === 'all' ? groups : groups.filter(g => g.kind === filter)

  return (
    <div className="page split">
      <div className="split-aside">
        <div>
          <h1 className="display">Labs</h1>
          <p className="sub">
            Every simulation in the course, open for extra practice. Practice here does not count towards your module progress.
          </p>
        </div>
        <div className="chips" role="group" aria-label="Filter labs">
          <Chip pressed={filter === 'all'} onClick={() => setFilter('all')}>All</Chip>
          {groups.map(g => (
            <Chip key={g.kind} pressed={filter === g.kind} onClick={() => setFilter(g.kind)}>{g.heading}</Chip>
          ))}
        </div>
      </div>

      <div className="split-main">
        {shown.map(g => (
          <section key={g.kind} className="index-block" aria-labelledby={`labs-${g.kind}-h`}>
            <div className="index-head">
              <h2 id={`labs-${g.kind}-h`}>{g.heading}</h2>
              <span className="count num">{g.labs.length}</span>
            </div>
            <ul className="index">
              {g.labs.map(lab => (
                <li key={lab.id}>
                  <Link className="index-row" to={`/labs/${lab.id}`}>
                    <span>
                      <span className="index-title">{lab.title}</span>
                      <span className="blurb">{lab.blurb}</span>
                      <span className="meta">{moduleLine(moduleNumbersFor(lab, MODULES))}</span>
                    </span>
                    <CaretRight className="chev" size={20} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  )
}

export function LabFullScreen() {
  const { labId = '' } = useParams()
  const lab = getLab(labId)
  const Sim = lab ? getSim(lab.simId) : undefined

  if (!lab || !Sim) {
    return (
      <div className="page">
        <h1 className="display">Not found</h1>
        <p className="sub">There is no lab by that name.</p>
        <p style={{ marginTop: 20 }}>
          <Link to="/labs" className="back"><ArrowLeft weight="bold" aria-hidden="true" />Labs</Link>
        </p>
      </div>
    )
  }

  return (
    <div className="page lab-page">
      <Link to="/labs" className="back"><ArrowLeft weight="bold" aria-hidden="true" />Labs</Link>
      <h1 className="lab-page-title">{lab.title}</h1>
      {/*
        `moduleId` is 'labs' rather than a real module. A practice run is not
        work on any module, and the export's engagement columns count runs
        without attributing them to one. The frame and the sim are keyed on the
        lab id so moving between two labs that share a shell remounts it rather
        than leaving the first exercise's answers on screen.
      */}
      <LabFrame key={lab.id} name={labName(lab.simId)}>
        <Sim moduleId="labs" config={lab.config} />
      </LabFrame>
    </div>
  )
}
