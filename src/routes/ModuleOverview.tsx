import { Link, useParams } from 'react-router'
import { ArrowLeft, ArrowRight, CaretRight, CheckCircle } from '@phosphor-icons/react'
import { MODULES, getModule } from '../content'
import { bankFor } from '../content/bank'
import { TASKS } from '../content/tasks'
import { moduleOutline, moduleView } from '../lib/course'
import { moduleFacts } from '../lib/store'
import { ButtonLink, Card, ProgressBar } from '../ui/kit'
import { OutlineRows } from '../ui/outline/OutlineRows'

/**
 * The module page (screens/module.md): the table of contents of one module.
 * It draws `moduleView` and keeps no list of its own, so the order, the lock
 * and every count agree with Home and, from 4.1, the player's outline. The
 * module is looked up from the param on every render; nothing is copied into
 * state, because the router keeps this component mounted across modules.
 */
export default function ModuleOverview() {
  const { moduleId = '' } = useParams()
  const m = getModule(moduleId)

  if (!m) {
    return (
      <Card style={{ maxWidth: 560 }}>
        <h1 style={{ margin: 0, fontSize: 'var(--text-xl)', lineHeight: 'var(--text-xl-lh)', fontWeight: 700 }}>Not found</h1>
        <p style={{ margin: 'var(--space-3) 0 var(--space-5)', color: 'var(--ink-2)' }}>There is nothing at this address.</p>
        <ButtonLink to="/">Back to home</ButtonLink>
      </Card>
    )
  }

  const v = moduleView(m, MODULES, moduleOutline(m, TASKS, bankFor(m.id, 'A').length), moduleFacts(m.id), TASKS)
  const complete = v.state === 'complete'

  return (
    <div className="page split">
      <div className="split-aside module-head">
        <Link to="/" className="back"><ArrowLeft weight="bold" aria-hidden="true" />All modules</Link>
        <div>
          <h1 className="display">{v.title}</h1>
          <p className="meta">Module {v.number} • {v.week}</p>
          <ProgressBar ticks={v.ticks} size="large" label="Module progress" />
          <p className="lead-words num">
            {complete && <CheckCircle className="lead-check" size={20} weight="fill" aria-hidden="true" />}
            {v.words}
          </p>
        </div>

        <Card lead role="group" aria-label={complete ? 'Review' : 'Next item'}>
          <div className="lead-next">
            {v.next && (
              <div>
                <span className="lead-title">{v.next.title}</span>
                <span className="meta">{v.next.meta}</span>
              </div>
            )}
            <ButtonLink to={v.action.to} variant={v.action.variant} large>
              {v.action.label}<ArrowRight className="fwd" size={20} weight="bold" aria-hidden="true" />
            </ButtonLink>
          </div>
        </Card>
      </div>

      <div className="split-main">
        {v.sections.map(s => (
          <section key={s.id} className="index-block" aria-labelledby={`sec-${s.id}`}>
            <div className="index-head">
              <h2 id={`sec-${s.id}`}>{s.name}</h2>
              {s.count && <span className="count num">{s.count}</span>}
            </div>
            <OutlineRows rows={s.rows} />
            {s.competency !== undefined && <p className="index-foot">Competency: {s.competency}</p>}
          </section>
        ))}

        {v.prepares.length > 0 && (
          <section className="index-block" aria-labelledby="prepares-h">
            <div className="index-head"><h2 id="prepares-h">This module prepares you for</h2></div>
            <ul className="index">
              {v.prepares.map(p => (
                <li key={p.id}>
                  <Link className="index-row" to={p.to}>
                    <span>
                      <span className="index-title">{p.title}</span>
                      <span className="meta">{p.meta}</span>
                    </span>
                    <CaretRight className="chev" size={20} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  )
}
