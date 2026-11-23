import { useState } from 'react'
import { CopyIcon } from '../icons.tsx'

function RecoveryCodeView({
  recoveryCode,
  onSaved,
  locked = false,
}: {
  recoveryCode: string
  onSaved: () => void
  locked?: boolean
}) {
  const [copied, setCopied] = useState(false)

  async function copyRecoveryCode() {
    try {
      await navigator.clipboard.writeText(recoveryCode)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  return (
    <>
      <h1>Create Account</h1>
      <p>Save this recovery code. It is shown once.</p>
      <p>Without it, this account cannot be recovered until a verified email is added.</p>
      <div className="recovery-code-row">
        <button
          type="button"
          className="recovery-code-hit"
          onClick={() => void copyRecoveryCode()}
          aria-label={copied ? 'Recovery code copied' : 'Copy recovery code'}
        >
          <span className="recovery-code">{recoveryCode}</span>
          <span className="recovery-copy" aria-hidden="true">
            <CopyIcon />
          </span>
        </button>
        {copied ? (
          <span className="field-help" aria-live="polite">
            Copied
          </span>
        ) : null}
      </div>
      <div className="register-actions">
        <button
          type="button"
          className="register-submit"
          onClick={onSaved}
          disabled={locked}
        >
          {locked ? 'Signing In...' : 'Recovery Code Saved'}
        </button>
      </div>
    </>
  )
}

export default RecoveryCodeView
