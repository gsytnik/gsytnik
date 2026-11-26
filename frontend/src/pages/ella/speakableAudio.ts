import { resolveAudio } from './ellaApi.ts'

/** Client cache must expire before server presign TTL (1h). */
const CLIENT_URL_TTL_MS = 50 * 60 * 1000
/** Cap preloaded media elements (prefetch window can include forms-heavy cards). */
const MEDIA_POOL_MAX = 32
/** Max wait for an in-flight preload before starting play anyway. */
const MEDIA_READY_WAIT_MS = 2000

type CacheEntry = {
  url: string
  expiresAt: number
  audio?: HTMLAudioElement
  mediaReady?: Promise<void>
}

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

function isPooledAudio(audio: HTMLAudioElement): boolean {
  for (const entry of urlCache.values()) {
    if (entry.audio === audio) {
      return true
    }
  }
  return false
}

function disposeMedia(entry: CacheEntry) {
  const audio = entry.audio
  if (!audio) {
    return
  }
  if (currentAudio === audio) {
    audio.pause()
    currentAudio = null
  }
  audio.removeAttribute('src')
  audio.src = ''
  audio.load()
  entry.audio = undefined
  entry.mediaReady = undefined
}

/** Soft-stop the playing element so pooled buffers stay warm. */
function abortCurrentPlayback() {
  if (currentAudio) {
    currentAudio.pause()
    try {
      currentAudio.currentTime = 0
    } catch {
      // Some browsers throw if currentTime is set before metadata.
    }
    if (!isPooledAudio(currentAudio)) {
      currentAudio.src = ''
    }
    currentAudio = null
  }
  if (settleCurrentPlay) {
    const settle = settleCurrentPlay
    settleCurrentPlay = null
    settle('aborted')
  }
}

const RESOLVE_AUDIO_BATCH = 100

function touchEntry(key: string) {
  const entry = urlCache.get(key)
  if (!entry) {
    return
  }
  urlCache.delete(key)
  urlCache.set(key, entry)
}

function evictMediaOverflow() {
  let mediaCount = 0
  for (const entry of urlCache.values()) {
    if (entry.audio) {
      mediaCount += 1
    }
  }
  if (mediaCount <= MEDIA_POOL_MAX) {
    return
  }
  for (const entry of urlCache.values()) {
    if (!entry.audio) {
      continue
    }
    if (entry.audio === currentAudio) {
      continue
    }
    disposeMedia(entry)
    mediaCount -= 1
    if (mediaCount <= MEDIA_POOL_MAX) {
      return
    }
  }
}

function cacheGet(key: string): string | null {
  const entry = urlCache.get(key)
  if (!entry) {
    return null
  }
  if (Date.now() >= entry.expiresAt) {
    disposeMedia(entry)
    urlCache.delete(key)
    return null
  }
  touchEntry(key)
  return entry.url
}

function cacheSet(key: string, url: string) {
  const existing = urlCache.get(key)
  if (existing) {
    if (existing.url !== url) {
      disposeMedia(existing)
    }
    existing.url = url
    existing.expiresAt = Date.now() + CLIENT_URL_TTL_MS
    touchEntry(key)
    return
  }
  urlCache.set(key, { url, expiresAt: Date.now() + CLIENT_URL_TTL_MS })
}

function cacheDelete(key: string) {
  const entry = urlCache.get(key)
  if (entry) {
    disposeMedia(entry)
  }
  urlCache.delete(key)
}

/** Start buffering a clip for a cached URL. Best-effort; iOS may defer until a gesture. */
function warmMedia(key: string, url: string): void {
  const entry = urlCache.get(key)
  if (!entry || entry.url !== url) {
    return
  }
  if (entry.audio) {
    touchEntry(key)
    return
  }

  const audio = new Audio()
  audio.preload = 'auto'
  audio.src = url
  entry.audio = audio
  entry.mediaReady = new Promise<void>((resolve) => {
    let settled = false
    const finish = () => {
      if (settled) {
        return
      }
      settled = true
      resolve()
    }
    audio.addEventListener('canplaythrough', finish, { once: true })
    audio.addEventListener('error', finish, { once: true })
    try {
      audio.load()
    } catch {
      finish()
    }
  })
  touchEntry(key)
  evictMediaOverflow()
}

async function waitForMediaReady(entry: CacheEntry): Promise<void> {
  if (!entry.mediaReady) {
    return
  }
  await Promise.race([
    entry.mediaReady,
    new Promise<void>((resolve) => {
      setTimeout(resolve, MEDIA_READY_WAIT_MS)
    }),
  ])
  // If canplaythrough never fired (common on iOS before a gesture), don't
  // re-block later plays on the same pending promise.
  entry.mediaReady = Promise.resolve()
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
      warmMedia(key, cached)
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
      warmMedia(key, url)
      return url
    } finally {
      urlInFlight.delete(key)
    }
  })()

  urlInFlight.set(key, request)
  return request
}

/**
 * Warm the shared URL + media cache for upcoming phrases (session rolling prefetch).
 * Batches uncached keys into /ella/resolve-audio, then starts HTMLAudioElement preloads.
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
    for (const key of keys) {
      const url = cacheGet(key)
      if (url) {
        warmMedia(key, url)
      }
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
            warmMedia(key, url)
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

  for (const key of keys) {
    const url = cacheGet(key)
    if (url) {
      warmMedia(key, url)
    }
  }
}

async function audioForPlay(
  key: string,
  url: string,
): Promise<HTMLAudioElement> {
  cacheSet(key, url)
  const entry = urlCache.get(key)
  if (!entry) {
    return new Audio(url)
  }
  warmMedia(key, url)
  await waitForMediaReady(entry)
  if (entry.audio && entry.url === url) {
    return entry.audio
  }
  return new Audio(url)
}

function playAudioElement(
  audio: HTMLAudioElement,
  generation: number,
): Promise<'ok' | 'aborted'> {
  return new Promise((resolve, reject) => {
    if (generation !== playGeneration) {
      resolve('aborted')
      return
    }

    abortCurrentPlayback()

    audio.playbackRate = speakPlaybackRate
    try {
      audio.currentTime = 0
    } catch {
      // Ignore until metadata is ready; play() still starts from the beginning.
    }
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
  const key = phrase.trim()
  onPhase?.('resolving')
  let url = await resolveUrl(key)
  if (!url) {
    return 'missing'
  }
  try {
    onPhase?.('playing')
    const audio = await audioForPlay(key, url)
    return await playAudioElement(audio, generation)
  } catch {
    // Likely expired presign (or transient network). Drop cache and re-resolve once.
    if (generation !== playGeneration) {
      return 'aborted'
    }
    onPhase?.('resolving')
    url = await resolveUrl(key, { bypassCache: true })
    if (!url) {
      return 'missing'
    }
    try {
      onPhase?.('playing')
      const audio = await audioForPlay(key, url)
      return await playAudioElement(audio, generation)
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
