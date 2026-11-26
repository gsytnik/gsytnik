import { useRef, useState, type ReactNode } from 'react'
import { SpeakerIcon } from '../../icons.tsx'
import { playSpeakTexts } from './speakableAudio.ts'

type SpeakableTextProps = {
  /** Visible label. */
  children: ReactNode
  /** Phrase to resolve/play; defaults to string children when possible. */
  speakText?: string
  /** Multiple phrases played in order (e.g. он X then она X). Overrides speakText. */
  speakTexts?: string[]
  className?: string
  /** Speaker cue next to the text. Off for dense grids (e.g. verb forms). */
  showIcon?: boolean
  /** Keep the speaker icon visible (alphabet Speak faces). Default: hover/focus. */
  iconAlwaysVisible?: boolean
}

function SpeakableText({
  children,
  speakText,
  speakTexts,
  className,
  showIcon = true,
  iconAlwaysVisible = false,
}: SpeakableTextProps) {
  const [busy, setBusy] = useState(false)
  const [missing, setMissing] = useState(false)
  const clickIdRef = useRef(0)
  const phrases =
    speakTexts && speakTexts.length > 0
      ? speakTexts.map((t) => t.trim()).filter(Boolean)
      : [
          speakText?.trim() ||
            (typeof children === 'string' ? children.trim() : ''),
        ].filter(Boolean)

  async function onClick() {
    if (phrases.length === 0) {
      return
    }
    const clickId = ++clickIdRef.current
    setBusy(true)
    try {
      const status = await playSpeakTexts(phrases)
      if (clickId !== clickIdRef.current) {
        return
      }
      setMissing(status === 'missing')
    } catch {
      if (clickId !== clickIdRef.current) {
        return
      }
      setMissing(true)
    } finally {
      if (clickId === clickIdRef.current) {
        setBusy(false)
      }
    }
  }

  if (phrases.length === 0) {
    return <span className={className}>{children}</span>
  }

  const statusLabel = busy
    ? 'Fetching audio…'
    : missing
      ? 'Audio not available'
      : `Play audio: ${phrases.join(', ')}`

  return (
    <button
      type="button"
      className={['ella-speakable', className].filter(Boolean).join(' ')}
      onClick={() => void onClick()}
      disabled={busy}
      aria-busy={busy || undefined}
      aria-label={statusLabel}
      title={statusLabel}
      data-missing={missing && !busy ? 'true' : undefined}
      data-busy={busy ? 'true' : undefined}
      data-icon={showIcon ? 'true' : 'false'}
      data-icon-visible={iconAlwaysVisible ? 'always' : undefined}
    >
      <span className="ella-speakable-label">{children}</span>
      {showIcon ? (
        <span className="ella-speakable-icon" aria-hidden="true">
          <SpeakerIcon />
        </span>
      ) : null}
    </button>
  )
}

export default SpeakableText
