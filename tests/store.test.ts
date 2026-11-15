import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import {
  loadState, saveState, recordAttempt, recordSim,
  markOutcomeComplete, newRunId, attemptsFor, hasTaken, STORAGE_KEY,
  setConsent, hasConsented, setSurvey, surveyAnswers, resetAll,
  teacherPin, setTeacherPin, taskProgress, setTaskProgress,
} from '../src/lib/store'
import type { Attempt } from '../src/lib/store'

describe('store', () => {
  it('returns a fresh state with a participant code when empty', () => {
    const s = loadState()
    expect(s.schemaVersion).toBe(1)
    expect(s.participant.code).toMatch(/^EPAS-[A-Z0-9]{6}$/)
    expect(s.attempts).toEqual([])
  })

  it('keeps the same participant code across loads', () => {
    const a = loadState().participant.code
    const b = loadState().participant.code
    expect(b).toBe(a)
  })

  it('appends attempts without dropping earlier ones', () => {
    recordAttempt({ itemId: 'q1', moduleId: 'm1', competency: 'c1', correct: true, at: '2026-09-06T00:00:00Z', context: 'formative' })
    recordAttempt({ itemId: 'q2', moduleId: 'm1', competency: 'c1', correct: false, at: '2026-09-06T00:01:00Z', context: 'formative' })
    expect(loadState().attempts).toHaveLength(2)
  })

  it('records a sim result', () => {
    recordSim({ simId: 'multimeter', moduleId: 'm1', score: 0.8, at: '2026-09-06T00:00:00Z', evidence: { probed: 5 } })
    expect(loadState().sims[0]!.simId).toBe('multimeter')
  })

  it('does not duplicate a completed outcome', () => {
    markOutcomeComplete('m1', 'lo1')
    markOutcomeComplete('m1', 'lo1')
    expect(loadState().modules.m1!.completedOutcomes).toEqual(['lo1'])
  })

  it('recovers from corrupt stored JSON instead of throwing', () => {
    localStorage.setItem(STORAGE_KEY, '{not json')
    const s = loadState()
    expect(s.schemaVersion).toBe(1)
  })

  it('preserves a forward schema version under an unreadable key instead of losing it', () => {
    const payload = JSON.stringify({
      schemaVersion: 99,
      participant: { code: 'EPAS-FUTURE' },
      attempts: [{ itemId: 'q9', moduleId: 'm1', competency: 'c1', correct: true, at: 'x', context: 'formative' }],
    })
    localStorage.setItem(STORAGE_KEY, payload)
    loadState()
    const salvaged: string[] = []
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (k && k.startsWith(`${STORAGE_KEY}.unreadable.`)) salvaged.push(k)
    }
    expect(salvaged).toHaveLength(1)
    expect(localStorage.getItem(salvaged[0]!)).toBe(payload)
  })

  it('migrates a version 0 payload by preserving its attempts', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      schemaVersion: 0,
      participantCode: 'EPAS-OLD123',
      attempts: [{ itemId: 'q1', moduleId: 'm1', competency: 'c1', correct: true, at: 'x', context: 'formative' }],
    }))
    const s = loadState()
    expect(s.schemaVersion).toBe(1)
    expect(s.participant.code).toBe('EPAS-OLD123')
    expect(s.attempts).toHaveLength(1)
  })
})

describe('run identity', () => {
  beforeEach(() => localStorage.clear())

  it('gives each run a distinct id', () => {
    expect(newRunId()).not.toBe(newRunId())
  })

  it('keeps every attempt rather than overwriting a repeat', () => {
    const base = { itemId: 'x', moduleId: 'm1', competency: 'C', at: '2026-01-01T00:00:00.000Z', context: 'pretest' as const }
    recordAttempt({ ...base, correct: false, runId: 'r1' })
    recordAttempt({ ...base, correct: true, runId: 'r2' })
    expect(loadState().attempts).toHaveLength(2)
  })

  it('returns only the newest run when asked for a module and context', () => {
    const base = { itemId: 'x', moduleId: 'm1', competency: 'C', context: 'pretest' as const }
    recordAttempt({ ...base, correct: false, runId: 'r1', at: '2026-01-01T00:00:00.000Z' })
    recordAttempt({ ...base, correct: true, runId: 'r2', at: '2026-01-02T00:00:00.000Z' })
    const got = attemptsFor('m1', 'pretest')
    expect(got).toHaveLength(1)
    expect(got[0]?.correct).toBe(true)
  })

  it('ignores other modules and other contexts', () => {
    const base = { itemId: 'x', competency: 'C', at: '2026-01-01T00:00:00.000Z', correct: true, runId: 'r1' }
    recordAttempt({ ...base, moduleId: 'm1', context: 'pretest' })
    recordAttempt({ ...base, moduleId: 'm2', context: 'pretest' })
    recordAttempt({ ...base, moduleId: 'm1', context: 'posttest' })
    expect(attemptsFor('m1', 'pretest')).toHaveLength(1)
  })

  it('treats a record written before runIds existed as one legacy run', () => {
    const s = loadState()
    s.attempts.push({ itemId: 'old', moduleId: 'm1', competency: 'C', correct: true,
      at: '2025-01-01T00:00:00.000Z', context: 'pretest' } as Attempt)
    saveState(s)
    const got = attemptsFor('m1', 'pretest')
    expect(got).toHaveLength(1)
    expect(got[0]?.runId).toBeUndefined()
  })

  it('returns every attempt from the newest run, not only the newest attempt', () => {
    const base = { moduleId: 'm1', context: 'pretest' as const }
    for (const [n, c] of [['q1', 'C1'], ['q2', 'C2'], ['q3', 'C3']] as const) {
      recordAttempt({ ...base, itemId: n, competency: c, correct: false, runId: 'r1', at: '2026-01-01T00:00:00.000Z' })
    }
    for (const [n, c] of [['q1', 'C1'], ['q2', 'C2'], ['q3', 'C3']] as const) {
      recordAttempt({ ...base, itemId: n, competency: c, correct: true, runId: 'r2', at: '2026-01-02T00:00:00.000Z' })
    }
    const got = attemptsFor('m1', 'pretest')
    expect(got).toHaveLength(3)
    expect(got.every(a => a.runId === 'r2')).toBe(true)
    expect(got.map(a => a.competency).sort()).toEqual(['C1', 'C2', 'C3'])
  })

  it('prefers the later written run when two runs share a timestamp', () => {
    const base = { moduleId: 'm1', competency: 'C1', itemId: 'q1', context: 'pretest' as const, at: '2026-01-01T00:00:00.000Z' }
    recordAttempt({ ...base, correct: false, runId: 'r1' })
    recordAttempt({ ...base, correct: true, runId: 'r2' })
    const got = attemptsFor('m1', 'pretest')
    expect(got).toHaveLength(1)
    expect(got[0]?.runId).toBe('r2')
  })

  it('returns legacy records without a runId together as one run', () => {
    const s = loadState()
    for (const c of ['C1', 'C2']) {
      s.attempts.push({ itemId: `old-${c}`, moduleId: 'm1', competency: c, correct: true,
        at: '2025-01-01T00:00:00.000Z', context: 'pretest' } as Attempt)
    }
    saveState(s)
    expect(attemptsFor('m1', 'pretest')).toHaveLength(2)
  })

  it('reports whether a module and context has been taken', () => {
    expect(hasTaken('m1', 'pretest')).toBe(false)
    recordAttempt({ itemId: 'x', moduleId: 'm1', competency: 'C', correct: true,
      at: '2026-01-01T00:00:00.000Z', context: 'pretest', runId: 'r1' })
    expect(hasTaken('m1', 'pretest')).toBe(true)
  })
})

describe('consent', () => {
  beforeEach(() => localStorage.clear())

  it('starts without consent', () => {
    expect(hasConsented()).toBe(false)
  })

  it('records consent with a timestamp', () => {
    setConsent()
    expect(hasConsented()).toBe(true)
    expect(loadState().participant.consentedAt).toBeDefined()
  })

  it('keeps an optional name', () => {
    setConsent('Maria')
    expect(loadState().participant.name).toBe('Maria')
  })

  it('stores no name when none is given', () => {
    setConsent()
    expect(loadState().participant.name).toBeUndefined()
  })

  it('trims a name and treats blank as none', () => {
    setConsent('   ')
    expect(loadState().participant.name).toBeUndefined()
  })

  it('leaves the participant code that was issued at first load', () => {
    const code = loadState().participant.code
    setConsent('Maria')
    expect(loadState().participant.code).toBe(code)
  })
})

describe('survey answers', () => {
  beforeEach(() => localStorage.clear())

  it('starts empty', () => {
    expect(surveyAnswers()).toEqual({})
  })

  it('keeps what was answered', () => {
    setSurvey({ fs1: 4, respondent: 'student' })
    expect(surveyAnswers()).toEqual({ fs1: 4, respondent: 'student' })
  })

  // The survey measures an opinion, not a performance, so a second pass is
  // a correction rather than a new attempt. There is no run history here.
  it('replaces an earlier answer rather than appending to it', () => {
    setSurvey({ fs1: 2 })
    setSurvey({ fs1: 5 })
    expect(surveyAnswers()).toEqual({ fs1: 5 })
  })

  it('survives a reload through the store', () => {
    setSurvey({ us1: 3, comments: 'the torch test was the clearest part' })
    expect(loadState().survey).toEqual({ us1: 3, comments: 'the torch test was the clearest part' })
  })

  it('is cleared when the device is handed to a new participant', () => {
    setSurvey({ fs1: 4 })
    resetAll()
    expect(surveyAnswers()).toEqual({})
  })
})

describe('the teacher PIN', () => {
  beforeEach(() => localStorage.clear())

  it('is unset until one is chosen', () => {
    expect(teacherPin()).toBeUndefined()
  })

  it('keeps what was set', () => {
    setTeacherPin('2468')
    expect(teacherPin()).toBe('2468')
  })

  // It belongs to the teacher's machine, not to the student record, so
  // handing the device to a new participant must not clear it and a
  // student's export must never carry it.
  it('survives handing the device to a new participant', () => {
    setTeacherPin('2468')
    resetAll()
    expect(teacherPin()).toBe('2468')
  })

  it('is not part of the exported student state', () => {
    setTeacherPin('2468')
    expect(JSON.stringify(loadState())).not.toContain('2468')
  })
})

describe('performance task progress', () => {
  beforeEach(() => localStorage.clear())

  it('starts with nothing ticked', () => {
    expect(taskProgress('t1')).toEqual({ checked: [] })
  })

  it('keeps what was ticked', () => {
    setTaskProgress('t1', { checked: [0, 2] })
    expect(taskProgress('t1').checked).toEqual([0, 2])
  })

  it('keeps each task separate', () => {
    setTaskProgress('t1', { checked: [0] })
    setTaskProgress('t2', { checked: [1, 2] })
    expect(taskProgress('t1').checked).toEqual([0])
    expect(taskProgress('t2').checked).toEqual([1, 2])
  })

  // `checked` is a set of step indices, not a log of taps. One index stored
  // twice would report ten steps done out of nine in the class CSV.
  it('stores a step index once however many times it arrives', () => {
    setTaskProgress('t1', { checked: [0, 0, 0, 2, 2] })
    expect(taskProgress('t1').checked).toEqual([0, 2])
  })

  it('stamps when the sheet was last touched', () => {
    setTaskProgress('t1', { checked: [0] })
    expect(taskProgress('t1').at).toBeDefined()
  })

  it('drops a blank note rather than storing an empty string', () => {
    setTaskProgress('t1', { checked: [], notes: '   ' })
    expect(taskProgress('t1').notes).toBeUndefined()
  })

  it('replaces rather than merging, so unticking actually unticks', () => {
    setTaskProgress('t1', { checked: [0, 1, 2] })
    setTaskProgress('t1', { checked: [0] })
    expect(taskProgress('t1').checked).toEqual([0])
  })

  it('is cleared when the device is handed to a new participant', () => {
    setTaskProgress('t1', { checked: [0] })
    resetAll()
    expect(taskProgress('t1')).toEqual({ checked: [] })
  })
})

describe('Phase 2 review: unreadable stored data and who owns storage', () => {
  beforeEach(() => localStorage.clear())

  const salvagedKeys = (): string[] => {
    const out: string[] = []
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (k && k.startsWith(`${STORAGE_KEY}.unreadable.`)) out.push(k)
    }
    return out
  }

  // CLAUDE.md: on an unreadable payload the store salvages the raw string before overwriting it.
  // A payload that is not JSON at all is the most unreadable kind, and it used to be overwritten
  // with a fresh state and nothing kept.
  it('salvages a payload that is not JSON before replacing it', () => {
    const raw = '{"schemaVersion":1,"participant":{"code":"EPAS-TRUNC1"},"attempts":[{"itemId":"q1"'
    localStorage.setItem(STORAGE_KEY, raw)
    const s = loadState()
    expect(s.schemaVersion).toBe(1)
    const kept = salvagedKeys()
    expect(kept).toHaveLength(1)
    expect(localStorage.getItem(kept[0]!)).toBe(raw)
    // Salvaged once: the replacement is readable, so the next load keeps nothing more.
    loadState()
    expect(salvagedKeys()).toHaveLength(1)
  })

  it('salvages nothing for an empty store or a readable one', () => {
    loadState()
    recordAttempt({ itemId: 'q1', moduleId: 'm1', competency: 'c1', correct: true, at: 'x', context: 'formative' })
    loadState()
    expect(salvagedKeys()).toEqual([])
  })

  // CLAUDE.md: persistence goes through src/lib/store.ts only. data.md 5: the outline's open state,
  // open sections and a lab's full-screen flag are React state, never stored.
  it('no file under src/ but src/lib/store.ts names a browser storage API', () => {
    const offenders: string[] = []
    const walk = (dir: string) => {
      for (const n of readdirSync(dir)) {
        const p = join(dir, n)
        if (statSync(p).isDirectory()) { walk(p); continue }
        if (!/\.(ts|tsx|js|jsx|mjs)$/.test(n)) continue
        const rel = relative('.', p).split(sep).join('/')
        if (rel === 'src/lib/store.ts') continue
        if (/\b(localStorage|sessionStorage|indexedDB)\b/.test(readFileSync(p, 'utf8'))) offenders.push(rel)
      }
    }
    walk('src')
    expect(offenders).toEqual([])
  })
})
