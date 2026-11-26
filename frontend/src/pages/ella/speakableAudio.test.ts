import { afterEach, beforeEach, expect, test, vi } from 'vitest'

const resolveAudio = vi.fn()

vi.mock('./ellaApi.ts', () => ({
  resolveAudio: (...args: unknown[]) => resolveAudio(...args),
}))

type MockAudio = EventTarget & {
  src: string
  preload: string
  playbackRate: number
  currentTime: number
  paused: boolean
  endAfterPlay: boolean
  load: ReturnType<typeof vi.fn>
  play: ReturnType<typeof vi.fn>
  pause: ReturnType<typeof vi.fn>
  removeAttribute: ReturnType<typeof vi.fn>
}

const created: MockAudio[] = []

function installAudioMock() {
  created.length = 0

  class FakeAudio extends EventTarget {
    preload = ''
    playbackRate = 1
    currentTime = 0
    paused = true
    endAfterPlay = true
    private _src = ''
    load = vi.fn()
    pause = vi.fn(() => {
      this.paused = true
    })
    removeAttribute = vi.fn((name: string) => {
      if (name === 'src') {
        this._src = ''
      }
    })
    play = vi.fn(() => {
      this.paused = false
      if (this.endAfterPlay) {
        queueMicrotask(() => {
          this.dispatchEvent(new Event('ended'))
        })
      }
      return Promise.resolve()
    })

    constructor(url?: string) {
      super()
      created.push(this as unknown as MockAudio)
      if (url) {
        this.src = url
      }
    }

    get src() {
      return this._src
    }

    set src(value: string) {
      this._src = value
      if (value) {
        queueMicrotask(() => {
          this.dispatchEvent(new Event('canplaythrough'))
        })
      }
    }
  }

  vi.stubGlobal('Audio', FakeAudio)
}

beforeEach(() => {
  resolveAudio.mockReset()
  installAudioMock()
  vi.resetModules()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

async function loadModule() {
  return import('./speakableAudio.ts')
}

test('prefetchAudio resolves URLs and starts media preload', async () => {
  resolveAudio.mockResolvedValue({
    voice: 'rex',
    assets: {
      привет: { objectKey: 'k1', url: 'https://cdn.example/a.mp3' },
    },
  })

  const { prefetchAudio } = await loadModule()
  await prefetchAudio(['привет'])

  expect(resolveAudio).toHaveBeenCalledWith(['привет'])
  expect(created).toHaveLength(1)
  expect(created[0].preload).toBe('auto')
  expect(created[0].src).toBe('https://cdn.example/a.mp3')
  expect(created[0].load).toHaveBeenCalled()
})

test('playSpeakTexts reuses the preloaded Audio element', async () => {
  resolveAudio.mockResolvedValue({
    voice: 'rex',
    assets: {
      мама: { objectKey: 'k2', url: 'https://cdn.example/b.mp3' },
    },
  })

  const { prefetchAudio, playSpeakTexts } = await loadModule()
  await prefetchAudio(['мама'])
  expect(created).toHaveLength(1)
  const pooled = created[0]

  await Promise.resolve()
  await Promise.resolve()

  const status = await playSpeakTexts(['мама'])
  expect(status).toBe('ok')
  expect(created).toHaveLength(1)
  expect(pooled.play).toHaveBeenCalled()
  expect(resolveAudio).toHaveBeenCalledTimes(1)
})

test('abort soft-stops pooled media without clearing src', async () => {
  resolveAudio.mockResolvedValue({
    voice: 'rex',
    assets: {
      один: { objectKey: 'k3', url: 'https://cdn.example/c.mp3' },
      два: { objectKey: 'k4', url: 'https://cdn.example/d.mp3' },
    },
  })

  const { prefetchAudio, playSpeakTexts } = await loadModule()
  await prefetchAudio(['один', 'два'])
  await Promise.resolve()
  await Promise.resolve()

  const first = created[0]
  first.endAfterPlay = false

  const firstPlay = playSpeakTexts(['один'])
  await vi.waitFor(() => {
    expect(first.play).toHaveBeenCalled()
  })

  await playSpeakTexts(['два'])
  await firstPlay

  expect(first.pause).toHaveBeenCalled()
  expect(first.src).toBe('https://cdn.example/c.mp3')
  expect(created).toHaveLength(2)
})

test('play without prefetch still works and pools the element', async () => {
  resolveAudio.mockResolvedValue({
    voice: 'rex',
    assets: {
      кот: { objectKey: 'k5', url: 'https://cdn.example/e.mp3' },
    },
  })

  const { playSpeakTexts } = await loadModule()
  const status = await playSpeakTexts(['кот'])
  expect(status).toBe('ok')
  expect(created).toHaveLength(1)
  expect(created[0].src).toBe('https://cdn.example/e.mp3')
  expect(created[0].play).toHaveBeenCalled()

  created[0].play.mockClear()
  await playSpeakTexts(['кот'])
  expect(resolveAudio).toHaveBeenCalledTimes(1)
  expect(created).toHaveLength(1)
  expect(created[0].play).toHaveBeenCalled()
})
