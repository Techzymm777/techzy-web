import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadShell } from './helpers/dom.js'

// Fake <audio>: play() resolves or rejects (autoplay policy) per test.
let autoplayAllowed
let audios
class FakeAudio {
  constructor(src) {
    this.src = src
    this.volume = 1
    this.paused = true
    this.play = vi.fn(() => {
      if (!autoplayAllowed) return Promise.reject(new DOMException('blocked', 'NotAllowedError'))
      this.paused = false
      return Promise.resolve()
    })
    this.pause = vi.fn(() => {
      this.paused = true
    })
    audios.push(this)
  }
}

let initSound
const btns = () => [...document.querySelectorAll('[data-sound-toggle]')]
const flush = () => new Promise((r) => setTimeout(r, 0))

beforeEach(async () => {
  vi.resetModules()
  audios = []
  autoplayAllowed = true
  vi.stubGlobal('Audio', FakeAudio)
  // Fades complete in a single synchronous frame.
  vi.stubGlobal('requestAnimationFrame', (cb) => {
    cb(performance.now() + 10_000)
    return 1
  })
  vi.stubGlobal('cancelAnimationFrame', () => {})
  // document.body.appendChild(el) needs a real Node; keep the fake out of the DOM.
  vi.spyOn(document.body, 'appendChild').mockImplementation((n) => n)
  loadShell()
  ;({ initSound } = await import('../src/motion/sound.js'))
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('sound', () => {
  it('is a no-op without toggles', () => {
    document.querySelectorAll('[data-sound-toggle]').forEach((b) => b.remove())
    initSound()
    expect(audios).toHaveLength(0)
  })

  it('defaults ON: both toggles pressed, ambient loop plays and fades to 0.35', () => {
    initSound()
    btns().forEach((b) => {
      expect(b.getAttribute('aria-pressed')).toBe('true')
      expect(b.getAttribute('aria-label')).toBe('Turn sound off')
    })
    expect(audios).toHaveLength(1)
    expect(audios[0].src).toBe('/audio/ambient-loop.m4a')
    expect(audios[0].loop).toBe(true)
    expect(audios[0].play).toHaveBeenCalled()
    expect(audios[0].volume).toBeCloseTo(0.35)
  })

  it('the track file exists in /public', async () => {
    const { existsSync } = await import('node:fs')
    const { resolve } = await import('node:path')
    expect(existsSync(resolve(__dirname, '../public/audio/ambient-loop.m4a'))).toBe(true)
  })

  it('toggle off fades out and pauses; toggle on resumes; both toggles stay in sync', () => {
    initSound()
    btns()[0].click()
    btns().forEach((b) => {
      expect(b.getAttribute('aria-pressed')).toBe('false')
      expect(b.getAttribute('aria-label')).toBe('Turn sound on')
    })
    expect(audios[0].volume).toBe(0)
    expect(audios[0].pause).toHaveBeenCalled()

    btns()[1].click()
    btns().forEach((b) => expect(b.getAttribute('aria-pressed')).toBe('true'))
    expect(audios).toHaveLength(1) // reuses the same element
    expect(audios[0].play).toHaveBeenCalledTimes(2)
  })

  it('when autoplay is blocked, starts on the first user interaction', async () => {
    autoplayAllowed = false
    initSound()
    await flush()
    autoplayAllowed = true
    audios[0].play.mockClear()
    window.dispatchEvent(new Event('pointerdown'))
    expect(audios[0].play).toHaveBeenCalledTimes(1)
    // One-shot: later interactions don't restart it.
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }))
    expect(audios[0].play).toHaveBeenCalledTimes(1)
  })

  it('keeps trying until the browser allows it (on touch, the finger must lift first)', async () => {
    autoplayAllowed = false
    initSound()
    await flush()
    window.dispatchEvent(new Event('pointerdown')) // touch down: not yet a gesture that unlocks sound
    await flush()
    expect(audios[0].paused).toBe(true)
    autoplayAllowed = true
    window.dispatchEvent(new Event('pointerup'))
    expect(audios[0].paused).toBe(false)
    // The click that follows the same tap must not restart it.
    audios[0].play.mockClear()
    window.dispatchEvent(new Event('click'))
    expect(audios[0].play).not.toHaveBeenCalled()
  })

  it('shows the toggle as off while blocked, and on once sound starts', async () => {
    autoplayAllowed = false
    initSound()
    await flush()
    btns().forEach((b) => expect(b.getAttribute('aria-pressed')).toBe('false'))
    autoplayAllowed = true
    window.dispatchEvent(new Event('pointerdown'))
    await flush()
    btns().forEach((b) => expect(b.getAttribute('aria-pressed')).toBe('true'))
  })

  it('pressing the toggle while blocked turns sound on; pressing it again keeps it off', async () => {
    autoplayAllowed = false
    initSound()
    await flush()
    autoplayAllowed = true
    btns()[0].click()
    expect(audios[0].paused).toBe(false)
    expect(btns()[0].getAttribute('aria-pressed')).toBe('true')
    btns()[0].click()
    audios[0].play.mockClear()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }))
    expect(audios[0].play).not.toHaveBeenCalled()
  })

  it('fades in even when the first frame is stamped before the fade began', () => {
    // Browsers stamp a frame with its start time, which can precede the call.
    let first = true
    vi.stubGlobal('requestAnimationFrame', (cb) => {
      const t = first ? performance.now() - 50 : performance.now() + 10_000
      first = false
      cb(t)
      return 1
    })
    const RealAudio = FakeAudio
    vi.stubGlobal('Audio', class extends RealAudio {
      get volume() { return this._v }
      set volume(v) {
        if (v < 0 || v > 1) throw new DOMException('out of range', 'IndexSizeError')
        this._v = v
      }
      constructor(src) { super(src); delete this.volume; this._v = 1 }
    })
    expect(() => initSound()).not.toThrow()
    expect(audios[0].volume).toBeCloseTo(0.35)
  })

  it('pauses when the tab is hidden and resumes when visible', () => {
    initSound()
    const hidden = (v) => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: v })
      document.dispatchEvent(new Event('visibilitychange'))
    }
    hidden(true)
    expect(audios[0].pause).toHaveBeenCalled()
    audios[0].play.mockClear()
    hidden(false)
    expect(audios[0].play).toHaveBeenCalled()
  })

  it('stays paused on return to the tab when sound is off', () => {
    initSound()
    btns()[0].click()
    audios[0].play.mockClear()
    Object.defineProperty(document, 'hidden', { configurable: true, value: false })
    document.dispatchEvent(new Event('visibilitychange'))
    expect(audios[0].play).not.toHaveBeenCalled()
  })
})
