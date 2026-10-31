import { useState, type ChangeEvent } from 'react'
import { EyeIcon, EyeOffIcon } from '../icons.tsx'

function PasswordField({
  name,
  label,
  autoComplete,
  value,
  onChange,
  required = false,
}: {
  name: string
  label: string
  autoComplete: string
  value?: string
  onChange?: (event: ChangeEvent<HTMLInputElement>) => void
  required?: boolean
}) {
  const [visible, setVisible] = useState(false)

  return (
    <label>
      {label}
      <div className="password-field">
        <input
          name={name}
          type={visible ? 'text' : 'password'}
          autoComplete={autoComplete}
          required={required}
          value={value}
          onChange={onChange}
          onCopy={(event) => event.preventDefault()}
          onCut={(event) => event.preventDefault()}
          onPaste={(event) => event.preventDefault()}
          onDrop={(event) => event.preventDefault()}
        />
        <button
          type="button"
          className="password-toggle"
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          onClick={() => setVisible((current) => !current)}
        >
          {visible ? <EyeIcon /> : <EyeOffIcon />}
        </button>
      </div>
    </label>
  )
}

export default PasswordField
