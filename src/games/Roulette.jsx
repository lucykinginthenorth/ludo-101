import { useEffect, useRef, useState } from 'react'
import { useCoins } from '../store.jsx'
import DealerScene, { useBlink } from '../components/DealerScene.jsx'
import { DOG, PixelCoin, SPRITES } from '../lib/symbols.jsx'
import { setupCanvas, startLoop } from '../lib/canvas.js'
import { sfx } from '../lib/sfx.js'

/* ---------- Rueda: 15 casillas ----------
   0 = Estrella Verde (14x) · impares = Gato (2x) · pares = Perro (2x) */
const N = 15
const SEG = (Math.PI * 2) / N
const typeOf = (i) => (i === 0 ? 'star' : i % 2 ? 'cat' : 'dog')
const TYPES = {
  cat: { label: 'GATO', mult: 2, src: SPRITES[3], fill: '#ff7a1c', dark: '#c4430a', light: '#ffb347', chip: '#ff7a1c', chipDark: '#a8380a' },
  star: { label: 'ESTRELLA', mult: 14, src: SPRITES[5], fill: '#14c46e', dark: '#0a8a4a', light: '#7cf0b0', chip: '#20d67a', chipDark: '#0a7a40' },
  dog: { label: 'PERRO', mult: 2, src: DOG, fill: '#2346b8', dark: '#142a78', light: '#4f7bff', chip: '#3b6bff', chipDark: '#1a3590' },
}
const ORDER = ['cat', 'star', 'dog']
const CHIPS = [1, 5, 10, 25]

// Fricción: seca (MU) + viscosa (B·ω) → frena rápido al principio y se arrastra al final
const MU = 0.9
const B = 0.28

const OUT = {
  textShadow: '-2px 0 #000,2px 0 #000,0 -2px #000,0 2px #000,-2px -2px #000,2px 2px #000,-2px 2px #000,2px -2px #000',
}
const pix = { imageRendering: 'pixelated' }
const FELT = {
  backgroundColor: '#1f8f4e',
  backgroundImage: 'radial-gradient(#00000014 1px, transparent 1.5px), radial-gradient(#ffffff0d 1px, transparent 1.5px)',
  backgroundSize: '6px 6px, 6px 6px',
  backgroundPosition: '0 0, 3px 3px',
}
const mod = (a, n) => ((a % n) + n) % n
const indexAt = (theta) => mod(Math.round(-theta / SEG), N)

const IMGS = {}
for (const t of ORDER) {
  const im = new Image()
  im.src = TYPES[t].src
  IMGS[t] = im
}

function drawWheel(ctx, w, h, s, time) {
  const cx = w / 2
  const R = Math.min(w, h) / 2 - 4
  const cy = h / 2 + 6
  const r = R - 12 // radio de las casillas
  ctx.clearRect(0, 0, w, h)
  ctx.imageSmoothingEnabled = false

  // sombra y aro dorado
  ctx.fillStyle = '#00000055'
  ctx.beginPath(); ctx.arc(cx + 3, cy + 5, R, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#1a1030'
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#e8a500'
  ctx.beginPath(); ctx.arc(cx, cy, R - 2, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#ffd23f'
  ctx.beginPath(); ctx.arc(cx, cy, R - 4, 0, Math.PI * 2); ctx.fill()
  // focos del aro (parpadean al girar)
  const bulbs = N * 2
  for (let k = 0; k < bulbs; k++) {
    const a = s.theta + (k / bulbs) * Math.PI * 2 - Math.PI / 2 + SEG / 2
    const on = (k + Math.floor(time * (s.spinning ? 10 : 2.5))) % 2 === 0
    const bx = cx + Math.cos(a) * (R - 7.5)
    const by = cy + Math.sin(a) * (R - 7.5)
    ctx.fillStyle = '#1a1030'
    ctx.fillRect(Math.round(bx - 2.5), Math.round(by - 2.5), 5, 5)
    ctx.fillStyle = on ? '#fffbd0' : '#c47a00'
    ctx.fillRect(Math.round(bx - 1.5), Math.round(by - 1.5), 3, 3)
  }

  // casillas
  for (let i = 0; i < N; i++) {
    const T = TYPES[typeOf(i)]
    const mid = -Math.PI / 2 + s.theta + i * SEG
    const a0 = mid - SEG / 2
    const a1 = mid + SEG / 2
    ctx.fillStyle = T.fill
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, r, a0, a1); ctx.closePath(); ctx.fill()
    // bisel claro / oscuro para dar volumen pixel
    ctx.fillStyle = T.light
    ctx.beginPath(); ctx.arc(cx, cy, r, a0, a1); ctx.arc(cx, cy, r - 4, a1, a0, true); ctx.closePath(); ctx.fill()
    ctx.fillStyle = T.dark
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.42 + 4, a0, a1); ctx.arc(cx, cy, r * 0.42, a1, a0, true); ctx.closePath(); ctx.fill()
    // casilla ganadora parpadea
    if (s.win === i && Math.floor(time * 4) % 2 === 0) {
      ctx.fillStyle = '#ffffff66'
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, r, a0, a1); ctx.closePath(); ctx.fill()
    }
    // separadores
    ctx.strokeStyle = '#1a1030'
    ctx.lineWidth = 2
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a0) * r, cy + Math.sin(a0) * r); ctx.stroke()
    // sprite, de pie mirando hacia afuera
    const im = IMGS[typeOf(i)]
    if (im.complete) {
      const size = Math.round(Math.min(r * 0.3, r * SEG * 0.78) / 16) * 16 || 16
      ctx.save()
      ctx.translate(cx + Math.cos(mid) * r * 0.7, cy + Math.sin(mid) * r * 0.7)
      ctx.rotate(mid + Math.PI / 2)
      ctx.drawImage(im, -size / 2, -size / 2, size, size)
      ctx.restore()
    }
  }
  ctx.strokeStyle = '#1a1030'
  ctx.lineWidth = 3
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke()

  // buje central
  ctx.fillStyle = '#1a1030'
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.42, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#2b1d5c'
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.42 - 3, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#e8a500'
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.2, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#ffd23f'
  ctx.beginPath(); ctx.arc(cx - 1, cy - 1, r * 0.2 - 3, 0, Math.PI * 2); ctx.fill()
  // aspas del buje (giran con la rueda)
  for (let k = 0; k < 4; k++) {
    const a = s.theta + (k * Math.PI) / 2
    ctx.fillStyle = '#fff3a0'
    ctx.fillRect(Math.round(cx + Math.cos(a) * r * 0.3) - 2, Math.round(cy + Math.sin(a) * r * 0.3) - 2, 4, 4)
  }
  ctx.font = `bold ${Math.max(9, Math.round(r * 0.09))}px "Silkscreen", monospace`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#1a1030'
  ctx.fillText('LUDO', cx, cy + 1)

  // marcador superior (se dobla al pasar cada clavija)
  const tilt = s.kick * 0.5
  ctx.save()
  ctx.translate(cx, cy - R + 4)
  ctx.rotate(tilt)
  ctx.fillStyle = '#1a1030'
  ctx.beginPath(); ctx.moveTo(-11, -10); ctx.lineTo(11, -10); ctx.lineTo(0, 14); ctx.closePath(); ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.beginPath(); ctx.moveTo(-8, -8); ctx.lineTo(8, -8); ctx.lineTo(0, 9); ctx.closePath(); ctx.fill()
  ctx.fillStyle = '#ff3d5a'
  ctx.fillRect(-3, -8, 6, 5)
  ctx.restore()
}

/* Ficha de casino para apostar */
function BetChip({ type, amount, onClick, disabled, winner }) {
  const T = TYPES[type]
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={`Apostar a ${T.label} (paga ${T.mult}x)`}
      className={`pixel-btn relative flex flex-col items-center rounded-xl border-[3px] border-black px-1 pt-1.5 pb-1 ${winner ? 'animate-pulse-glow' : ''}`}
      style={{ background: '#101820', opacity: disabled && !amount ? 0.7 : 1 }}
    >
      <span
        className="relative grid aspect-square w-[64%] place-items-center rounded-full border-[3px] border-black"
        style={{
          background: `repeating-conic-gradient(${T.chip} 0 22.5deg, #fff 22.5deg 30deg, ${T.chip} 30deg 45deg)`,
        }}
      >
        <span className="grid h-[70%] w-[70%] place-items-center rounded-full border-2 border-black" style={{ background: T.chipDark }}>
          <img src={T.src} alt="" draggable={false} className="h-[78%] w-[78%]" style={pix} />
        </span>
        {amount > 0 && (
          <span key={amount} className="animate-bump absolute -top-1.5 -right-3 min-w-[1.8rem] rounded-md border-2 border-black bg-[#ffd23f] px-1 font-pixel text-[10px] leading-[14px] font-bold text-black">
            {amount}
          </span>
        )}
      </span>
      <span className="mt-1 font-pixel text-[9px] leading-none font-bold text-white">{T.label}</span>
      <span className="font-pixel text-[11px] leading-tight font-bold" style={{ color: T.light }}>{T.mult}x</span>
    </button>
  )
}

export default function Roulette({ onExit }) {
  const { coins, addCoins, reportBest } = useCoins()
  const blink = useBlink()
  const [bets, setBets] = useState({ cat: 0, star: 0, dog: 0 })
  const [chip, setChip] = useState(5)
  const [spinning, setSpinning] = useState(false)
  const [result, setResult] = useState(null) // { type, payout, net, staked }
  const [history, setHistory] = useState([])
  const [shake, setShake] = useState(0)
  const cvRef = useRef(null)
  const wrapRef = useRef(null)
  const sim = useRef({ theta: Math.random() * Math.PI * 2, omega: 0, spinning: false, kick: 0, last: 0, win: -1 })
  const stakeRef = useRef(null) // apuestas cobradas mientras gira (se devuelven si sales a medio giro)
  const onStop = useRef(null)

  const placed = bets.cat + bets.star + bets.dog
  const free = coins - (spinning ? 0 : placed)

  // Bucle de dibujo + física
  useEffect(() => {
    const view = setupCanvas(cvRef.current, wrapRef.current)
    let time = 0
    const stop = startLoop((dt) => {
      time += dt
      const s = sim.current
      if (s.spinning) {
        s.omega -= (MU + B * s.omega) * dt
        if (s.omega <= 0.02) {
          s.omega = 0
          s.spinning = false
          s.win = indexAt(s.theta)
          onStop.current?.(s.win)
        }
        s.theta += s.omega * dt
        const tick = Math.floor(s.theta / SEG + 0.5)
        if (tick !== s.last) {
          s.last = tick
          s.kick = -1
          sfx.tick()
        }
      }
      s.kick += (0 - s.kick) * Math.min(1, dt * 18)
      drawWheel(view.ctx, view.w, view.h, s, time)
    })
    return () => {
      stop()
      view.destroy()
      if (stakeRef.current) addCoins(stakeRef.current)
    }
  }, [addCoins])

  const add = (type) => {
    if (spinning) return
    const room = coins - placed
    if (room <= 0) { setShake((k) => k + 1); sfx.lose(); return }
    sfx.chip()
    setResult(null)
    sim.current.win = -1
    setBets((b) => ({ ...b, [type]: b[type] + Math.min(chip, room) }))
  }

  const clear = () => {
    if (spinning) return
    sfx.click()
    setBets({ cat: 0, star: 0, dog: 0 })
  }

  const spin = () => {
    if (spinning) return
    if (!placed) { setShake((k) => k + 1); sfx.lose(); return }
    const staked = { ...bets }
    addCoins(-placed)
    stakeRef.current = placed
    setSpinning(true)
    setResult(null)
    sfx.reveal()
    const s = sim.current
    s.win = -1
    s.omega = 10 + Math.random() * 5
    s.last = Math.floor(s.theta / SEG + 0.5)
    s.spinning = true
    onStop.current = (idx) => {
      const type = typeOf(idx)
      const total = staked.cat + staked.star + staked.dog
      const payout = staked[type] * TYPES[type].mult
      const net = payout - total
      stakeRef.current = null
      addCoins(payout)
      if (net > 0) reportBest('ruleta', net)
      setSpinning(false)
      setResult({ type, payout, net, staked: total })
      setHistory((h) => [type, ...h].slice(0, 12))
      if (payout > 0) sfx[type === 'star' ? 'big' : 'win']()
      else sfx.lose()
      // Conserva las fichas para repetir, si te alcanza
      setBets((b) => (b.cat + b.star + b.dog > coins - total + payout ? { cat: 0, star: 0, dog: 0 } : b))
    }
  }

  // Expresión del gato: suda si cae la Estrella y le ganas, o si le sacas mucho; confiado si pierdes
  let mood = 'idle'
  if (result) {
    if (result.net > 0 && (result.type === 'star' || result.net >= 30)) mood = 'nervous'
    else if (result.net < 0) mood = 'confident'
  } else if (spinning && bets.star >= 10) mood = 'nervous'

  const pill = result && (result.payout > 0
    ? { text: `${TYPES[result.type].label}! +${result.payout}`, color: result.net > 0 ? (result.type === "star" ? "#7cf0b0" : "#80ed99") : "#ffd23f" }
    : { text: `${TYPES[result.type].label} · PIERDES ${result.staked}`, color: '#ff6b81' })

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-black">
      {/* ===== Gato crupier dirigiendo la mesa ===== */}
      <section className="relative h-[27%] shrink-0 overflow-hidden border-b-4 border-black">
        <DealerScene mood={mood} blink={blink} compact />
        <button
          onClick={onExit}
          className="pixel-btn absolute top-2 right-2 z-10 rounded-md border-2 border-black bg-white px-2 py-1.5 font-pixel text-[10px] font-bold text-black"
        >
          ◀ MENÚ
        </button>
        <div className="pointer-events-none absolute top-2 left-2 z-10 flex items-center gap-1.5 rounded-md border-2 border-black bg-[#101820] px-1.5 py-1">
          <PixelCoin className="h-5 w-5" />
          <span key={free} className="animate-bump font-pixel text-[14px] leading-none font-bold text-white tabular-nums">{free}</span>
        </div>
        {pill && (
          <div
            key={pill.text + history.length}
            className="animate-pop-in absolute bottom-2 left-1/2 z-10 -translate-x-1/2 rounded-lg border-[3px] border-black px-3 py-1.5 font-pixel text-[11px] font-bold whitespace-nowrap text-black"
            style={{ background: pill.color }}
          >
            {pill.text}
          </div>
        )}
      </section>

      {/* ===== Mesa con la ruleta ===== */}
      <section className="relative flex min-h-0 flex-1 flex-col gap-2 overflow-hidden px-3 pt-1 pb-3" style={FELT}>
        {/* historial */}
        <div className="relative z-10 flex h-[22px] shrink-0 items-center gap-1 overflow-hidden rounded-md border-2 border-black bg-[#101820] px-1">
          <span className="mr-1 font-pixel text-[7px] text-[#9ad7f5]">ÚLTIMOS</span>
          {history.map((t, i) => (
            <span key={history.length - i} className={`grid h-4 w-4 shrink-0 place-items-center rounded-[3px] ${i === 0 ? 'animate-pop-in' : ''}`} style={{ background: TYPES[t].fill }}>
              <img src={TYPES[t].src} alt={TYPES[t].label} className="h-3.5 w-3.5" style={pix} />
            </span>
          ))}
        </div>

        <div ref={wrapRef} className="relative min-h-0 flex-1">
          <canvas ref={cvRef} className="absolute inset-0" aria-label="Ruleta con 7 gatos, 7 perros y 1 estrella verde" />
        </div>

        {/* apuestas */}
        <div key={shake} className={`relative z-10 grid shrink-0 grid-cols-3 gap-2 ${shake ? 'animate-shake-x' : ''}`}>
          {ORDER.map((t) => (
            <BetChip key={t} type={t} amount={bets[t]} disabled={spinning} winner={result && result.type === t && bets[t] > 0} onClick={() => add(t)} />
          ))}
        </div>

        {/* valor de ficha, borrar y girar */}
        <div className="relative z-10 flex shrink-0 items-center gap-1.5">
          <div className="flex gap-1" role="radiogroup" aria-label="Valor de ficha">
            {CHIPS.map((v) => (
              <button
                key={v}
                role="radio"
                aria-checked={chip === v}
                disabled={spinning}
                onClick={() => { sfx.click(); setChip(v) }}
                className={`grid h-9 w-9 place-items-center rounded-full border-2 border-black font-pixel text-[10px] font-bold transition-transform ${chip === v ? '-translate-y-1' : ''}`}
                style={{
                  background: chip === v ? 'repeating-conic-gradient(#ffd23f 0 30deg, #fff 30deg 45deg)' : 'repeating-conic-gradient(#5a5a76 0 30deg, #c9d0e0 30deg 45deg)',
                  boxShadow: chip === v ? '0 4px 0 #0008' : '0 2px 0 #0008',
                }}
              >
                <span className="grid h-6 w-6 place-items-center rounded-full border border-black bg-[#101820] text-white">{v}</span>
              </button>
            ))}
          </div>
          <button
            onClick={clear}
            disabled={spinning || !placed}
            className="pixel-btn h-10 rounded-md border-2 border-black bg-[#e9e9e9] px-2 font-pixel text-[9px] font-bold text-black"
          >
            BORRAR
          </button>
          {coins < 1 && !placed && !spinning ? (
            <button
              onClick={() => { sfx.chip(); addCoins(10) }}
              className="pixel-btn ml-auto h-10 flex-1 rounded-md border-[3px] border-black bg-[#80ed99] font-pixel text-[11px] font-bold text-black"
            >
              +10 GRATIS
            </button>
          ) : (
            <button
              onClick={spin}
              disabled={spinning}
              className="pixel-btn ml-auto h-10 flex-1 rounded-md border-[3px] border-black bg-[#ffd23f] font-pixel text-[12px] font-bold text-black"
            >
              {spinning ? '...' : 'GIRAR'}
            </button>
          )}
        </div>
      </section>
    </div>
  )
}
