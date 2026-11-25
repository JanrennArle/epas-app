import { Link } from 'react-router'
import { CaretRight, CheckCircle } from '@phosphor-icons/react'
import { MODULES } from '../content'
import { bankFor } from '../content/bank'
import { TASKS } from '../content/tasks'
import { moduleOutline } from '../lib/course'
import { consentWords, dataFile, progressView, spreadsheetFile, surveyStatus } from '../lib/progress'
import { attemptsFor, inStudy, loadState, moduleFacts } from '../lib/store'
import { downloadCsv, downloadJson } from '../ui/download'
import { Button, ButtonLink, Card, ProgressBar } from '../ui/kit'

/**
 * Progress (screens/progress.md): the student's own record, the export of their data
 * file, the Evaluate card and the quiet Teacher link. What the rows say is decided in
 * src/lib/progress.ts; the two saves write exactly the files it names.
 */
export default function Progress() {
  const state = loadState()
  const { participant } = state
  const code = participant.code
  const survey = surveyStatus(state.survey)
  const view = progressView(MODULES.map(module => ({
    module,
    outline: moduleOutline(module, TASKS, bankFor(module.id, 'A').length),
    facts: moduleFacts(module.id),
    pre: attemptsFor(module.id, 'pretest'),
    post: attemptsFor(module.id, 'posttest'),
  })))

  function saveData() {
    const f = dataFile(state, new Date().toISOString())
    downloadJson(f.name, f.bundle)
  }

  function saveSpreadsheet() {
    const f = spreadsheetFile(state, new Date().toISOString())
    downloadCsv(f.name, f.rows)
  }

  return (
    <div className="page split progress">
      <div className="split-aside">
        <h1 className="display">Your progress</h1>
        <Card role="group" aria-label="You">
          <p className="progress-code"><span className="vh">Student code </span><span className="code-inline">{code}</span></p>
          <p className="meta">
            {participant.name ? `${participant.name} • ` : ''}{consentWords(participant.research)}
          </p>
        </Card>
      </div>

      <div className="split-main">
        <section className="index-block" aria-labelledby="progress-modules-h">
          <div className="index-head">
            <h2 id="progress-modules-h">Modules</h2>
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
                      {r.complete && <CheckCircle className="row-check" size={16} weight="fill" aria-hidden="true" />}
                      {r.words}
                    </span>
                    <span className="meta num">{r.tests}</span>
                    {r.gains && <span className="meta num">{r.gains}</span>}
                    <ProgressBar ticks={r.ticks} />
                  </span>
                  <CaretRight className="chev" size={20} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="index-block" aria-labelledby="progress-file-h">
          <div className="index-head">
            <h2 id="progress-file-h">Your data file</h2>
          </div>
          <div className="progress-body">
            {!inStudy() && (
              <p>
                You chose not to take part in the study. Your teacher can still see your work, and
                it stays out of anything they report. Handing in is your choice either way.
              </p>
            )}
            <p>
              Nothing has left this device. Saving a file is how your work reaches your teacher.
              Send them the JSON file; it holds everything. The CSV is the same results as one
              row of a table, for you to keep.
            </p>
            {!survey.complete && (
              <p>
                You have answered {survey.answered} of {survey.total} statements in the{' '}
                <Link to="/evaluate" className="prose-link">evaluation survey</Link>.
                You can still hand in, but the unanswered ones will be blank.
              </p>
            )}
            <div className="progress-actions">
              <Button variant="primary" onClick={saveData}>Save my results for my teacher</Button>
              <Button onClick={saveSpreadsheet}>Save a spreadsheet copy</Button>
            </div>
          </div>
        </section>

        <Card className="progress-evaluate" role="group" aria-labelledby="progress-evaluate-h">
          <h2 id="progress-evaluate-h">Evaluate the app</h2>
          <p className="progress-what">
            {survey.total} statements on how well the app works for you, each answered from strongly disagree to strongly agree.
          </p>
          {survey.complete && (
            <p className="meta"><CheckCircle className="row-check" size={16} weight="fill" aria-hidden="true" />Answered</p>
          )}
          <ButtonLink to="/evaluate" variant="secondary">Open the survey</ButtonLink>
        </Card>

        <p className="progress-foot">
          <Link to="/teacher" className="quiet-link">Teacher</Link>
        </p>
      </div>
    </div>
  )
}
