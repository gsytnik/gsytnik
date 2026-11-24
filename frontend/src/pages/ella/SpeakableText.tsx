import { useRef, useState, type ReactNode } from 'react'
import { SpeakerIcon } from '../../icons.tsx'
import { resolveAudio } from './ellaApi.ts'

const urlCache = new Map<string, string>()
/** In-flight resolves so spam-clicks share one /ella/resolve-audio call per phrase. */
const urlInFlight = new Map<string, Promise<string | null>>()
let currentAudio: HTMLAudioElement | null = null
let playGeneration = 0
let settleCurrentPlay: ((status: 'ok' | 'aborted') => void) | null = null

function abortCurrentPlayback() {
  if (currentAudio) {
    currentAudio.pause()
    currentAudio.src = ''
    currentAudio = null
  }
  if (settleCurrentPlay) {
    const settle = settleCurrentPlay
    settleCurrentPlay = null
    settle('aborted')
  }
}

const RESOLVE_AUDIO_BATCH = 100

async function resolveUrl(text: string): Promise<string | null> {
  const key = text.trim()
  if (!key) {
    return null
  }
  const cached = urlCache.get(key)
  if (cached) {
    return cached
  }
  const pending = urlInFlight.get(key)
  if (pending) {
    return pending
  }

  const request = (async () => {
    try {
      const result = await resolveAudio([key])
      const url = result.assets[key]?.url
      if (!url) {
        return null
      }
      urlCache.set(key, url)
      return url
    } finally {
      urlInFlight.delete(key)
    }
  })()

  urlInFlight.set(key, request)
  return request
}

/**
 * Warm the shared URL cache for upcoming phrases (session rolling prefetch).
 * Batches uncached keys into /ella/resolve-audio and dedupes with in-flight work.
 */
export async function prefetchAudio(texts: string[]): Promise<void> {
  const keys = [
    ...new Set(texts.map((t) => t.trim()).filter(Boolean)),
  ]
  if (keys.length === 0) {
    return
  }

  const waitExisting = keys
    .map((k) => urlInFlight.get(k))
    .filter((p): p is Promise<string | null> => Boolean(p))

  const toFetch = keys.filter((k) => !urlCache.has(k) && !urlInFlight.has(k))
  if (toFetch.length === 0) {
    if (waitExisting.length > 0) {
      await Promise.all(waitExisting)
    }
    return
  }

  const batchJobs: Promise<unknown>[] = [...waitExisting]

  for (let i = 0; i < toFetch.length; i += RESOLVE_AUDIO_BATCH) {
    const chunk = toFetch.slice(i, i + RESOLVE_AUDIO_BATCH)
    const batchPromise = (async () => {
      try {
        const result = await resolveAudio(chunk)
        const byKey = new Map<string, string | null>()
        for (const key of chunk) {
          const url = result.assets[key]?.url ?? null
          if (url) {
            urlCache.set(key, url)
          }
          byKey.set(key, url)
        }
        return byKey
      } finally {
        for (const key of chunk) {
          urlInFlight.delete(key)
        }
      }
    })()

    for (const key of chunk) {
      urlInFlight.set(
        key,
        batchPromise.then((byKey) => byKey.get(key) ?? null),
      )
    }
    batchJobs.push(batchPromise)
  }

  await Promise.all(batchJobs)
}

function playUrl(url: string, generation: number): Promise<'ok' | 'aborted'> {
  return new Promise((resolve, reject) => {
    if (generation !== playGeneration) {
      resolve('aborted')
      return
    }

    abortCurrentPlayback()

    const audio = new Audio(url)
    currentAudio = audio
    settleCurrentPlay = resolve

    const finish = (status: 'ok' | 'aborted') => {
      if (settleCurrentPlay !== resolve) {
        return
      }
      settleCurrentPlay = null
      if (currentAudio === audio) {
        currentAudio = null
      }
      resolve(generation === playGeneration ? status : 'aborted')
    }

    audio.addEventListener('ended', () => finish('ok'), { once: true })
    audio.addEventListener(
      'error',
      () => {
        if (settleCurrentPlay === resolve) {
          settleCurrentPlay = null
        }
        if (currentAudio === audio) {
          currentAudio = null
        }
        reject(new Error('audio playback failed'))
      },
      { once: true },
    )
    void audio.play().catch((err) => {
      if (settleCurrentPlay === resolve) {
        settleCurrentPlay = null
      }
      if (currentAudio === audio) {
        currentAudio = null
      }
      reject(err)
    })
  })
}

/** Play one or more phrases in order. A new play call cancels the previous queue. */
async function playSpeakTexts(texts: string[]): Promise<'ok' | 'missing'> {
  const phrases = texts.map((t) => t.trim()).filter(Boolean)
  if (phrases.length === 0) {
    return 'missing'
  }

  const generation = ++playGeneration
  // Unblock any prior await stuck on a paused Audio element.
  abortCurrentPlayback()

  let anyMissing = false

  for (const phrase of phrases) {
    if (generation !== playGeneration) {
      return 'ok'
    }
    const url = await resolveUrl(phrase)
    if (!url) {
      anyMissing = true
      continue
    }
    const status = await playUrl(url, generation)
    if (status === 'aborted') {
      return 'ok'
    }
  }

  return anyMissing ? 'missing' : 'ok'
}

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

  return (
    <button
      type="button"
      className={['ella-speakable', className].filter(Boolean).join(' ')}
      onClick={() => void onClick()}
      aria-label={`Play audio: ${phrases.join(', ')}`}
      title={missing ? 'Audio not available' : 'Play audio'}
      data-missing={missing ? 'true' : undefined}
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
