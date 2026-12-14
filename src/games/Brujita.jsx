import { useEffect, useReducer, useRef } from 'react'
import { useCoins } from '../store.jsx'
import DealerScene, { useBlink } from '../components/DealerScene.jsx'
import { PixelCoin, Sym } from '../lib/symbols.jsx'
import { sfx } from '../lib/sfx.js'

/* ---------- Reglas ----------
   Baraja de 7 cartas únicas: 0 = LA BRUJITA (la peor) y 1..6 = Nube < Bellota < Flor < Gato < Corona < Estrella.
   1 carta boca arriba para ti y 1 boca abajo para el gato. Te quedas o cambias a ciegas con la del gato.
   Luego el gato puede cambiar su carta (si es baja) por una del mazo. Gana la más alta (2x).
   Quien termine con la Brujita pierde. Si se la pasas al gato con un cambio y ganas: 3x. */
const OUT = {
  textShadow: '-2px 0 #000,2px 0 #000,0 -2px #000,0 2px #000,-2px -2px #000,2px 2px #000,-2px 2px #000,2px -2px #000',
}
const FELT = {
  backgroundColor: '#1f8f4e',
  backgroundImage: 'radial-gradient(#00000014 1px, transparent 1.5px), radial-gradient(#ffffff0d 1px, transparent 1.5px)',
  backgroundSize: '6px 6px, 6px 6px',
  backgroundPosition: '0 0, 3px 3px',
}
const CHIPS = [5, 10, 25, 50]
const CHIP_COLORS = ['#ff6b81', '#4cc9f0', '#80ed99', '#ffd23f']
const CARD_W = 76
const SWAP_CHANCE = [0.7, 0.6, 0.35] // probabilidad de que el gato cambie con Brujita / Nube / Bellota
const rnd = (n) => Math.floor(Math.random() * n)
let uid = 0

function newDeck() {
  const d = [0, 1, 2, 3, 4, 5, 6].map((v) => ({ v, uid: ++uid }))
  for (let i = d.length - 1; i > 0; i--) {
    const j = rnd(i + 1)
    ;[d[i], d[j]] = [d[j], d[i]]
  }
  return d
}

const fresh = () => ({
  deck: [],
  player: null,
  gato: null,
  pDown: false,
  gDown: false,
  phase: 'bet', // bet → dealing → decide → gato → show → done
  stake: 0,
  bet: 5,
  swapped: false,
  passed: false, // empezaste con la Brujita y la cambiaste
  msg: '',
  result: null,
  throwKey: 0,
})

/* ---------- Arte de La Brujita (pixel art 16x16) ---------- */
const WITCH_PX = [
  // [x, y, w, h, color]
  [0, 0, 16, 16, '#1a1030'],
  [7, 1, 2, 1, '#7b2cbf'], [7, 2, 3, 1, '#7b2cbf'], [6, 3, 4, 1, '#7b2cbf'], [6, 4, 4, 1, '#9d4edd'],
  [5, 5, 5, 1, '#7b2cbf'], [5, 6, 6, 1, '#7b2cbf'], [4, 7, 7, 1, '#7b2cbf'], [4, 8, 7, 1, '#7b2cbf'],
  [4, 9, 8, 1, '#ffd23f'], [4, 10, 8, 1, '#5a189a'],
  [1, 11, 14, 2, '#3c096c'], [1, 11, 14, 1, '#5a189a'],
  [5, 14, 1, 1, '#ffe66d'], [10, 14, 1, 1, '#ffe66d'],
  [12, 2, 1, 1, '#fff3a0'], [2, 3, 1, 1, '#fff3a0'], [13, 6, 1, 1, '#fff3a0'],
]
function WitchArt({ className = '' }) {
  return (
    <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges" style={{ imageRendering: 'pixelated' }}>
      {WITCH_PX.map(([x, y, w, h, c], i) => <rect key={i} x={x} y={y} width={w} height={h} fill={c} />)}
    </svg>
  )
}

/* ---------- Carta ---------- */
function Face({ v }) {
  if (v === 0) {
    return (
      <div className="relative grid h-full w-full place-items-center overflow-hidden" style={{ borderRadius: 5, background: '#1a1030' }}>
        <WitchArt className="h-[88%] w-[88%]" />
        <span className="absolute bottom-[2px] left-0 w-full text-center font-pixel text-[6px] leading-none font-bold text-[#d9b8ff]">LA BRUJITA</span>
      </div>
    )
  }
  return (
    <div className="grid h-full w-full place-items-center" style={{ background: 'linear-gradient(160deg, #f4fbff, #DFF2FE 55%, #c6e4f7)' }}>
      <Sym i={v - 1} className="h-[70%] w-[78%]" />
      <span className="absolute top-[3px] left-[5px] font-pixel text-[10px] leading-none font-bold text-[#3a4a7a]">{v}</span>
      <span className="absolute right-[5px] bottom-[3px] rotate-180 font-pixel text-[10px] leading-none font-bold text-[#3a4a7a]">{v}</span>
    </div>
  )
}

function Card({ card, down, glow, dy = -120, empty }) {
  if (empty) {
    return <span className="block aspect-[5/7] rounded-lg border-[3px] border-dashed border-white/30" style={{ width: CARD_W }} />
  }
  return (
    <div
      key={card.uid}
      className={`flip relative aspect-[5/7] shrink-0 animate-slide ${glow ? 'animate-pulse-glow' : ''}`}
      style={{ width: CARD_W, '--dx': '0px', '--dy': `${dy}px`, '--rot': '-8deg' }}
    >
      <div className={`flip-inner ${down ? 'down' : ''}`}>
        <div className="flip-face border-[3px] border-black" style={{ borderRadius: 8, boxShadow: '0 3px 0 #0006', overflow: 'hidden' }}>
          <Face v={card.v} />
        </div>
        <div
          className="flip-back border-[3px] border-black"
          style={{ borderRadius: 8, background: 'repeating-linear-gradient(45deg,#7b2cbf 0 5px,#4a148c 5px 10px)', boxShadow: 'inset 0 0 0 3px #e7d3ff' }}
        />
      </div>
    </div>
  )
}

/* ---------- Barra de orden ---------- */
function OrderBar({ mine }) {
  return (
    <div className="flex items-center justify-center gap-[3px] rounded-md border-2 border-black bg-[#101820] px-1.5 py-1">
      {[0, 1, 2, 3, 4, 5, 6].map((v) => (
        <span key={v} className="flex items-center gap-[3px]">
          <span
            className="grid h-[26px] w-[26px] place-items-center overflow-hidden rounded-[3px] border-2"
            style={{ borderColor: mine === v ? '#ffd23f' : '#000', background: v === 0 ? '#1a1030' : '#DFF2FE', boxShadow: mine === v ? '0 0 0 2px #ffd23f' : 'none' }}
          >
            {v === 0 ? <WitchArt className="h-full w-full" /> : <Sym i={v - 1} className="h-[20px] w-[20px]" />}
          </span>
          {v < 6 && <span className="font-pixel text-[9px] leading-none font-bold text-[#9ad7f5]">&lt;</span>}
        </span>
      ))}
    </div>
  )
}

function CoinRain() {
  const coins = Array.from({ length: 24 }, (_, i) => ({ x: (i * 41) % 94, d: ((i * 37) % 18) / 10 }))
  return coins.map((c, i) => (
    <span key={i} className="animate-coinfall absolute -top-8" style={{ left: `${c.x}%`, animationDelay: `${c.d}s` }}>
      <PixelCoin className="h-7 w-7" />
    </span>
  ))
}

export default function Brujita({ onExit }) {
  const { coins, addCoins, reportBest } = useCoins()
  const blink = useBlink()
  const [, force] = useReducer((x) => x + 1, 0)
  const g = useRef(null)
  if (!g.current) g.current = fresh()
  const G = g.current
  const timers = useRef([])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  const later = (fn, ms) => {
    timers.current.push(setTimeout(() => { fn(); force() }, ms))
  }

  const affordable = CHIPS.filter((v) => v <= coins)
  const broke = affordable.length === 0
  const betting = G.phase === 'bet' || G.phase === 'done'
  const shownBet = broke ? 0 : [...affordable].reverse().find((v) => v <= G.bet) ?? affordable[0]

  /* ----- Final ----- */
  const finish = () => {
    const p = G.player.v
    const t = G.gato.v
    const win = p !== 0 && (t === 0 || p > t)
    const bonus = win && G.passed && t === 0
    const mult = bonus ? 3 : win ? 2 : 0
    const payout = G.stake * mult
    let text
    if (bonus) text = '¡SE LA PASASTE AL GATO! 3x'
    else if (win) text = t === 0 ? '¡EL GATO TIENE LA BRUJITA!' : '¡GANASTE! 2x'
    else text = p === 0 ? '¡TE QUEDASTE CON LA BRUJITA!' : 'GANA EL GATO'
    G.result = { win, bonus, payout, text }
    G.phase = 'done'
    if (payout) addCoins(payout)
    if (win) {
      reportBest('brujita', payout - G.stake)
      bonus ? sfx.big() : sfx.win()
    } else sfx.lose()
  }

  const showdown = () => {
    G.phase = 'show'
    G.msg = '¡CARTAS ARRIBA!'
    G.pDown = false
    G.gDown = false
    sfx.reveal()
    later(finish, 1300)
  }

  /* ----- Turno del gato ----- */
  const gatoTurn = () => {
    const v = G.gato.v
    const chance = v <= 2 ? SWAP_CHANCE[v] : 0
    if (Math.random() < chance && G.deck.length) {
      const i = rnd(G.deck.length)
      const take = G.deck[i]
      G.deck[i] = { ...G.gato }
      G.gato = take
      G.gDown = true
      G.throwKey++
      G.msg = 'EL GATO CAMBIA SU CARTA CON EL MAZO'
      sfx.shuffle()
      later(showdown, 1500)
    } else {
      G.msg = 'EL GATO SE PLANTA'
      sfx.click()
      later(showdown, 1000)
    }
  }

  const startGato = (delay) => {
    G.phase = 'gato'
    later(gatoTurn, delay)
  }

  /* ----- Acciones ----- */
  const deal = () => {
    if (G.phase !== 'bet' && G.phase !== 'done') return
    if (broke) { addCoins(10); sfx.chip(); force(); return }
    addCoins(-shownBet)
    G.stake = shownBet
    G.deck = newDeck()
    G.player = G.deck.pop()
    G.gato = G.deck.pop()
    G.pDown = false
    G.gDown = true
    G.swapped = false
    G.passed = false
    G.result = null
    G.phase = 'dealing'
    G.msg = 'REPARTIENDO...'
    G.throwKey++
    sfx.click()
    force()
    later(() => { G.phase = 'decide'; G.msg = '¿TE QUEDAS O CAMBIAS A CIEGAS?' }, 1100)
  }

  const stay = () => {
    if (G.phase !== 'decide') return
    sfx.click()
    G.msg = 'TE QUEDAS CON TU CARTA'
    startGato(900)
    force()
  }

  const swap = () => {
    if (G.phase !== 'decide') return
    const mine = G.player
    G.passed = mine.v === 0
    G.player = G.gato
    G.gato = mine
    G.pDown = true // la nueva carta es una sorpresa
    G.gDown = false // el gato recibe tu carta (la conoces)
    G.swapped = true
    G.throwKey++
    G.msg = 'CAMBIO A CIEGAS CON EL GATO'
    sfx.shuffle()
    startGato(1300)
    force()
  }

  const pickBet = (v) => { if (!betting) return; sfx.click(); G.bet = v; force() }

  /* ----- Presentación ----- */
  const r = G.result
  let mood = 'idle'
  if (r) mood = r.win ? 'nervous' : 'confident'
  const pill = r && { text: r.text + (r.payout ? ` +${r.payout}` : ''), color: r.bonus ? '#ffd23f' : r.win ? '#80ed99' : '#ff6b81' }
  const knownMine = G.player && !G.pDown ? G.player.v : null
  const deckLeft = G.deck.length

  return (
    <div className="relative flex min-h-0 flex-1 flex-col bg-black">
      {/* ===== Mitad superior: el gato ===== */}
      <section className="relative h-[38%] shrink-0 overflow-hidden border-b-4 border-black">
        <DealerScene mood={mood} blink={blink} throwKey={G.throwKey} />
        <button
          onClick={onExit}
          className="pixel-btn absolute top-2 right-2 z-10 rounded-md border-2 border-black bg-white px-2 py-1.5 font-pixel text-[10px] font-bold text-black"
        >
          ◀ MENÚ
        </button>
        <div className="pointer-events-none absolute top-2 left-2 z-10 rounded-md border-2 border-black bg-[#101820] px-2 py-1 font-pixel text-[8px] leading-tight font-bold text-[#9ad7f5]">
          <div>VICTORIA <span className="text-[#ffd23f]">2x</span></div>
          <div>PASAR LA BRUJITA <span className="text-[#ffd23f]">3x</span></div>
          <div>LA BRUJITA SIEMPRE PIERDE</div>
        </div>
        <div className="pointer-events-none absolute top-12 right-2 z-10 flex items-center gap-1.5 rounded-md border-2 border-black bg-[#101820] px-1.5 py-1">
          <PixelCoin className="h-5 w-5" />
          <span key={coins} className="animate-bump font-pixel text-[13px] leading-none font-bold text-white tabular-nums">{coins}</span>
        </div>
      </section>

      {/* ===== Mitad inferior: tapete ===== */}
      <section className="relative flex min-h-0 flex-1 flex-col justify-between gap-1.5 overflow-hidden px-3 pt-2 pb-3" style={FELT}>
        {/* Apuesta */}
        <div className="relative z-10">
          <p className="mb-1 text-center font-pixel text-[9px] font-bold text-white" style={OUT}>APUESTA</p>
          <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Apuesta">
            {CHIPS.map((v, i) => {
              const on = !broke && (betting ? shownBet === v : G.stake === v)
              return (
                <button
                  key={v}
                  role="radio"
                  aria-checked={on}
                  disabled={!betting || v > coins}
                  onClick={() => pickBet(v)}
                  className={`pixel-btn h-10 rounded-lg border-[3px] border-black font-pixel text-[14px] font-bold text-black ${on ? '-translate-y-0.5 animate-pulse-glow' : ''}`}
                  style={{ background: CHIP_COLORS[i], color: '#000' }}
                >
                  {v}
                </button>
              )
            })}
          </div>
        </div>

        <div className="relative z-10"><OrderBar mine={knownMine} /></div>

        <p className="relative z-10 h-[16px] text-center font-pixel text-[9px] leading-[16px] font-bold text-white" style={OUT}>{G.msg}</p>

        {/* Cartas: gato · mazo · tú */}
        <div className="relative z-10 flex items-start justify-around">
          <div className="flex flex-col items-center gap-1">
            <span className="font-pixel text-[9px] font-bold text-white" style={OUT}>GATO</span>
            {G.gato ? <Card key={G.gato.uid} card={G.gato} down={G.gDown} dy={-130} /> : <Card empty />}
          </div>
          <div className="flex flex-col items-center gap-1">
            <span className="font-pixel text-[9px] font-bold text-white" style={OUT}>MAZO {G.player ? `×${deckLeft}` : ''}</span>
            <div className="relative aspect-[5/7]" style={{ width: CARD_W }}>
              {[2, 1, 0].map((k) => (
                <span
                  key={k}
                  className="absolute block aspect-[5/7] rounded-lg border-[3px] border-black"
                  style={{ width: CARD_W, left: k * 3, top: -k * 3, background: 'repeating-linear-gradient(45deg,#7b2cbf 0 5px,#4a148c 5px 10px)', boxShadow: 'inset 0 0 0 3px #e7d3ff' }}
                />
              ))}
            </div>
          </div>
          <div className="flex flex-col items-center gap-1">
            <span className="font-pixel text-[9px] font-bold text-[#27e3ff]" style={OUT}>TÚ</span>
            {G.player ? <Card key={G.player.uid} card={G.player} down={G.pDown} dy={-200} glow={G.phase === 'decide'} /> : <Card empty />}
          </div>
        </div>

        {/* Controles */}
        <div className="relative z-10 grid h-[60px] grid-cols-2 gap-3">
          {G.phase === 'decide' ? (
            <>
              <button onClick={stay} className="pixel-btn rounded-xl border-[3px] border-black bg-[#4cc9f0] font-pixel text-[13px] font-bold text-black">
                QUEDARSE
              </button>
              <button onClick={swap} className="pixel-btn rounded-xl border-[3px] border-black bg-[#ff9f1c] font-pixel text-[11px] leading-tight font-bold text-black">
                CAMBIAR CON<br />EL GATO
              </button>
            </>
          ) : (
            <button
              onClick={deal}
              disabled={!betting}
              className="pixel-btn col-span-2 rounded-xl border-[3px] border-black bg-[#80ed99] font-pixel text-[15px] font-bold text-black"
            >
              {broke && betting ? '+10 GRATIS' : betting ? `REPARTIR · ${shownBet}` : '...'}
            </button>
          )}
        </div>
      </section>

      {/* Cartel final: sólido y opaco, por encima de todo */}
      {r && (
        <div
          className="pointer-events-auto absolute inset-x-3 bottom-3 z-50 flex flex-col items-center gap-1 rounded-2xl border-4 border-black p-2"
          style={{ background: '#1a1030', boxShadow: '0 0 0 3px #7b2cbf, 0 8px 0 #000a' }}
        >
          <p className="text-center font-pixel text-[13px] leading-tight font-bold" style={{ color: pill.color }}>{r.text}</p>
          <p className="font-pixel text-[11px] font-bold text-white">
            {r.payout > 0 ? `+${r.payout} MONEDAS` : `-${G.stake} MONEDAS`}
          </p>
          <div className="grid w-full grid-cols-[1fr_2fr] gap-2">
            <button
              onClick={onExit}
              className="pointer-events-auto h-[42px] rounded-xl border-[3px] border-black bg-[#d6283f] font-pixel text-[10px] font-bold text-white"
              style={{ background: '#d6283f', color: '#fff' }}
            >
              MENÚ
            </button>
            <button
              onClick={deal}
              className="pointer-events-auto h-[42px] rounded-xl border-[3px] border-black font-pixel text-[14px] font-bold"
              style={{ background: '#80ed99', color: '#000' }}
            >
              {broke ? '+10 GRATIS' : 'NUEVA RONDA'}
            </button>
          </div>
        </div>
      )}

      {r?.bonus && (
        <div className="pointer-events-none absolute inset-0 z-40 overflow-hidden">
          <CoinRain />
        </div>
      )}
    </div>
  )
}
