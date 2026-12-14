import { useEffect, useMemo, useReducer, useRef } from 'react'
import { useCoins } from '../store.jsx'
import DealerScene, { useBlink } from '../components/DealerScene.jsx'
import { PixelCoin, Sym } from '../lib/symbols.jsx'
import { startLoop } from '../lib/canvas.js'
import { sfx } from '../lib/sfx.js'

/* ---------- Reglas ----------
   Símbolos (como en Póker Gato): 0 Nube · 1 Bellota · 2 Flor · 3 Gato · 4 Corona · 5 Estrella.
   3 iguales: Nube 3x · Bellota 3x · Flor 5x · Gato 10x · Corona 20x · Estrella 50x (jackpot).
   2 iguales seguidos (rodillos 1-2 o 2-3): Nube/Bellota/Flor 1x (recuperas) · Gato/Corona/Estrella 1.5x (hacia arriba). */
const NAMES = ['NUBES', 'BELLOTAS', 'FLORES', 'GATOS', 'CORONAS', 'ESTRELLAS']
const TRIPLE = [3, 3, 5, 10, 20, 50]
const CHIPS = [5, 10, 25, 50]
const H = 58 // alto de cada casilla (px)
const V = 15 // velocidad de giro (casillas por segundo)
const OUT = {
  textShadow: '-2px 0 #000,2px 0 #000,0 -2px #000,0 2px #000,-2px -2px #000,2px 2px #000,-2px 2px #000,2px -2px #000',
}
const FELT = {
  backgroundColor: '#1f8f4e',
  backgroundImage: 'radial-gradient(#00000014 1px, transparent 1.5px), radial-gradient(#ffffff0d 1px, transparent 1.5px)',
  backgroundSize: '6px 6px, 6px 6px',
  backgroundPosition: '0 0, 3px 3px',
}
const rnd = (n) => Math.floor(Math.random() * n)
const mod6 = (x) => ((x % 6) + 6) % 6
const ease = (t) => 1 - (1 - t) ** 3

function evaluate(s) {
  const [a, b, c] = s
  if (a === b && b === c) return { kind: 'three', sym: a, mult: TRIPLE[a], cells: [0, 1, 2] }
  if (a === b || b === c) {
    const sym = a === b ? a : c
    return { kind: 'pair', sym, mult: sym >= 3 ? 1.5 : 1, cells: a === b ? [0, 1] : [1, 2] }
  }
  return { kind: 'none', mult: 0, cells: [] }
}

/* ---------- Efectos ---------- */
function CoinRain() {
  const coins = useMemo(() => Array.from({ length: 26 }, () => ({ x: Math.random() * 94, d: Math.random() * 1.8 })), [])
  return coins.map((c, i) => (
    <span key={i} className="animate-coinfall absolute -top-8" style={{ left: `${c.x}%`, animationDelay: `${c.d}s` }}>
      <PixelCoin className="h-7 w-7" />
    </span>
  ))
}

function Sparkles() {
  const dots = useMemo(() => Array.from({ length: 18 }, () => ({ x: 4 + Math.random() * 92, y: 8 + Math.random() * 84, s: 6 + rnd(3) * 3, d: Math.random() * 0.9 })), [])
  return dots.map((p, i) => (
    <span
      key={i}
      className="animate-blink absolute block"
      style={{ left: `${p.x}%`, top: `${p.y}%`, width: p.s, height: p.s, background: i % 2 ? '#fff3a0' : '#ffd23f', transform: 'rotate(45deg)', animationDelay: `${p.d}s`, boxShadow: '0 0 0 2px #1a1030' }}
    />
  ))
}

/* ---------- Tabla de pagos compacta ---------- */
function PayTable() {
  const row = (syms, text, key) => (
    <div key={key} className="flex items-center gap-1">
      <span className="flex">
        {syms.map((i, j) => <Sym key={j} i={i} className="h-[16px] w-[16px]" />)}
      </span>
      <span className="font-pixel text-[11px] leading-none font-bold text-white" style={OUT}>{text}</span>
    </div>
  )
  return (
    <div className="pointer-events-none absolute top-2 left-2 z-10 flex flex-col gap-[2px] rounded-md border-2 border-black bg-[#101820]/90 px-1.5 py-1">
      <span className="font-pixel text-[7px] font-bold text-[#9ad7f5]">3 IGUALES</span>
      {[5, 4, 3, 2].map((s) => row([s, s, s], `${TRIPLE[s]}x`, `t${s}`))}
      {row([0, 0, 0], '3x', 't0')}
      {row([1, 1, 1], '3x', 't1')}
      <span className="mt-0.5 font-pixel text-[7px] font-bold text-[#9ad7f5]">2 SEGUIDOS</span>
      {row([3, 4, 5], '1.5x', 'p2')}
      {row([0, 1, 2], '1x', 'p1')}
    </div>
  )
}

/* ---------- Rodillo ---------- */
// Tira de 24 casillas con el patrón repetido cada 6: la casilla j muestra el símbolo (5 - j) mod 6
const STRIP = Array.from({ length: 24 }, (_, j) => mod6(5 - j))

function Reel({ setRef, glow }) {
  return (
    <div
      className={`relative overflow-hidden rounded-sm border-2 border-black ${glow ? 'animate-pulse-glow' : ''}`}
      style={{ width: 76, height: H * 3, background: 'linear-gradient(90deg,#c6e4f7,#f4fbff 35%,#DFF2FE 65%,#c6e4f7)' }}
    >
      <div ref={setRef} className="absolute top-0 left-0 w-full will-change-transform">
        {STRIP.map((s, j) => (
          <div key={j} className="grid place-items-center" style={{ height: H }}>
            <Sym i={s} className="h-[44px] w-[44px]" />
          </div>
        ))}
      </div>
      <div className="pointer-events-none absolute inset-0" style={{ background: 'linear-gradient(to bottom, #00000066, transparent 32%, transparent 68%, #00000066)' }} />
    </div>
  )
}

export default function Slots({ onExit }) {
  const { coins, addCoins, reportBest } = useCoins()
  const blink = useBlink()
  const [, force] = useReducer((x) => x + 1, 0)
  const S = useRef({ bet: 5, phase: 'idle', stake: 0, syms: [3, 5, 4], result: null, throwKey: 0, fx: 0, lever: false, mood: 'idle' })
  const reels = useRef([0, 1, 2].map((i) => ({ p: [3, 5, 4][i], phase: 'idle' })))
  const els = useRef([null, null, null])
  const stopLoop = useRef(null)
  const timers = useRef([])
  const G = S.current

  const later = (fn, ms) => {
    timers.current.push(setTimeout(() => { fn(); force() }, ms))
  }
  const paint = () => {
    reels.current.forEach((r, i) => {
      const el = els.current[i]
      if (el) el.style.transform = `translateY(${H * (mod6(r.p) - 16)}px)`
    })
  }
  useEffect(() => {
    paint()
    return () => {
      stopLoop.current?.()
      timers.current.forEach(clearTimeout)
    }
  }, [])

  const afford = CHIPS.filter((v) => v <= coins)
  const broke = afford.length === 0
  const shownBet = broke ? 0 : Math.max(...afford.filter((v) => v <= G.bet), afford[0])
  const spinning = G.phase === 'spin'

  /* ----- Fin de la tirada ----- */
  const settle = () => {
    const ev = evaluate(G.syms)
    const payout = Math.ceil(G.stake * ev.mult)
    G.result = { ...ev, payout }
    G.phase = 'idle'
    if (payout > 0) addCoins(payout)
    if (payout - G.stake > 0) reportBest('slots', payout - G.stake)
    const big = ev.kind === 'three' && ev.sym >= 4
    G.mood = ev.kind === 'none' ? 'confident' : big ? 'nervous' : 'idle'
    if (big) G.throwKey++
    if (ev.kind === 'three' && ev.sym === 5) {
      G.fx = Date.now()
      sfx.big()
      for (let i = 0; i < 8; i++) later(() => sfx.coin(), 250 + i * 140)
      later(() => { G.fx = 0 }, 4200)
    } else if (big) sfx.big()
    else if (ev.kind === 'three') sfx.win()
    else if (ev.kind === 'pair') sfx.chip()
    else sfx.lose()
  }

  /* ----- Tirar ----- */
  const spin = () => {
    if (G.phase === 'spin') return
    if (broke) { addCoins(10); sfx.chip(); force(); return }
    addCoins(-shownBet)
    G.stake = shownBet
    G.result = null
    G.mood = 'idle'
    G.phase = 'spin'
    G.fx = 0
    const target = [rnd(6), rnd(6), rnd(6)]
    G.syms = target
    const suspense = target[0] === target[1] // dos iguales: el tercer rodillo frena con suspenso
    const plan = [
      { at: 0.8, min: 4 },
      { at: 1.5, min: 5 },
      { at: suspense ? 2.5 : 2.2, min: suspense ? 15 : 6 },
    ]
    reels.current = reels.current.map((r, i) => ({ p: mod6(r.p), phase: 'spin', target: target[i], ...plan[i] }))
    sfx.spin()
    G.lever = true
    later(() => { G.lever = false }, 450)
    let elapsed = 0
    let finished = false
    stopLoop.current?.()
    stopLoop.current = startLoop((dt) => {
      if (finished) return
      elapsed += dt
      for (const r of reels.current) {
        if (r.phase === 'spin') {
          r.p += V * dt
          if (elapsed >= r.at) {
            const cur = r.p
            const fin = Math.ceil((cur + r.min - r.target) / 6) * 6 + r.target
            r.cur = cur
            r.dist = fin - cur
            r.dur = (3 * r.dist) / V // la pendiente inicial del frenado coincide con la velocidad de giro
            r.t = 0
            r.fin = fin
            r.phase = 'brake'
          }
        } else if (r.phase === 'brake') {
          r.t += dt
          const k = Math.min(1, r.t / r.dur)
          const np = r.cur + r.dist * ease(k)
          if (Math.floor(np) !== Math.floor(r.p)) sfx.tick()
          r.p = np
          if (k >= 1) {
            r.p = mod6(r.fin)
            r.phase = 'done'
            sfx.thump()
          }
        }
      }
      paint()
      if (reels.current.every((r) => r.phase === 'done')) {
        finished = true
        setTimeout(() => stopLoop.current?.(), 0)
        later(settle, 350)
      }
    })
    force()
  }

  const pick = (v) => { if (spinning) return; sfx.click(); G.bet = v; force() }

  /* ----- Presentación ----- */
  const res = G.result
  const winCells = res ? res.cells : []
  let pill = null
  if (res) {
    if (res.kind === 'three') pill = { text: res.sym === 5 ? '¡¡JACKPOT!! 50x' : `¡TRES ${NAMES[res.sym]}! ${res.mult}x`, color: res.sym >= 4 ? '#ffd23f' : '#80ed99' }
    else if (res.kind === 'pair') pill = { text: res.mult === 1 ? `PAR DE ${NAMES[res.sym]} · APUESTA DEVUELTA` : `PAR DE ${NAMES[res.sym]} · 1.5x`, color: '#4cc9f0' }
    else pill = { text: 'SIN PREMIO', color: '#ff6b81' }
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col bg-black">
      {/* ===== Mitad superior: el gato mira la jugada ===== */}
      <section className="relative h-[40%] shrink-0 overflow-hidden border-b-4 border-black">
        <DealerScene mood={G.mood} blink={blink} throwKey={G.throwKey} cards={false} />
        <PayTable />
        <button
          onClick={onExit}
          className="pixel-btn absolute top-2 right-2 z-10 rounded-md border-2 border-black bg-white px-2 py-1.5 font-pixel text-[10px] font-bold text-black"
        >
          ◀ MENÚ
        </button>
        <div className="pointer-events-none absolute top-12 right-2 z-10 flex items-center gap-1.5 rounded-md border-2 border-black bg-[#101820] px-1.5 py-1">
          <PixelCoin className="h-5 w-5" />
          <span key={coins} className="animate-bump font-pixel text-[13px] leading-none font-bold text-white tabular-nums">{coins}</span>
        </div>
        {pill && (
          <div
            key={pill.text + res.payout + G.throwKey + G.stake}
            className="animate-pop-in absolute bottom-2 left-1/2 z-10 max-w-[94%] -translate-x-1/2 rounded-lg border-[3px] border-black px-3 py-1.5 text-center font-pixel text-[11px] font-bold text-black"
            style={{ background: pill.color }}
          >
            {pill.text}
            {res.payout > 0 && res.mult !== 1 && ` +${res.payout}`}
          </div>
        )}
      </section>

      {/* ===== Mitad inferior: la máquina ===== */}
      <section className="relative flex min-h-0 flex-1 flex-col items-center justify-between gap-2 overflow-hidden px-3 pt-2 pb-3" style={FELT}>
        <div className="relative z-10 flex items-start gap-1.5">
          {/* Cuerpo de la máquina */}
          <div className="rounded-xl border-4 border-black p-2.5 shadow-[0_5px_0_#000]" style={{ background: 'linear-gradient(90deg,#9a7dff,#5b45d6 45%,#3a2a9a)' }}>
            <div className="mb-2 flex items-center justify-center gap-1.5 rounded-md border-2 border-black bg-[#ffd23f] py-1">
              {[0, 1, 2, 3, 4].map((i) => (
                <span key={i} className={`block h-1.5 w-1.5 ${spinning ? 'animate-blink' : ''}`} style={{ background: i % 2 ? '#ff3d5a' : '#fff', animationDelay: `${i * 0.12}s` }} />
              ))}
              <span className="font-pixel text-[10px] font-bold tracking-wide text-black">TRAGAMONEDAS GATO</span>
              {[0, 1, 2, 3, 4].map((i) => (
                <span key={i} className={`block h-1.5 w-1.5 ${spinning ? 'animate-blink' : ''}`} style={{ background: i % 2 ? '#fff' : '#ff3d5a', animationDelay: `${i * 0.12}s` }} />
              ))}
            </div>
            <div className="relative flex gap-1.5 rounded-md border-[3px] border-black bg-[#0b0b12] p-1.5">
              {[0, 1, 2].map((i) => (
                <Reel key={i} setRef={(el) => { els.current[i] = el; if (el) paint() }} glow={winCells.includes(i)} />
              ))}
              {/* Línea de pago */}
              <span className="pointer-events-none absolute inset-x-0 top-1/2 z-10 h-[3px] -translate-y-1/2 bg-[#ff3d5a]/80" />
              <span className="pointer-events-none absolute top-1/2 -left-[9px] z-10 -translate-y-1/2 text-[10px] leading-none text-[#ff3d5a]">▶</span>
              <span className="pointer-events-none absolute top-1/2 -right-[9px] z-10 -translate-y-1/2 text-[10px] leading-none text-[#ff3d5a]">◀</span>
            </div>
          </div>

          {/* Palanca */}
          <button
            onClick={spin}
            disabled={spinning}
            aria-label="Palanca"
            className="relative mt-8 h-[96px] w-[30px] shrink-0 rounded-md"
          >
            <span className="absolute bottom-0 left-1/2 h-4 w-6 -translate-x-1/2 rounded-sm border-2 border-black bg-[#9aa4c0]" />
            <span
              className="absolute left-1/2 w-[6px] -translate-x-1/2 border-x-2 border-black bg-[#d6dcec] transition-[height] duration-200"
              style={{ bottom: 14, height: G.lever ? 12 : 54 }}
            />
            <span
              className="absolute left-1/2 h-[22px] w-[22px] -translate-x-1/2 rounded-full border-[3px] border-black bg-[#ff3d5a] transition-[bottom] duration-200"
              style={{ bottom: G.lever ? 20 : 62, boxShadow: 'inset -3px -3px 0 #a8122e, inset 3px 3px 0 #ff9aa8' }}
            />
          </button>
        </div>

        {/* Apuesta */}
        <div className="relative z-10 w-full">
          <p className="mb-1 text-center font-pixel text-[9px] font-bold text-white" style={OUT}>APUESTA</p>
          <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Apuesta">
            {CHIPS.map((v, i) => {
              const on = !broke && shownBet === v
              const colors = ['#ff6b81', '#4cc9f0', '#80ed99', '#ffd23f']
              return (
                <button
                  key={v}
                  role="radio"
                  aria-checked={on}
                  disabled={spinning || v > coins}
                  onClick={() => pick(v)}
                  className={`pixel-btn h-11 rounded-lg border-[3px] border-black font-pixel text-[14px] font-bold text-black transition-transform ${on ? '-translate-y-1 animate-pulse-glow' : ''}`}
                  style={{ background: colors[i], color: '#000' }}
                >
                  {v}
                </button>
              )
            })}
          </div>
        </div>

        {/* TIRAR */}
        <button
          onClick={spin}
          disabled={spinning}
          className="pixel-btn relative z-10 h-[54px] w-full rounded-xl border-[3px] border-black bg-[#ff3d5a] font-pixel text-[18px] font-bold tracking-wider"
          style={{ color: '#fff', textShadow: '2px 2px 0 #000' }}
        >
          {spinning ? '...' : broke ? '+10 GRATIS' : `TIRAR · ${shownBet}`}
        </button>
      </section>

      {/* Jackpot: lluvia de monedas y destellos (no bloquea toques) */}
      {G.fx > 0 && (
        <div key={G.fx} className="pointer-events-none absolute inset-0 z-40 overflow-hidden">
          <CoinRain />
          <Sparkles />
        </div>
      )}
    </div>
  )
}
