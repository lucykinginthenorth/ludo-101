import { useEffect, useRef, useState } from 'react'
import { useCoins } from '../store.jsx'
import DealerScene, { useBlink } from '../components/DealerScene.jsx'
import { PixelCoin } from '../lib/symbols.jsx'
import { RPS, RPS_NAMES, rpsResult } from '../lib/rpsArt.js'
import { sfx } from '../lib/sfx.js'

const MAX_BET = 50
const MAX_WINS = 3 // racha: 2x → 4x → 8x (cobro automático al llegar a 8x)
const HIT = 420 // duración de cada golpe del gato (ms), igual que .animate-slam
const OUT = {
  textShadow: '-2px 0 #000,2px 0 #000,0 -2px #000,0 2px #000,-2px -2px #000,2px 2px #000,-2px 2px #000,2px -2px #000',
}
const pix = { imageRendering: 'pixelated' }
const mult = (wins) => 2 ** wins
const FELT = {
  backgroundColor: '#1f8f4e',
  backgroundImage: 'radial-gradient(#00000014 1px, transparent 1.5px), radial-gradient(#ffffff0d 1px, transparent 1.5px)',
  backgroundSize: '6px 6px, 6px 6px',
  backgroundPosition: '0 0, 3px 3px',
}

/* Botón táctil grande pixel-art */
function MoveButton({ i, onClick, disabled, picked }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={RPS_NAMES[i]}
      className={`pixel-btn flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border-[3px] border-black p-1.5 transition-transform ${
        picked ? '-translate-y-1 animate-pulse-glow' : ''
      }`}
      style={{
        background: picked ? 'linear-gradient(160deg,#fff7c2,#ffd23f)' : 'linear-gradient(160deg,#f4fbff,#dff2fe 55%,#c6e4f7)',
        opacity: disabled && !picked ? 0.55 : 1,
      }}
    >
      <img src={RPS[i]} alt="" draggable={false} className="h-[62%] w-[62%]" style={pix} />
      <span className="font-pixel text-[10px] leading-none font-bold text-black">{RPS_NAMES[i]}</span>
    </button>
  )
}

export default function Rps({ onExit }) {
  const { coins, addCoins, reportBest } = useCoins()
  const blink = useBlink()
  const [bet, setBet] = useState(5)
  const [mode, setMode] = useState('rapida') // 'rapida' | 'racha'
  const [round, setRound] = useState(null) // { stake, wins } mientras hay monedas en la mesa
  const [phase, setPhase] = useState('pick') // pick → slam → show
  const [you, setYou] = useState(null)
  const [cat, setCat] = useState(null)
  const [count, setCount] = useState(-1) // golpe actual 0..2
  const [result, setResult] = useState(null) // { outcome, text, color }
  const [slamKey, setSlamKey] = useState(0)
  const timers = useRef([])
  const roundRef = useRef(null)
  roundRef.current = round

  const later = (fn, ms) => timers.current.push(setTimeout(fn, ms))
  // Al salir: cobra la racha acumulada o devuelve la apuesta pendiente (empate / golpe en curso)
  useEffect(
    () => () => {
      timers.current.forEach(clearTimeout)
      const r = roundRef.current
      if (r) addCoins(r.wins ? r.stake * mult(r.wins) : r.stake)
    },
    [addCoins],
  )

  const maxBet = Math.min(MAX_BET, coins)
  const shownBet = Math.max(1, Math.min(bet, maxBet))
  const busy = phase === 'slam'
  const locked = !!round

  const cashOut = (r, auto) => {
    const pot = r.stake * mult(r.wins)
    addCoins(pot)
    reportBest('ppt', pot)
    setRound(null)
    sfx[r.wins >= 2 ? 'big' : 'win']()
    setResult({
      outcome: 'win',
      text: auto ? (r.wins >= MAX_WINS ? `¡RACHA MÁXIMA! +${pot}` : `¡GANASTE! +${pot}`) : `COBRASTE +${pot}`,
      color: '#80ed99',
    })
  }

  const play = (move) => {
    if (busy) return
    let r = round
    if (!r) {
      if (coins < 1) return
      addCoins(-shownBet)
      r = { stake: shownBet, wins: 0 }
      setRound(r)
    }
    setYou(move)
    setCat(null)
    setResult(null)
    setPhase('slam')
    setSlamKey((k) => k + 1)
    setCount(0)
    sfx.click()
    for (let k = 0; k < 3; k++) {
      later(() => { setCount(k); sfx.thump() }, HIT * k + HIT * 0.8)
    }
    later(() => {
      const c = Math.floor(Math.random() * 3)
      const res = rpsResult(move, c)
      setCat(c)
      setCount(-1)
      setPhase('show')
      sfx.reveal()
      if (res > 0) {
        const nr = { ...r, wins: r.wins + 1 }
        if (mode === 'rapida' || nr.wins >= MAX_WINS) {
          later(() => cashOut(nr, true), 250)
          setRound(nr)
        } else {
          setRound(nr)
          later(() => sfx.win(), 200)
          setResult({ outcome: 'streak', text: `¡RACHA x${mult(nr.wins)}!`, color: '#ffd23f' })
        }
      } else if (res < 0) {
        const lost = r.wins ? r.stake * mult(r.wins) : r.stake
        setRound(null)
        later(() => sfx.lose(), 200)
        setResult({ outcome: 'lose', text: `GANA EL GATO −${lost}`, color: '#ff6b81' })
      } else {
        later(() => sfx.tie(), 200)
        setResult({ outcome: 'tie', text: 'EMPATE · ¡OTRA VEZ!', color: '#4cc9f0' })
      }
    }, HIT * 3 + 120)
  }

  // Expresión: confiado si gana el gato; sudando si ganas tú o si tu racha ya es peligrosa
  let mood = 'idle'
  if (result?.outcome === 'lose') mood = 'confident'
  else if (result?.outcome === 'win' || result?.outcome === 'streak' || (round && round.wins >= 2)) mood = 'nervous'

  const pot = round ? round.stake * mult(round.wins) : 0
  const next = round ? round.stake * mult(round.wins + 1) : shownBet * 2
  let status
  if (busy) status = ['PIEDRA...', 'PAPEL...', 'TIJERA...'][Math.max(0, count)]
  else if (round && round.wins > 0) status = `POZO ${pot} · SIGUE POR ${next}`
  else if (round) status = 'ELIGE DE NUEVO'
  else if (coins < 1) status = 'SIN MONEDAS'
  else status = 'ELIGE TU JUGADA'

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-black">
      {/* ===== Mitad superior: el gato ===== */}
      <section className="relative h-[43%] shrink-0 overflow-hidden border-b-4 border-black">
        <DealerScene mood={mood} blink={blink} slamKey={slamKey} cards={false}>
          {/* Jugada del gato sobre la mesa */}
          {(busy || cat !== null) && (
            <div
              key={cat === null ? `q${slamKey}` : `c${slamKey}`}
              className="animate-reveal-pop pointer-events-none absolute top-[66%] left-1/2 z-10 grid aspect-square w-[19%] place-items-center rounded-lg border-[3px] border-black"
              style={{
                background: cat === null ? 'repeating-linear-gradient(45deg,#d6283f 0 5px,#a81d31 5px 10px)' : 'linear-gradient(160deg,#f4fbff,#dff2fe 55%,#c6e4f7)',
                boxShadow: cat === null ? 'inset 0 0 0 3px #fff' : '0 3px 0 #0006',
              }}
            >
              {cat === null ? (
                <span className="font-pixel text-[22px] font-bold text-white" style={OUT}>?</span>
              ) : (
                <img src={RPS[cat]} alt={RPS_NAMES[cat]} className="h-[80%] w-[80%]" style={pix} />
              )}
            </div>
          )}
        </DealerScene>

        {/* Escalera de multiplicadores */}
        <div className="pointer-events-none absolute top-2 left-2 z-10 flex flex-col gap-[3px]">
          {mode === 'rapida' ? (
            <span className="rounded-md border-2 border-black bg-[#101820] px-1.5 py-1 font-pixel text-[9px] font-bold text-[#80ed99]">RÁPIDA ×2</span>
          ) : (
            [3, 2, 1].map((w) => {
              const on = round && round.wins === w
              const passed = round && round.wins > w
              return (
                <span
                  key={w}
                  className="rounded-md border-2 border-black px-1.5 py-0.5 text-center font-pixel text-[12px] leading-none font-bold"
                  style={{
                    background: on ? '#ffd23f' : passed ? '#3a2a5a' : '#101820',
                    color: on ? '#000' : passed ? '#8a7ab0' : '#fff',
                    boxShadow: on ? '0 0 10px #ffd23f' : undefined,
                  }}
                >
                  ×{mult(w)}
                </span>
              )
            })
          )}
        </div>

        <button
          onClick={onExit}
          className="pixel-btn absolute top-2 right-2 z-10 rounded-md border-2 border-black bg-white px-2 py-1.5 font-pixel text-[10px] font-bold text-black"
        >
          ◀ MENÚ
        </button>

        {busy && count >= 0 && (
          <div key={count} className="animate-pop-in pointer-events-none absolute top-[38%] left-1/2 z-10 -translate-x-1/2 font-pixel text-[22px] font-bold text-white" style={OUT}>
            {count + 1}
          </div>
        )}

        {result && (
          <div
            key={result.text + slamKey}
            className="animate-pop-in absolute bottom-3 left-1/2 z-10 -translate-x-1/2 rounded-lg border-[3px] border-black px-3 py-1.5 font-pixel text-[11px] font-bold whitespace-nowrap text-black"
            style={{ background: result.color }}
          >
            {result.text}
          </div>
        )}
      </section>

      {/* ===== Mitad inferior: tapete ===== */}
      <section className="relative flex min-h-0 flex-1 flex-col justify-between gap-2 overflow-hidden px-3 pt-2 pb-3" style={FELT}>
        <span
          className="pointer-events-none absolute inset-x-0 top-[40%] -translate-y-1/2 -rotate-6 text-center font-serif text-[30px] leading-none font-bold tracking-wider text-white/10 italic"
          aria-hidden="true"
        >
          Piedra Papel Tijera
        </span>

        {/* Monedas, apuesta y modo */}
        <div className="relative z-10 flex items-center gap-2">
          <div className="flex items-center gap-1.5">
            <PixelCoin className="h-7 w-7" />
            <span key={coins} className="animate-bump min-w-[2ch] font-pixel text-[20px] leading-none font-bold text-white tabular-nums" style={OUT}>
              {coins}
            </span>
          </div>
          <div className={`flex items-center gap-1 ${locked ? 'opacity-60' : ''}`}>
            <button
              disabled={locked || busy}
              onClick={() => { sfx.click(); setBet(Math.max(1, shownBet - (shownBet > 10 ? 5 : 1))) }}
              aria-label="Apostar menos"
              className="pixel-btn h-9 w-8 rounded-md border-2 border-black bg-[#e9e9e9] font-pixel text-base leading-none font-bold text-black"
            >
              −
            </button>
            <div className="min-w-[3.4rem] rounded-md border-2 border-black bg-[#101820] px-1 py-0.5 text-center leading-none">
              <div className="font-pixel text-[7px] text-[#9ad7f5]">{round ? 'EN MESA' : 'APUESTA'}</div>
              <div className="mt-0.5 font-pixel text-[13px] font-bold text-[#ffd23f]">{round ? pot : shownBet}</div>
            </div>
            <button
              disabled={locked || busy}
              onClick={() => { sfx.click(); setBet(Math.min(maxBet, shownBet + (shownBet >= 10 ? 5 : 1))) }}
              aria-label="Apostar más"
              className="pixel-btn h-9 w-8 rounded-md border-2 border-black bg-[#ffd23f] font-pixel text-base leading-none font-bold text-black"
            >
              +
            </button>
          </div>
          <div className={`ml-auto flex overflow-hidden rounded-md border-2 border-black ${locked ? 'opacity-60' : ''}`} role="radiogroup" aria-label="Modo">
            {[['rapida', 'RÁPIDA'], ['racha', 'RACHA']].map(([id, label]) => (
              <button
                key={id}
                role="radio"
                aria-checked={mode === id}
                disabled={locked || busy}
                onClick={() => { sfx.click(); setMode(id) }}
                className="px-2 py-2 font-pixel text-[9px] font-bold"
                style={{ background: mode === id ? (id === 'racha' ? '#ff9f1c' : '#80ed99') : '#101820', color: mode === id ? '#000' : '#fff' }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Estado */}
        <div className="relative z-10 text-center">
          <p key={status} className="animate-pop-in font-pixel text-[18px] leading-none font-bold text-[#27e3ff]" style={OUT}>
            {status}
          </p>
          <p className="mt-1.5 font-pixel text-[8px] font-bold text-white/80">
            {mode === 'racha' ? 'RACHA: GANA SEGUIDO PARA ×2 → ×4 → ×8 · SI PIERDES, PIERDES TODO' : 'RONDA RÁPIDA: GANAS Y COBRAS ×2 · EMPATE = OTRA VEZ'}
          </p>
        </div>

        {/* Tus 3 jugadas */}
        <div className="relative z-10 grid grid-cols-3 gap-3 px-1">
          {[0, 1, 2].map((i) => (
            <MoveButton
              key={i}
              i={i}
              picked={(busy || phase === 'show') && you === i}
              disabled={busy || (!round && coins < 1)}
              onClick={() => play(i)}
            />
          ))}
        </div>

        {/* Cobrar / monedas gratis */}
        <div className="relative z-10 flex h-11 items-center justify-center">
          {round && round.wins > 0 && !busy ? (
            <button
              onClick={() => cashOut(round, false)}
              className="pixel-btn animate-pop-in h-11 w-full rounded-md border-[3px] border-black bg-[#80ed99] font-pixel text-[13px] font-bold text-black"
            >
              COBRAR {pot}
            </button>
          ) : !round && coins < 1 ? (
            <button
              onClick={() => { sfx.chip(); addCoins(10) }}
              className="pixel-btn h-11 w-full rounded-md border-[3px] border-black bg-[#80ed99] font-pixel text-[13px] font-bold text-black"
            >
              +10 GRATIS
            </button>
          ) : null}
        </div>
      </section>
    </div>
  )
}
