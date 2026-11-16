import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ArrowRight, CaretRight, CheckCircle } from '@phosphor-icons/react'
import { MODULES } from '../content'
import { bankFor } from '../content/bank'
import { SURVEY } from '../content/survey'
import { TASKS } from '../content/tasks'
import { homeView, moduleOutline } from '../lib/course'
import { loadState, moduleFacts, resetAll } from '../lib/store'
import { ButtonLink, Card, ProgressBar } from '../ui/kit'

/** Home (screens/home.md): what to do now, then the whole course and how far along it is. */
export default function Home() {
  const navigate = useNavigate()
  const [confirming, setConfirming] = useState(false)
  const state = loadState()
  const surveyAnswered = SURVEY.every(i => typeof state.survey?.[i.id] === 'number') && typeof state.survey?.respondent === 'string'
  const view = homeView(
    MODULES.map(module => ({
      module,
      outline: moduleOutline(module, TASKS, bankFor(module.id, 'A').length),
      facts: moduleFacts(module.id),
    })),
    surveyAnswered,
  )
  if (!view) return null
  const { lead } = view
  const complete = view.state === 'complete'

  function startNewParticipant() {
    resetAll()
    navigate('/consent', { replace: true })
  }

  return (
    <div className="page split">
      <div className="split-aside">
        <div>
          <h1 className="display">{view.heading}</h1>
          <p className="sub">Grade 12 Electronics Products Assembly and Servicing.</p>
        </div>

        <Card lead role="group" aria-label="Continue">
          <h2>{lead.title}</h2>
          <p className="meta">Module {lead.number} • {lead.week}</p>
          <ProgressBar ticks={lead.ticks} size="large" label={`Module ${lead.number} progress`} />
          <p className="lead-words num">
            {complete && <CheckCircle className="lead-check" size={20} weight="fill" aria-hidden="true" />}
            {lead.words}
          </p>
          <div className="lead-next">
            {lead.next && (
              <div>
                {/* The box goes where the button goes; the button is the keyboard's way in. */}
                <Link to={lead.next.to} className="lead-nextlink" tabIndex={-1}>
                  <span className="lead-title">{lead.next.title}</span>
                  <span className="meta">{lead.next.meta}</span>
                </Link>
              </div>
            )}
            <ButtonLink to={lead.action.to} variant="primary" large>
              {lead.action.label}<ArrowRight className="fwd" size={20} weight="bold" aria-hidden="true" />
            </ButtonLink>
          </div>
        </Card>
      </div>

      <div className="split-main">
        <section className="index-block" aria-labelledby="modules-h">
          <div className="index-head">
            <h2 id="modules-h">Modules</h2>
            <span className="count num">{view.started} of {view.rows.length} started</span>
          </div>
          <ul className="index">
            {view.rows.map(r => (
              <li key={r.moduleId}>
                <Link className="index-row index-row--num" to={r.to}>
                  <span className="index-num"><span className="vh">Module </span>{r.number}</span>
                  <span>
                    <span className="index-title">{r.title}</span>
                    <span className="meta num">
                      {r.state === 'complete' && <CheckCircle className="row-check" size={16} weight="fill" aria-hidden="true" />}
                      {r.meta}
                    </span>
                    <ProgressBar ticks={r.ticks} />
                  </span>
                  <CaretRight className="chev" size={20} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
          {/*
            These machines are shared. Without a way to hand the app to the next student, their
            work joined the previous student's participant record, they never saw the consent
            screen, and the two sittings resolved as one student retaking a test.
          */}
          <div className="index-foot">
            {confirming ? (
              <div className="stack">
                <p>
                  This clears every answer and result stored on this device and starts a new
                  participant. Work that has not been exported cannot be got back.
                </p>
                <div className="foot-actions">
                  <button type="button" className="btn btn--secondary" onClick={startNewParticipant}>
                    Clear and start a new participant
                  </button>
                  <button type="button" className="btn btn--quiet" onClick={() => setConfirming(false)}>Cancel</button>
                </div>
              </div>
            ) : (
              <span>
                Working as <span className="code-inline">{state.participant.code}</span>
                {state.participant.name ? ` (${state.participant.name})` : ''}.{' '}
                <button type="button" className="linkbtn" onClick={() => setConfirming(true)}>Not you?</button>
              </span>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
