import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent,
} from 'react'
import { FlagIcon } from '../../icons.tsx'
import { putCardFlag, type CardFlagCategory } from './ellaApi.ts'

const CATEGORIES: { id: CardFlagCategory; label: string }[] = [
  { id: 'text', label: 'Text' },
  { id: 'audio', label: 'Audio' },
  { id: 'other', label: 'Other' },
]

const NOTE_MAX = 150

type CardFlagControlProps = {
  cardId: number
}

function CardFlagControl({ cardId }: CardFlagControlProps) {
  const formId = useId()
  const [flagCardId, setFlagCardId] = useState(cardId)
  const [open, setOpen] = useState(false)
  const [category, setCategory] = useState<CardFlagCategory>('text')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  /** True only when pointer went down on the dimmed area (not a form resize drag). */
  const backdropPressRef = useRef(false)

  // Reset the flag form when the study card changes (render-time adjust).
  if (flagCardId !== cardId) {
    setFlagCardId(cardId)
    setOpen(false)
    setCategory('text')
    setNote('')
    setBusy(false)
    setError('')
    setSaved(false)
    backdropPressRef.current = false
  }

  useEffect(() => {
    if (!open) {
      return
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !busy) {
        setOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, busy])

  function close() {
    if (!busy) {
      setOpen(false)
    }
  }

  function onBackdropMouseDown(e: MouseEvent<HTMLDivElement>) {
    backdropPressRef.current = e.target === e.currentTarget
  }

  function onBackdropClick(e: MouseEvent<HTMLDivElement>) {
    // Require press + release on the dimmed area so textarea resize mouseups
    // that land on the backdrop do not dismiss the dialog.
    if (e.target === e.currentTarget && backdropPressRef.current) {
      close()
    }
    backdropPressRef.current = false
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (busy) {
      return
    }
    setError('')
    setBusy(true)
    try {
      await putCardFlag({
        cardId,
        category,
        note: note.trim().slice(0, NOTE_MAX),
      })
      setSaved(true)
      setOpen(false)
    } catch {
      setError('Could not save flag. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="ella-card-flag">
      <button
        type="button"
        className="ella-card-flag-toggle"
        aria-label={saved ? 'Card flagged — edit flag' : 'Flag card issue'}
        aria-expanded={open}
        aria-controls={open ? formId : undefined}
        data-saved={saved ? 'true' : undefined}
        onClick={() => {
          setError('')
          setOpen((v) => !v)
        }}
      >
        <FlagIcon />
      </button>

      {open ? (
        <div
          className="ella-card-flag-backdrop"
          role="presentation"
          onMouseDown={onBackdropMouseDown}
          onClick={onBackdropClick}
        >
          <form
            id={formId}
            className="ella-card-flag-form"
            role="dialog"
            aria-modal="true"
            aria-labelledby={`${formId}-title`}
            onSubmit={(e) => void onSubmit(e)}
          >
            <p id={`${formId}-title`} className="ella-card-flag-heading">
              Flag issue
            </p>
            <fieldset className="ella-card-flag-categories" disabled={busy}>
              <legend className="ella-card-flag-legend">Category</legend>
              <div className="ella-card-flag-category-row">
                {CATEGORIES.map((c) => (
                  <label key={c.id} className="ella-card-flag-category">
                    <input
                      type="radio"
                      name="flag-category"
                      value={c.id}
                      checked={category === c.id}
                      onChange={() => setCategory(c.id)}
                    />
                    {c.label}
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="ella-card-flag-note-label" htmlFor={`${formId}-note`}>
              Note (optional)
            </label>
            <textarea
              id={`${formId}-note`}
              className="ella-card-flag-note"
              value={note}
              onChange={(e) => setNote(e.target.value.slice(0, NOTE_MAX))}
              maxLength={NOTE_MAX}
              rows={3}
              disabled={busy}
              placeholder="What’s wrong?"
            />
            <p className="ella-card-flag-count">
              {note.length}/{NOTE_MAX}
            </p>
            {error ? <p className="form-error">{error}</p> : null}
            <div className="ella-card-flag-actions">
              <button
                type="button"
                className="ella-card-flag-cancel"
                onClick={close}
                disabled={busy}
              >
                Cancel
              </button>
              <button type="submit" className="ella-section-start" disabled={busy}>
                {busy ? 'Saving…' : 'Submit'}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  )
}

export default CardFlagControl
