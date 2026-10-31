import { useState } from 'react'
import { CopyIcon } from '../icons.tsx'

function RecoveryCodeView({
  recoveryCode,
  onSaved,
}: {
  recoveryCode: string
  onSaved: () => void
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
        <p className="recovery-code">{recoveryCode}</p>
        <button
          type="button"
          className="recovery-copy"
          onClick={() => void copyRecoveryCode()}
          aria-label={copied ? 'Recovery code copied' : 'Copy recovery code'}
        >
          <CopyIcon />
        </button>
        {copied ? <span className="field-help">Copied</span> : null}
      </div>
      <div className="register-actions">
        <button type="button" className="register-submit" onClick={onSaved}>
          Recovery Code Saved
        </button>
      </div>
    </>
  )
}

export default RecoveryCodeView
