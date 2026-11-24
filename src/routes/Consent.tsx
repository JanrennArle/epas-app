import { useState } from 'react'
import { useNavigate } from 'react-router'
import { loadState, setConsent } from '../lib/store'
import { Button, Card } from '../ui/kit'

/**
 * Consent (screens/consent.md): the research decision, per student. One card in bare
 * chrome. The words are master's, word for word (tests/consent-screen.test.tsx), and the
 * two answers carry equal weight: a primary "I agree" would steer a decision that must
 * be free. Declining still opens the whole app. The gate that sends a student here is
 * in `Shell`, never on this screen.
 */
export default function Consent() {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const code = loadState().participant.code

  function agree(research: boolean) {
    setConsent(research ? name : undefined, research)
    navigate('/', { replace: true })
  }

  return (
    <div className="page consent">
      <Card>
        <h1>Before you start</h1>
        <p className="consent-lede">
          This app is part of a study your teacher is running on how well an interactive
          resource helps you learn Electronics Products Assembly and Servicing.
        </p>

        <h2>What is recorded</h2>
        <ul>
          <li>Your answers to the quizzes and the tests, and how you used the simulations.</li>
          <li>A participant code, <strong className="code-inline">{code}</strong>, which identifies your work.</li>
          <li>Your name, only if you choose to give it below.</li>
        </ul>
        <h2>Where it goes</h2>
        <p>
          Everything stays on this device. Nothing is sent anywhere. Your teacher receives
          your results only when you choose to export them and hand them in. You can take
          part without giving your name, and you can ask your teacher to remove your results at any time.
        </p>
        <h2>If you would rather not take part</h2>
        <p>
          You can still use the whole app. It is your coursework either way. Your work simply
          stays out of the study, and nothing of yours is included in what your teacher reports.
        </p>

        <label className="field-label" htmlFor="consent-name">
          Your name (optional)
        </label>
        <input id="consent-name" className="input input--text" value={name} onChange={e => setName(e.target.value)}
          placeholder="Leave blank to stay anonymous" />

        <div className="consent-answers">
          <Button onClick={() => agree(true)}>
            I agree to take part
          </Button>
          <Button onClick={() => agree(false)}>
            Use the app without taking part
          </Button>
        </div>
      </Card>
    </div>
  )
}
