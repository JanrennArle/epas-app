import { describe, expect, it } from 'vitest'
import { MODULES } from '../src/content'
import { bankFor } from '../src/content/bank'
import { TASKS } from '../src/content/tasks'
import { moduleOutline } from '../src/lib/course'
import { mayPrompt } from '../src/lib/updates'

describe('when an update may be offered', () => {
  // The one screen that loses work on reload. Answers live in React state
  // until submit, and a student who has seen the pre-test items cannot sit
  // it again honestly.
  it('never on a test in progress', () => {
    expect(mayPrompt('/m/m1/test/pre')).toBe(false)
    expect(mayPrompt('/m/m9/test/post')).toBe(false)
  })

  it('on the ordinary screens', () => {
    expect(mayPrompt('/')).toBe(true)
    expect(mayPrompt('/m/m4')).toBe(true)
    expect(mayPrompt('/m/m4/lo/lo2')).toBe(true)
    expect(mayPrompt('/labs')).toBe(true)
    expect(mayPrompt('/labs/fault-fan')).toBe(true)
    expect(mayPrompt('/tasks/t3')).toBe(true)
    expect(mayPrompt('/progress')).toBe(true)
    expect(mayPrompt('/evaluate')).toBe(true)
    expect(mayPrompt('/teacher')).toBe(true)
  })

  // Reloading here would drop a student into the app without a decision
  // recorded, and the gate would send them straight back. Harmless, but the
  // consent screen is the first thing they see and it should not flicker.
  it('never on the consent screen', () => {
    expect(mayPrompt('/consent')).toBe(false)
  })

  // A trailing slash is a different string and the same screen.
  it('is not fooled by a trailing slash', () => {
    expect(mayPrompt('/m/m1/test/pre/')).toBe(false)
    expect(mayPrompt('/consent/')).toBe(false)
  })

  // Matching on "contains /test/" would suppress the prompt on a lesson
  // about testing, and matching on the prefix alone would suppress it on
  // every module screen.
  it('matches the route rather than the words in it', () => {
    expect(mayPrompt('/m/m1/lo/lo3-testing')).toBe(true)
    expect(mayPrompt('/tasks/t1-test')).toBe(true)
  })

  // The player's routes (product.md 3). A lost practice answer is a redo
  // that costs nothing, as on the lesson route before them.
  it('on the player routes', () => {
    expect(mayPrompt('/m/m1/lo/lo1/r1')).toBe(true)
    expect(mayPrompt('/m/m4/lo/lo2/l1-lab1')).toBe(true)
    expect(mayPrompt('/m/m1/lo/lo3/quiz')).toBe(true)
    expect(mayPrompt('/m/m2/task/t1')).toBe(true)
    expect(mayPrompt('/m/m2/task/t1/')).toBe(true)
  })

  // Task 3.2. The routes the course engine actually builds, not a hand-written copy: every
  // reading, lab, quiz and task route of every module may prompt, with or without a trailing
  // slash, and the two test routes of every module never do. A test route that moved, or a
  // silence pattern that grew to cover the player, fails here.
  it('on every player route the outline builds, and never on its two tests', () => {
    let player = 0
    let tests = 0
    for (const m of MODULES) {
      for (const item of moduleOutline(m, TASKS, bankFor(m.id, 'A').length).flatMap(s => s.items)) {
        const isTest = item.kind === 'pretest' || item.kind === 'posttest'
        expect(mayPrompt(item.route), item.route).toBe(!isTest)
        expect(mayPrompt(`${item.route}/`), `${item.route}/`).toBe(!isTest)
        if (isTest) tests++
        else player++
      }
    }
    expect(tests).toBe(MODULES.length * 2)
    expect(player).toBeGreaterThan(MODULES.length * 3)
  })

  it('on player routes whose ids look like the test route', () => {
    expect(mayPrompt('/m/m1/lo/lo1/test')).toBe(true)
    expect(mayPrompt('/m/m1/lo/test/pre')).toBe(true)
    expect(mayPrompt('/m/m1/task/test')).toBe(true)
    expect(mayPrompt('/m/m1/lo/lo1/r1/')).toBe(true)
    expect(mayPrompt('/m/m1/lo/lo3/quiz/')).toBe(true)
  })

  it('still never on a test, with or without a trailing slash, nor on consent', () => {
    for (const p of ['/m/m1/test/pre', '/m/m1/test/pre/', '/m/m9/test/post', '/m/m9/test/post/', '/consent', '/consent/']) {
      expect(mayPrompt(p), p).toBe(false)
    }
  })

  it('allows an unknown route rather than blocking forever', () => {
    expect(mayPrompt('/nothing-here')).toBe(true)
  })
})
