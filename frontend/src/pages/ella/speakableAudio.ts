import { resolveAudio } from './ellaApi.ts'

/** Client cache must expire before server presign TTL (1h). */
const CLIENT_URL_TTL_MS = 50 * 60 * 1000

type CacheEntry = { url: string; expiresAt: number }

const urlCache = new Map<string, CacheEntry>()
/** In-flight resolves so spam-clicks share one /ella/resolve-audio call per phrase. */
const urlInFlight = new Map<string, Promise<string | null>>()
let currentAudio: HTMLAudioElement | null = null
let playGeneration = 0
let settleCurrentPlay: ((status: 'ok' | 'aborted') => void) | null = null
/** Session playback rate (HTMLAudioElement.playbackRate). Default 1. */
let speakPlaybackRate = 1

const SPEAK_RATE_MIN = 0.5
const SPEAK_RATE_MAX = 2

/** Set rate for upcoming clips; also updates the clip currently playing. */
export function setSpeakPlaybackRate(rate: number): void {
  const next = Math.min(SPEAK_RATE_MAX, Math.max(SPEAK_RATE_MIN, rate))
  speakPlaybackRate = next
  if (currentAudio) {
    currentAudio.playbackRate = next
  }
}

export function getSpeakPlaybackRate(): number {
  return speakPlaybackRate
}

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

function cacheGet(key: string): string | null {
  const entry = urlCache.get(key)
  if (!entry) {
    return null
  }
  if (Date.now() >= entry.expiresAt) {
    urlCache.delete(key)
    return null
  }
  return entry.url
}

function cacheSet(key: string, url: string) {
  urlCache.set(key, { url, expiresAt: Date.now() + CLIENT_URL_TTL_MS })
}

function cacheDelete(key: string) {
  urlCache.delete(key)
}

async function resolveUrl(
  text: string,
  options?: { bypassCache?: boolean },
): Promise<string | null> {
  const key = text.trim()
  if (!key) {
    return null
  }
  if (options?.bypassCache) {
    cacheDelete(key)
  } else {
    const cached = cacheGet(key)
    if (cached) {
      return cached
    }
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
      cacheSet(key, url)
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

  const toFetch = keys.filter((k) => !cacheGet(k) && !urlInFlight.has(k))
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
            cacheSet(key, url)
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
    audio.playbackRate = speakPlaybackRate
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

export type SpeakPlayPhase = 'resolving' | 'playing'

async function playPhrase(
  phrase: string,
  generation: number,
  onPhase?: (phase: SpeakPlayPhase) => void,
): Promise<'ok' | 'aborted' | 'missing'> {
  onPhase?.('resolving')
  let url = await resolveUrl(phrase)
  if (!url) {
    return 'missing'
  }
  try {
    onPhase?.('playing')
    return await playUrl(url, generation)
  } catch {
    // Likely expired presign (or transient network). Drop cache and re-resolve once.
    if (generation !== playGeneration) {
      return 'aborted'
    }
    onPhase?.('resolving')
    url = await resolveUrl(phrase, { bypassCache: true })
    if (!url) {
      return 'missing'
    }
    try {
      onPhase?.('playing')
      return await playUrl(url, generation)
    } catch {
      return 'missing'
    }
  }
}

/** Play one or more phrases in order. A new play call cancels the previous queue. */
export async function playSpeakTexts(
  texts: string[],
  onPhase?: (phase: SpeakPlayPhase) => void,
): Promise<'ok' | 'missing'> {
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
    const status = await playPhrase(phrase, generation, onPhase)
    if (status === 'aborted') {
      return 'ok'
    }
    if (status === 'missing') {
      anyMissing = true
    }
  }

  return anyMissing ? 'missing' : 'ok'
}
