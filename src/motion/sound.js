// Ambient sound behind the sound toggles (EQ bars only, no text label) — one
// in the nav (mobile/small tablet), one in the floating dock (desktop). ON by
// default: autoplay is attempted at boot, and when the browser blocks it
// (no user gesture yet) playback starts at the first interaction instead,
// with the toggles showing off until it does.
// Plays the owner-supplied ambient loop from /public/audio/ (see DEPLOY.md
// for provenance) with a 2s fade in / 0.8s fade out and suspend on tab blur.

const TRACK = '/audio/ambient-loop.m4a'
const TARGET_VOLUME = 0.35
const GESTURES = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']

let el = null
let fadeRaf = 0
let on = false

function fadeTo(target, ms, done) {
  cancelAnimationFrame(fadeRaf)
  const from = el.volume
  const t0 = performance.now()
  const step = (t) => {
    // A frame can be stamped slightly before t0; a negative volume throws and
    // would end the fade at silence.
    const k = Math.min(1, Math.max(0, (t - t0) / ms))
    el.volume = from + (target - from) * k
    if (k < 1) fadeRaf = requestAnimationFrame(step)
    else done?.()
  }
  fadeRaf = requestAnimationFrame(step)
}

function startAudio() {
  if (!el) {
    el = new Audio(TRACK)
    el.loop = true
    el.preload = 'auto'
    document.body.appendChild(el) // no UI of its own; in-DOM for inspectability
  }
  el.volume = 0
  const playing = el.play() ?? Promise.resolve()
  fadeTo(TARGET_VOLUME, 2000)
  return playing
}

function stopAudio() {
  if (!el) return
  fadeTo(0, 800, () => el.pause())
}

export function initSound() {
  // Two instances share the state: nav (mobile/small tablet) and dock (desktop).
  const btns = Array.from(document.querySelectorAll('[data-sound-toggle]'))
  if (!btns.length) return

  const setState = (next) => {
    on = next
    for (const btn of btns) {
      btn.setAttribute('aria-pressed', String(on))
      btn.setAttribute('aria-label', on ? 'Turn sound off' : 'Turn sound on')
    }
  }

  const disarm = () => GESTURES.forEach((type) => window.removeEventListener(type, tryStart, true))
  const tryStart = (e) => {
    if (btns.some((b) => b.contains(e.target))) return
    const playing = startAudio()
    if (!el.paused) {
      disarm()
      setState(true)
    }
    playing.catch(() => {})
  }

  for (const btn of btns) {
    btn.addEventListener('click', () => {
      disarm()
      setState(!on)
      if (on) startAudio().catch(() => {})
      else stopAudio()
    })
  }

  // Default ON. Browsers reject play() before any user gesture, and which
  // event counts as one varies (on touch it is the finger lifting, not
  // landing), so keep trying on each until playback starts. The toggles own
  // their own clicks.
  setState(true)
  startAudio().catch(() => {
    setState(false)
    GESTURES.forEach((type) => window.addEventListener(type, tryStart, true))
  })

  // Suspend on tab blur, resume on focus.
  document.addEventListener('visibilitychange', () => {
    if (!el || !on) return
    if (document.hidden) el.pause()
    else el.play().catch(() => {})
  })
}
