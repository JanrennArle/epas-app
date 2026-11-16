import type { QuizItem } from '../../lib/types'
import { Quiz } from '../Quiz'

/**
 * The practice quiz item's body in the player (screens/player.md, design-system.md 7.10):
 * the practice line under the item head, then the quiz. `onSubmit` tells the frame the quiz
 * in this mount has been checked, which is what puts "Go to next item" in the bar.
 */
export function QuizBody({ items, moduleId, onSubmit }: {
  items: QuizItem[]
  moduleId: string
  onSubmit: () => void
}) {
  return (
    <>
      <p className="quiz-intro">Practice. Check your answers, read the feedback, and try again if you want.</p>
      <Quiz items={items} moduleId={moduleId} onSubmit={onSubmit} />
    </>
  )
}
