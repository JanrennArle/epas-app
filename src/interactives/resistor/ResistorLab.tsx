import { useState } from 'react'
import type { BandCount } from '../../lib/resistor'
import { Chip } from '../../ui/kit'
import type { InteractiveProps } from '../types'
import { DecodeTab } from './DecodeTab'
import { EncodeTab } from './EncodeTab'
import { QuizTab } from './QuizTab'

type Tab = 'decode' | 'encode' | 'quiz'

const TABS: ReadonlyArray<{ id: Tab; name: string }> = [
  { id: 'decode', name: 'Decode' },
  { id: 'encode', name: 'Encode' },
  { id: 'quiz', name: 'Quiz' },
]

/**
 * The resistor colour code lab. Practice only: it keeps nothing, scores
 * nothing and reports nothing, so it takes no config and ignores the
 * module it opens in. All three tabs stay mounted and hidden when not
 * showing, so each keeps what the student set.
 */
export function ResistorLab(_props: InteractiveProps) {
  const [tab, setTab] = useState<Tab>('decode')
  const [count, setCount] = useState<BandCount>(4)
  const [sheets, setSheets] = useState<Record<Tab, boolean>>({ decode: true, encode: true, quiz: false })

  return (
    <div className="rcc">
      <div className="rcc-bar">
        <div className="chips" role="group" aria-label="Lab mode">
          {TABS.map((t) => (
            <Chip key={t.id} pressed={tab === t.id} onClick={() => setTab(t.id)}>{t.name}</Chip>
          ))}
        </div>
        <div className="chips">
          {tab !== 'quiz' && (
            <div className="chips" role="group" aria-label="Bands">
              <Chip pressed={count === 4} onClick={() => setCount(4)}>4 bands</Chip>
              <Chip pressed={count === 5} onClick={() => setCount(5)}>5 bands</Chip>
            </div>
          )}
          <Chip pressed={sheets[tab]} onClick={() => setSheets({ ...sheets, [tab]: !sheets[tab] })}>Cheat sheet</Chip>
        </div>
      </div>
      <section hidden={tab !== 'decode'} aria-label="Decode">
        <DecodeTab count={count} sheet={sheets.decode} />
      </section>
      <section hidden={tab !== 'encode'} aria-label="Encode">
        <EncodeTab count={count} sheet={sheets.encode} onCount={setCount} />
      </section>
      <section hidden={tab !== 'quiz'} aria-label="Quiz">
        <QuizTab sheet={sheets.quiz} count={count} />
      </section>
    </div>
  )
}
