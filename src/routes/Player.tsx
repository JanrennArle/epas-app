import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { ArrowLeft, LockSimple } from '@phosphor-icons/react'
import { getModule } from '../content'
import { bankFor } from '../content/bank'
import { TASKS } from '../content/tasks'
import {
  itemState,
  moduleOutline,
  outcomeEntry,
  outcomeItem,
  outcomeItems,
  taskItem,
  type CourseItem,
} from '../lib/course'
import { markOutcomeComplete, moduleFacts } from '../lib/store'
import type { Module } from '../lib/types'
import { BlockRenderer } from '../ui/blocks/BlockRenderer'
import { Quiz } from '../ui/Quiz'
import { ButtonLink, Card } from '../ui/kit'
import TaskSheet from './TaskSheet'

/**
 * The player's routes, as a placeholder until task 4.1 builds the frame (the
 * outline, the next-item bar, the drawer). What is already here is what 4.1
 * must keep, because each is a trap that has cost this project a release:
 *
 * - The item is looked up from the route params on every render; nothing is
 *   copied from a param into state. The body is keyed by the item's route, so
 *   when the router keeps this component mounted and only the params change,
 *   the old item's body (quiz answers, a lab's run) is thrown away rather than
 *   shown under the new item.
 * - A locked item renders the lock card and nothing of itself, so a deep link
 *   cannot read a lesson or run a lab before the module's pre-test.
 * - An outcome route only ever serves that outcome's readings, labs and quiz,
 *   and a task route only a task that lives in this module (`outcomeItem`,
 *   `taskItem` in `src/lib/course.ts`).
 */

function outlineOf(m: Module) {
  return moduleOutline(m, TASKS, bankFor(m.id, 'A').length)
}

/** The not-found card. A link back to the module page when the module exists, else home. */
function NotFound({ module }: { module: Module | undefined }) {
  return (
    <Card style={{ maxWidth: 560 }}>
      <h1 style={{ margin: 0, fontSize: 'var(--text-xl)', lineHeight: 'var(--text-xl-lh)', fontWeight: 700 }}>Not found</h1>
      <p style={{ margin: 'var(--space-3) 0 var(--space-5)', color: 'var(--ink-2)' }}>
        There is nothing at this address.
      </p>
      {module
        ? <ButtonLink to={`/m/${module.id}`}>Back to the module page</ButtonLink>
        : <ButtonLink to="/">Back to home</ButtonLink>}
    </Card>
  )
}

/** `/m/:moduleId/lo/:outcomeId`: replace the address with the outcome's first item not done, or its first item. */
export function OutcomeRedirect() {
  const { moduleId = '', outcomeId = '' } = useParams()
  const m = getModule(moduleId)
  const entry = m ? outcomeEntry(outlineOf(m), outcomeId, moduleFacts(m.id)) : null
  if (!m || !entry) return <NotFound module={m} />
  return <Navigate to={entry.route} replace />
}

/** `/m/:moduleId/lo/:outcomeId/:itemId` and `/m/:moduleId/task/:taskId`. */
export default function Player() {
  const { moduleId = '', outcomeId = '', itemId = '', taskId } = useParams()
  const m = getModule(moduleId)
  const outline = m ? outlineOf(m) : []
  const item = taskId === undefined ? outcomeItem(outline, outcomeId, itemId) : taskItem(outline, taskId)

  if (!m || !item) return <NotFound module={m} />

  const locked = itemState(item, moduleFacts(m.id)) === 'locked'

  return (
    <article style={{ maxWidth: 720 }}>
      <Link to={`/m/${m.id}`} className="back">
        <ArrowLeft weight="bold" aria-hidden />
        {m.title}
      </Link>
      {item.kind !== 'task' && (
        <>
          <p style={{ margin: 'var(--space-4) 0 var(--space-2)', color: 'var(--ink-3)', fontSize: 'var(--text-sm)' }}>{item.meta}</p>
          <h1 style={{ margin: '0 0 var(--space-6)', fontSize: 'var(--text-xl)', lineHeight: 'var(--text-xl-lh)', fontWeight: 700 }}>{item.title}</h1>
        </>
      )}
      {locked
        ? <Locked moduleId={m.id} />
        : <ItemBody key={item.route} module={m} item={item} />}
    </article>
  )
}

function Locked({ moduleId }: { moduleId: string }) {
  return (
    <Card>
      <LockSimple size={28} weight="regular" aria-hidden />
      <p style={{ margin: 'var(--space-3) 0 var(--space-5)', fontWeight: 600 }}>This opens after the pre-test</p>
      <ButtonLink variant="primary" to={`/m/${moduleId}/test/pre`}>Take the pre-test</ButtonLink>
    </Card>
  )
}

/** One item's body. Mounted fresh for every item (see the key above). */
function ItemBody({ module: m, item }: { module: Module; item: CourseItem }) {
  const navigate = useNavigate()

  if (item.kind === 'task') return <TaskSheet />

  const outcome = m.outcomes.find(o => o.id === item.outcomeId)
  if (!outcome) return null

  if (item.kind === 'quiz') {
    return (
      <Quiz
        items={outcome.quiz}
        moduleId={m.id}
        onFinish={() => {
          markOutcomeComplete(m.id, outcome.id)
          navigate(`/m/${m.id}`)
        }}
      />
    )
  }

  const body = outcomeItems(outcome).find(i => `${outcome.id}/${i.id}` === item.key)
  if (!body) return null
  if (body.kind === 'reading') return <BlockRenderer blocks={body.blocks} moduleId={m.id} />
  return (
    <BlockRenderer
      blocks={[{ kind: 'interactive', simId: body.simId, ...(body.config === undefined ? {} : { config: body.config }) }]}
      moduleId={m.id}
    />
  )
}
