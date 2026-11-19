/* Efectos de sonido chiptune generados con Web Audio (sin archivos). */
let ac = null
const MUTE_KEY = 'ludo101-mute'
let muted = false
try { muted = localStorage.getItem(MUTE_KEY) === '1' } catch { /* sin almacenamiento */ }

function ctx() {
  if (muted) return null
  try {
    ac ??= new (window.AudioContext || window.webkitAudioContext)()
    if (ac.state === 'suspended') ac.resume()
    return ac
  } catch {
    return null
  }
}

function tone(freq, dur, { type = 'square', vol = 0.06, at = 0, slide = 0 } = {}) {
  const a = ctx()
  if (!a) return
  const t = a.currentTime + at
  const o = a.createOscillator()
  const g = a.createGain()
  o.type = type
  o.frequency.setValueAtTime(freq, t)
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur)
  g.gain.setValueAtTime(vol, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(a.destination)
  o.start(t)
  o.stop(t + dur + 0.02)
}

function noise(dur, { vol = 0.1, at = 0, freq = 2000, q = 0.8 } = {}) {
  const a = ctx()
  if (!a) return
  const t = a.currentTime + at
  const n = Math.floor(a.sampleRate * dur)
  const buf = a.createBuffer(1, n, a.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n)
  const src = a.createBufferSource()
  src.buffer = buf
  const f = a.createBiquadFilter()
  f.type = 'bandpass'
  f.frequency.value = freq
  f.Q.value = q
  const g = a.createGain()
  g.gain.setValueAtTime(vol, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  src.connect(f).connect(g).connect(a.destination)
  src.start(t)
}

export const sfx = {
  squirt: () => { noise(0.35, { vol: 0.22, freq: 2600 }); tone(900, 0.3, { type: 'sawtooth', vol: 0.035, slide: -700 }) },
  puff: () => noise(0.14, { vol: 0.08, freq: 1100 }),
  spin: () => tone(260, 0.7, { type: 'sawtooth', vol: 0.03, slide: 700 }),
  load: () => [300, 220, 340].forEach((f, i) => tone(f, 0.05, { vol: 0.07, at: i * 0.11, type: 'triangle' })),
  shuffle: () => [0, 1, 2, 3, 4, 5].forEach((i) => noise(0.06, { vol: 0.05, at: i * 0.07, freq: 700 + (i % 2) * 500 })),
  item: () => { tone(700, 0.07, { vol: 0.05 }); tone(1100, 0.1, { vol: 0.05, at: 0.07 }) },
  heal: () => [523, 659, 880].forEach((f, i) => tone(f, 0.1, { vol: 0.05, at: i * 0.07 })),
  coin: () => { tone(1568, 0.06, { vol: 0.04 }); tone(2093, 0.14, { vol: 0.04, at: 0.05 }) },
  tick: () => tone(1400, 0.025, { vol: 0.03 }),
  click: () => tone(660, 0.05, { vol: 0.04 }),
  chip: () => { tone(1200, 0.04, { vol: 0.04 }); tone(1800, 0.05, { vol: 0.03, at: 0.03 }) },
  thump: () => tone(140, 0.12, { type: 'triangle', vol: 0.25, slide: -90 }),
  reveal: () => tone(520, 0.14, { vol: 0.05, slide: 400 }),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.12, { vol: 0.05, at: i * 0.08 })),
  big: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 0.13, { vol: 0.055, at: i * 0.075 })),
  lose: () => [392, 330, 262].forEach((f, i) => tone(f, 0.18, { type: 'triangle', vol: 0.09, at: i * 0.13 })),
  tie: () => { tone(440, 0.1, { vol: 0.04 }); tone(440, 0.1, { vol: 0.04, at: 0.14 }) },
}

export const isMuted = () => muted
export function setMuted(v) {
  muted = v
  try { localStorage.setItem(MUTE_KEY, v ? '1' : '0') } catch { /* nada */ }
}
