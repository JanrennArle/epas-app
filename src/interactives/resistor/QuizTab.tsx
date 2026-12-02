import { useEffect, useRef, useState } from 'react'
import {
  checkChoice, checkTyped, feedbackLines, formatValue, makeQuestion, optionText, SPEED_ROUND_MS, speedSummary,
} from '../../lib/resistor'
import type { BandCount, Question, QuestionKind, QuizCount, QuizOption } from '../../lib/resistor'
import { Button, Chip } from '../../ui/kit'
import { CheatSheet } from './CheatSheet'
import { ResistorDrawing } from './ResistorDrawing'

const PRACTICE_KINDS: readonly QuestionKind[] = ['read-choose', 'read-type', 'mark', 'range']
const SPEED_KINDS: readonly QuestionKind[] = ['read-choose']
const SECONDS = SPEED_ROUND_MS / 1000

type Mode = 'practice' | 'speed'
type Phase = 'idle' | 'running' | 'done'
type Result = { correct: boolean; ms: number }

/** The bands in the order the eye meets them, left to right. It never says which end is which. */
function drawnLabel(bands: readonly string[], flipped: boolean): string {
  const shown = flipped ? [...bands].reverse() : bands
  return `Resistor with ${shown.length} bands: ${shown.join(', ')}`
}

const PROMPTS: Record<QuestionKind, string> = {
  'read-choose': 'What is the value of this resistor?',
  'read-type': 'Type the value of this resistor.',
  mark: 'Which resistor has this value and tolerance?',
  range: 'Between which two values could this resistor really measure?',
}

/** What the answer is, in the words the student would use. */
function answerText(q: Question): string {
  if (q.kind === 'mark') return `${formatValue(q.key.value).symbol}, bands ${q.keyBands.join(', ')}`
  if (q.kind === 'range') {
    const o = q.options?.[q.answer ?? 0]
    return o === undefined ? formatValue(q.key.value).symbol : optionText(o)
  }
  return formatValue(q.key.value).symbol
}

function OptionBody({ o }: { o: QuizOption }) {
  if (o.kind === 'bands') return <ResistorDrawing bands={o.bands} label={drawnLabel(o.bands, false)} />
  return <span className="rcc-optText">{optionText(o)}</span>
}

/**
 * The practice quiz and the speed round. Practice only: nothing here is
 * recorded, scored for anyone or reported, and a refresh starts over. The
 * lab's own band count is followed until the student picks one here.
 */
export function QuizTab({ sheet, count = 4 }: { sheet: boolean; count?: BandCount }) {
  const [base] = useState(() => Date.now())
  const [n, setN] = useState(0)
  const [bands, setBands] = useState<QuizCount | null>(null)
  const [mode, setMode] = useState<Mode>('practice')
  const [answered, setAnswered] = useState<{ picked: number | null; correct: boolean } | null>(null)
  const [typed, setTyped] = useState('')
  const [tally, setTally] = useState({ right: 0, tried: 0, streak: 0 })
  const [phase, setPhase] = useState<Phase>('idle')
  const [left, setLeft] = useState(SECONDS)
  const [results, setResults] = useState<Result[]>([])
  const [best, setBest] = useState(0)
  const [mark, setMark] = useState<{ correct: boolean } | null>(null)
  const asked = useRef(Date.now())
  // where focus goes after the next render: the Next button once a practice
  // question is answered, the new question's first control once Next is pressed
  const focusTo = useRef<'next' | 'question' | null>(null)
  const nextRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)

  const effective: QuizCount = bands ?? count
  // a settings change draws a fresh question at once
  const [seen, setSeen] = useState<QuizCount>(effective)
  if (seen !== effective) {
    setSeen(effective)
    setN(n + 1)
    setAnswered(null)
    setTyped('')
  }

  const q = makeQuestion(base + n, effective, mode === 'speed' ? SPEED_KINDS : PRACTICE_KINDS)

  const fresh = () => {
    setN((v) => v + 1)
    setAnswered(null)
    setTyped('')
    asked.current = Date.now()
  }

  const next = () => {
    focusTo.current = 'question'
    fresh()
  }

  useEffect(() => {
    const target = focusTo.current
    if (target === null) return
    focusTo.current = null
    const box = target === 'next' ? nextRef.current : stageRef.current
    const el = box?.querySelector<HTMLElement>(target === 'next' ? 'button' : 'button.rcc-opt, input')
    el?.focus()
  })

  const pickMode = (m: Mode) => {
    if (m === mode) return
    setMode(m)
    setPhase('idle')
    setMark(null)
    fresh()
  }

  const running = phase === 'running'
  useEffect(() => {
    if (!running) return undefined
    let secs = SECONDS
    const id = setInterval(() => {
      secs -= 1
      setLeft(secs)
      if (secs <= 0) {
        clearInterval(id)
        setPhase('done')
      }
    }, 1000)
    return () => clearInterval(id)
  }, [running])

  useEffect(() => {
    if (phase === 'done') setBest((b) => Math.max(b, speedSummary(results).right))
  }, [phase, results])

  const start = () => {
    setResults([])
    setMark(null)
    setLeft(SECONDS)
    setPhase('running')
    fresh()
  }

  const answerPractice = (picked: number | null, correct: boolean) => {
    if (answered !== null) return
    focusTo.current = 'next'
    setAnswered({ picked, correct })
    setTally((t) => ({ right: t.right + (correct ? 1 : 0), tried: t.tried + 1, streak: correct ? t.streak + 1 : 0 }))
  }

  const answerSpeed = (index: number) => {
    if (phase !== 'running') return
    const correct = checkChoice(q, index)
    setResults((r) => [...r, { correct, ms: Date.now() - asked.current }])
    setMark({ correct })
    fresh()
  }

  const onOption = (index: number) => (mode === 'speed' ? answerSpeed(index) : answerPractice(index, checkChoice(q, index)))

  const summary = speedSummary(results)
  const verdict = mode === 'speed' ? mark : answered
  const liveText = verdict === null ? ''
    : mode === 'speed' ? (verdict.correct ? 'Right.' : 'Not quite.')
      : `${verdict.correct ? 'Right.' : 'Not quite.'} ${answerText(q)}`
  const showQuestion = mode === 'practice' || phase === 'running'
  const locked = mode === 'practice' && answered !== null

  return (
    <div className="rcc-panel">
      <div className="rcc-bar">
        <div className="chips" role="group" aria-label="Quiz bands">
          <Chip pressed={effective === 4} onClick={() => setBands(4)}>4 bands</Chip>
          <Chip pressed={effective === 5} onClick={() => setBands(5)}>5 bands</Chip>
          <Chip pressed={effective === 'both'} onClick={() => setBands('both')}>Both</Chip>
        </div>
        <div className="chips" role="group" aria-label="Quiz mode">
          <Chip pressed={mode === 'practice'} onClick={() => pickMode('practice')}>Practice</Chip>
          <Chip pressed={mode === 'speed'} onClick={() => pickMode('speed')}>Speed round</Chip>
        </div>
      </div>

      {mode === 'practice' && (
        <p className="meta rcc-score">
          <span>{`${tally.right} of ${tally.tried} right this time`}</span>
          <span>{`Streak: ${tally.streak}`}</span>
        </p>
      )}
      {mode === 'speed' && running && <p className="rcc-clock">{`${left} seconds left`}</p>}

      {mode === 'speed' && phase === 'idle' && (
        <div className="rcc-stage">
          <p>{`Read as many resistors as you can in ${SECONDS} seconds. Nothing here is kept.`}</p>
          <Button variant="primary" onClick={start}>Start the round</Button>
        </div>
      )}

      {mode === 'speed' && phase === 'done' && (
        <div className="rcc-stage">
          <p className="rcc-value"><span className="rcc-symbol">{`${summary.right} right of ${summary.tried} tried`}</span></p>
          <p>{summary.avgSeconds === null ? 'No resistors tried.' : `${summary.avgSeconds} seconds per resistor`}</p>
          <p>{`Best this visit: ${Math.max(best, summary.right)}`}</p>
          <Button variant="primary" onClick={start}>Go again</Button>
        </div>
      )}

      {showQuestion && (
        <div className="rcc-stage" ref={stageRef}>
          <p className="rcc-prompt">
            {q.kind === 'mark' ? `${PROMPTS.mark} ${formatValue(q.key.value).symbol}, ±${q.key.tolerance}%` : PROMPTS[q.kind]}
          </p>
          {q.resistor !== undefined && (
            <ResistorDrawing bands={q.resistor.bands} flipped={q.resistor.flipped} label={drawnLabel(q.resistor.bands, q.resistor.flipped)} />
          )}
          {q.options !== undefined && (
            <div className={`rcc-options${q.kind === 'mark' ? ' rcc-options--drawn' : ''}`}>
              {q.options.map((o, i) => {
                const state = locked && answered !== null
                  ? (i === q.answer ? ' is-right' : i === answered.picked ? ' is-wrong' : '')
                  : ''
                return (
                  <button key={i} type="button" className={`rcc-opt${state}`} disabled={locked} onClick={() => onOption(i)}>
                    <OptionBody o={o} />
                  </button>
                )
              })}
            </div>
          )}
          {q.kind === 'read-type' && (
            <form
              className="rcc-typed"
              onSubmit={(e) => {
                e.preventDefault()
                if (typed.trim() !== '') answerPractice(null, checkTyped(q, typed))
              }}
            >
              <label className="rcc-field">
                <span className="label">Your reading</span>
                <input
                  className="input"
                  type="text"
                  inputMode="text"
                  autoComplete="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  maxLength={40}
                  value={typed}
                  disabled={answered !== null}
                  onChange={(e) => setTyped(e.target.value)}
                />
              </label>
              {answered === null && <Button type="submit" variant="secondary">Check</Button>}
            </form>
          )}
        </div>
      )}

      {/* one live container, always mounted: only the short verdict changes, never the explanation */}
      <div className="rcc-live" role="status" aria-live="polite">
        {liveText !== '' && <p className={verdict?.correct === true ? 'rcc-right' : 'rcc-wrong'}>{liveText}</p>}
      </div>

      {mode === 'practice' && answered !== null && (
        <div className="rcc-read" ref={nextRef}>
          <ol className="rcc-lines">
            {feedbackLines(q).map((l) => <li key={l}>{l}</li>)}
          </ol>
          <Button variant="primary" onClick={next}>Next resistor</Button>
        </div>
      )}

      {sheet && <CheatSheet />}
    </div>
  )
}
