import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { ArrowLeft } from '@phosphor-icons/react'
import { LIKERT, SURVEY, SURVEY_CATEGORIES } from '../content/survey'
import { inStudy, setSurvey, surveyAnswers } from '../lib/store'
import type { RespondentType } from '../lib/types'
import { ButtonLink } from '../ui/kit'

const RESPONDENTS: { value: RespondentType; label: string }[] = [
  { value: 'student', label: 'Student' },
  { value: 'teacher', label: 'Teacher' },
  { value: 'expert', label: 'Expert validator' },
]

export default function Evaluate() {
  const [answers, setAnswers] = useState<Record<string, number | string>>(() => surveyAnswers())

  const answered = SURVEY.filter(i => typeof answers[i.id] === 'number').length
  const ready = answered === SURVEY.length && typeof answers.respondent === 'string'

  function set(key: string, value: number | string) {
    const next = { ...answers, [key]: value }
    setAnswers(next)
    setSurvey(next)
  }

  // Typed text is written a short moment after typing stops. Writing on every
  // keystroke would serialise the whole store per character, which on the low
  // end Android phones these students use shows up as typing lag. Writing only
  // when the field is left loses text whenever the page goes without a focus
  // change first, which is what the back button, a closed tab and the phone
  // backgrounding the app all do. A radio click is saved immediately above and
  // this simply rewrites the same record, which is harmless.
  useEffect(() => {
    const t = setTimeout(() => setSurvey(answers), 600)
    return () => clearTimeout(t)
  }, [answers])

  // The debounce above cancels its timer on every change, including the last
  // one before this screen goes away, so text typed and followed by tapping a
  // link inside 600ms was written nowhere. Flush whatever is current on the
  // way out. The ref exists because an unmount effect must not depend on
  // `answers`, or it would run on every keystroke.
  const latest = useRef(answers)
  latest.current = answers
  useEffect(() => () => { setSurvey(latest.current) }, [])

  return (
    <div className="reading evaluate">
      <Link className="back" to="/progress">
        <ArrowLeft weight="bold" aria-hidden="true" />Progress
      </Link>
      <h1>Evaluate this app</h1>
      <p className="lede">
        Twenty statements about the app itself, not about what you learned. Say how far you
        agree with each one. Your answers stay on this device until you export them.
      </p>
      {!inStudy() && (
        <p className="meta">
          You chose not to take part in the study, so these answers stay on this device and
          will not be in what your teacher reports. You are welcome to answer them anyway.
        </p>
      )}
      <p className="meta">
        The statements are written from a student's point of view. If you are a teacher or
        an expert validator, answer them as you would for the students who will use this.
      </p>
      <p className="meta num" aria-live="polite">
        {answered} of {SURVEY.length} answered
      </p>

      <fieldset className="ev-group">
        <legend>Answering as</legend>
        <div className="options">
          {RESPONDENTS.map(r => (
            <label key={r.value} className="option">
              <input type="radio" name="respondent"
                checked={answers.respondent === r.value}
                onChange={() => set('respondent', r.value)} />
              <span>{r.label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {SURVEY_CATEGORIES.map(category => (
        <section key={category} className="ev-category">
          <h2>{category}</h2>

          {SURVEY.filter(i => i.category === category).map(item => (
            <fieldset key={item.id} className="ev-item">
              <legend>{item.text}</legend>
              <div className="likert">
                {LIKERT.map((label, n) => (
                  <label key={label} className="pill">
                    <input type="radio" name={item.id}
                      checked={answers[item.id] === n + 1}
                      onChange={() => set(item.id, n + 1)} />
                    <span aria-hidden="true">{n + 1}</span>
                    <span className="vh">{label}</span>
                  </label>
                ))}
              </div>
              <div className="likert-ends" aria-hidden="true">
                <span>{LIKERT[0]}</span>
                <span>{LIKERT[LIKERT.length - 1]}</span>
              </div>
            </fieldset>
          ))}
        </section>
      ))}

      <label className="ev-comments" htmlFor="ev-comments">Anything else you want to say (optional)</label>
      <textarea id="ev-comments" className="textarea"
        value={typeof answers.comments === 'string' ? answers.comments : ''}
        onChange={e => setAnswers(a => ({ ...a, comments: e.target.value }))}
        rows={4} />

      <p role="status" className="ev-status">
        {ready
          ? 'All twenty answered. Your answers are saved on this device.'
          : 'Your answers are saved on this device as you go. There is nothing to submit here.'}
      </p>
      <p className="meta">
        Your answers go to your teacher only when you hand them in from Progress.
      </p>
      <ButtonLink variant="primary" to="/progress">Done</ButtonLink>
    </div>
  )
}
