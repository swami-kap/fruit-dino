import { useState } from 'react'
import { MAX_FINDING_LENGTH, isValidFindingText, makeFinding } from '../game/findings.js'

export default function Findings({ name, store, onBack }) {
  const [text, setText] = useState('')
  const [status, setStatus] = useState('idle') // 'idle' | 'sending' | 'sent' | 'error'
  const poster = name || 'Anonymous'
  const canSubmit = isValidFindingText(text) && status !== 'sending'

  const submit = async (e) => {
    e.preventDefault()
    if (!canSubmit) return
    setStatus('sending')
    try {
      await store.add(makeFinding({ name: poster, text }))
      setText('')
      setStatus('sent')
    } catch {
      setStatus('error')
    }
  }

  return (
    <form className="setup board findings" onSubmit={submit}>
      <h1 className="title">💡 Report a finding</h1>
      <p className="setup__details">Spotted something odd, or have a question about the game? Write it here.</p>
      <textarea
        className="findings__text"
        data-testid="finding-text"
        value={text}
        maxLength={MAX_FINDING_LENGTH}
        rows={6}
        placeholder="What did you see, and what did you expect?"
        onChange={(e) => {
          setText(e.target.value)
          if (status !== 'sending') setStatus('idle')
        }}
      />
      <div className="findings__meta">
        <span>Posting as {poster}</span>
        <span>
          {text.length}/{MAX_FINDING_LENGTH}
        </span>
      </div>
      {status === 'sent' && (
        <p className="findings__status" role="status">
          Sent! Add another, or go back to the game.
        </p>
      )}
      {status === 'error' && (
        <p className="findings__status findings__status--error" role="alert">
          Could not send. Try again.
        </p>
      )}
      <button className="btn btn--play" type="submit" disabled={!canSubmit}>
        {status === 'sending' ? 'Sending...' : 'Submit'}
      </button>
      <button className="btn btn--small" type="button" onClick={onBack}>
        Back
      </button>
    </form>
  )
}
