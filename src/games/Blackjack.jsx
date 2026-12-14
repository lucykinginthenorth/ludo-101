import { useEffect, useReducer, useRef } from 'react'
import { useCoins } from '../store.jsx'
import DealerScene, { useBlink } from '../components/DealerScene.jsx'
import { PixelCoin, Sym } from '../lib/symbols.jsx'
import { sfx } from '../lib/sfx.js'

/* ---------- Reglas ----------
   Cartas 2–10 y la Estrella (As: vale 11, o 1 si te pasarías de 21).
   Reparto: 2 cartas al jugador y 2 al gato (1 oculta). El gato pide hasta llegar a 17 o más.
   Victoria paga 2x · 21 natural (Estrella + 10) paga 2.5x redondeado hacia arriba · empate devuelve la apuesta. */
const OUT = {
  textShadow: '-2px 0 #000,2px 0 #000,0 -2px #000,0 2px #000,-2px -2px #000,2px 2px #000,-2px 2px #000,2px -2px #000',
}
const FELT = {
  backgroundColor: '#1f8f4e',
  backgroundImage: 'radial-gradient(#00000014 1px, transparent 1.5px), radial-gradient(#ffffff0d 1px, transparent 1.5px)',
  backgroundSize: '6px 6px, 6px 6px',
  backgroundPosition: '0 0, 3px 3px',
}
const MAX_BET = 50
const CARD_W = 58
const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10']
const rnd = (n) => Math.floor(Math.random() * n)
let uid = 0

function newDeck() {
  const d = []
  for (const rank of RANKS) for (let i = 0; i < (rank === '10' ? 8 : 4); i++) d.push({ rank }) // 8 dieces: más cartas de valor 10
  for (let i = 0; i < 4; i++) d.push({ rank: 'S' })
  for (let i = d.length - 1; i > 0; i--) {
    const j = rnd(i + 1)
    ;[d[i], d[j]] = [d[j], d[i]]
  }
  return d
}

const val = (c) => (c.rank === 'S' ? 11 : Number(c.rank))

/** total = mejor puntaje sin pasarse; soft = la Estrella aún vale 11 */
function score(hand) {
  let total = 0
  let aces = 0
  for (const c of hand) {
    total += val(c)
    if (c.rank === 'S') aces++
  }
  while (total > 21 && aces > 0) {
    total -= 10
    aces--
  }
  return { total, soft: aces > 0 }
}
const label = (hand) => {
  const { total, soft } = score(hand)
  return soft ? `${total - 10} / ${total}` : `${total}`
}
const isNatural = (h) => h.length === 2 && score(h).total === 21

const fresh = () => ({
  deck: [],
  player: [],
  dealer: [],
  hole: false, // la carta oculta del gato sigue boca abajo
  phase: 'bet', // bet → dealing → player → dealer → done
  stake: 0,
  bet: 5,
  result: null,
  throwKey: 0,
})

/* ---------- Carta ---------- */
function Card({ card, down, delay, fromDealer, index }) {
  return (
    <div
      className="flip relative aspect-[5/7] shrink-0 animate-slide"
      style={{
        width: CARD_W,
        animationDelay: `${delay}ms`,
        '--dx': `${(2 - index) * 22}px`,
        '--dy': fromDealer ? '-80px' : '-250px',
        '--rot': `${(index - 2) * -10}deg`,
      }}
    >
      <div className={`flip-inner ${down ? 'down' : ''}`}>
        <div
          className="flip-face grid place-items-center border-[3px] border-black"
          style={{ borderRadius: 8, background: 'linear-gradient(160deg, #f4fbff, #DFF2FE 55%, #c6e4f7)', boxShadow: '0 3px 0 #0006' }}
        >
          {card.rank === 'S' ? (
            <>
              <Sym i={5} className="h-[66%] w-[76%]" />
              <Sym i={5} className="absolute top-[3px] left-[3px] h-[15px] w-[15px]" />
              <Sym i={5} className="absolute right-[3px] bottom-[3px] h-[15px] w-[15px] rotate-180" />
            </>
          ) : (
            <>
              <span className="font-pixel text-[26px] leading-none font-bold text-[#1a1030]">{card.rank}</span>
              <span className="absolute top-[3px] left-[5px] font-pixel text-[10px] leading-none font-bold text-[#3a4a7a]">{card.rank}</span>
              <span className="absolute right-[5px] bottom-[3px] rotate-180 font-pixel text-[10px] leading-none font-bold text-[#3a4a7a]">{card.rank}</span>
            </>
          )}
        </div>
        <div
          className="flip-back border-[3px] border-black"
          style={{ borderRadius: 8, background: 'repeating-linear-gradient(45deg,#d6283f 0 5px,#a81d31 5px 10px)', boxShadow: 'inset 0 0 0 3px #fff' }}
        />
      </div>
    </div>
  )
}

function Hand({ cards, hole, fromDealer }) {
  const n = cards.length
  const step = n > 1 ? Math.min(CARD_W + 6, (320 - CARD_W) / (n - 1)) : 0
  return (
    <div className="flex h-[84px] items-center justify-center">
      {n === 0 ? (
        <>
          {[0, 1].map((i) => (
            <span key={i} className="mx-1 block aspect-[5/7] rounded-lg border-[3px] border-dashed border-white/30" style={{ width: CARD_W }} />
          ))}
        </>
      ) : (
        cards.map((c, i) => (
          <div key={c.uid} style={{ marginLeft: i ? step - CARD_W : 0, zIndex: i }}>
            <Card card={c} index={i} fromDealer={fromDealer} down={hole && i === 1} delay={fromDealer ? 150 + i * 220 : i * 220} />
          </div>
        ))
      )}
    </div>
  )
}

export default function Blackjack({ onExit }) {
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
  const mk = () => ({ ...G.deck.pop(), uid: ++uid })

  const maxBet = Math.min(MAX_BET, coins)
  const shownBet = Math.max(1, Math.min(G.bet, maxBet))
  const betting = G.phase === 'bet' || G.phase === 'done'

  /* ----- Fin de la ronda ----- */
  const end = (kind) => {
    const payout = kind === 'win' ? G.stake * 2 : kind === 'natural' ? Math.ceil(G.stake * 2.5) : kind === 'tie' ? G.stake : 0
    const text = {
      win: '¡GANASTE!', natural: '¡21 NATURAL!', tie: 'EMPATE · APUESTA DEVUELTA',
      lose: 'GANA EL GATO', bust: 'TE PASASTE DE 21', dealer21: 'EL GATO: 21 NATURAL',
    }[kind]
    G.result = { kind, payout, text }
    G.phase = 'done'
    G.hole = false
    if (payout) addCoins(payout)
    if (kind === 'win' || kind === 'natural') {
      reportBest('blackjack', payout - G.stake)
      sfx[kind === 'natural' ? 'big' : 'win']()
    } else if (kind === 'tie') sfx.tie()
    else sfx.lose()
  }

  const resolve = () => {
    const p = score(G.player).total
    const d = score(G.dealer).total
    end(d > 21 || p > d ? 'win' : p < d ? 'lose' : 'tie')
  }

  /* ----- Turno del gato ----- */
  const dealerStep = () => {
    if (score(G.dealer).total < 17) {
      G.dealer.push(mk())
      G.throwKey++
      sfx.chip()
      later(dealerStep, 950)
    } else resolve()
  }

  const standNow = () => {
    G.phase = 'dealer'
    G.hole = false
    sfx.reveal()
    later(dealerStep, 1000)
  }

  /* ----- Acciones ----- */
  const deal = () => {
    if (G.phase === 'dealing' || G.phase === 'player' || G.phase === 'dealer') return
    if (coins < 1) { addCoins(10); sfx.chip(); return }
    addCoins(-shownBet)
    G.stake = shownBet
    G.deck = newDeck()
    G.player = [mk(), mk()]
    G.dealer = [mk(), mk()]
    G.hole = true
    G.result = null
    G.phase = 'dealing'
    G.throwKey++
    sfx.click()
    force()
    later(() => {
      const pn = isNatural(G.player)
      const dn = isNatural(G.dealer)
      if (pn || dn) {
        G.phase = 'dealer'
        G.hole = false
        sfx.reveal()
        later(() => end(pn && dn ? 'tie' : pn ? 'natural' : 'dealer21'), 900)
      } else G.phase = 'player'
    }, 1300)
  }

  const hit = () => {
    if (G.phase !== 'player') return
    G.player.push(mk())
    G.throwKey++
    sfx.chip()
    const s = score(G.player).total
    if (s > 21) {
      G.phase = 'dealer' // bloquea los botones; pierdes al instante
      later(() => { G.hole = false; sfx.reveal(); end('bust') }, 700)
    } else if (s === 21) {
      G.phase = 'dealer'
      later(standNow, 800)
    }
    force()
  }

  const stand = () => {
    if (G.phase !== 'player') return
    sfx.click()
    standNow()
    force()
  }

  const setBet = (v) => { sfx.click(); G.bet = v; force() }

  /* ----- Presentación ----- */
  const r = G.result
  const ps = score(G.player)
  let mood = 'idle'
  if (r) mood = r.kind === 'win' || r.kind === 'natural' ? 'nervous' : r.kind === 'tie' ? 'idle' : 'confident'
  else if (G.player.length && ps.total === 21) mood = 'nervous'

  const pill = r && {
    win: '#80ed99', natural: '#ffd23f', tie: '#4cc9f0', lose: '#ff6b81', bust: '#ff6b81', dealer21: '#ff6b81',
  }[r.kind]

  const up = G.dealer[0]
  const dealerLabel = !G.dealer.length
    ? ''
    : G.hole
      ? `GATO: ${val(up)} + ?`
      : score(G.dealer).total > 21 ? `GATO: ${score(G.dealer).total} (SE PASÓ)` : `GATO: ${label(G.dealer)}`
  const playerLabel = !G.player.length ? '' : ps.total > 21 ? `TU MANO: ${ps.total} (TE PASASTE)` : `TU MANO: ${label(G.player)}`

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-black">
      {/* ===== Mitad superior: el gato ===== */}
      <section className="relative h-[43%] shrink-0 overflow-hidden border-b-4 border-black">
        <DealerScene mood={mood} blink={blink} throwKey={G.throwKey} />
        <button
          onClick={onExit}
          className="pixel-btn absolute top-2 right-2 z-10 rounded-md border-2 border-black bg-white px-2 py-1.5 font-pixel text-[10px] font-bold text-black"
        >
          ◀ MENÚ
        </button>
        <div className="pointer-events-none absolute top-2 left-2 z-10 rounded-md border-2 border-black bg-[#101820] px-2 py-1 font-pixel text-[8px] leading-tight font-bold text-[#9ad7f5]">
          <div>VICTORIA <span className="text-[#ffd23f]">2x</span></div>
          <div>21 NATURAL <span className="text-[#ffd23f]">2.5x</span></div>
          <div>EL GATO SE PLANTA EN 17</div>
        </div>
        {pill && (
          <div
            key={r.kind + r.payout + G.throwKey}
            className="animate-pop-in absolute bottom-3 left-1/2 z-10 -translate-x-1/2 rounded-lg border-[3px] border-black px-3 py-1.5 text-center font-pixel text-[11px] font-bold whitespace-nowrap text-black"
            style={{ background: pill }}
          >
            {r.text}
            {r.payout > 0 && r.kind !== 'tie' && ` +${r.payout}`}
          </div>
        )}
      </section>

      {/* ===== Mitad inferior: tapete ===== */}
      <section className="relative flex min-h-0 flex-1 flex-col justify-between gap-1 overflow-hidden px-3 pt-2 pb-3" style={FELT}>
        <span
          className="pointer-events-none absolute inset-x-0 top-[44%] -translate-y-1/2 -rotate-6 text-center font-serif text-[34px] leading-none font-bold tracking-wider text-white/10 italic"
          aria-hidden="true"
        >
          21 Gato
        </span>

        {/* Monedas y apuesta */}
        <div className="relative z-10 flex items-center gap-2">
          <div className="flex items-center gap-1.5">
            <PixelCoin className="h-7 w-7" />
            <span key={coins} className="animate-bump min-w-[2ch] font-pixel text-[20px] leading-none font-bold text-white tabular-nums" style={OUT}>{coins}</span>
          </div>
          <div className={`flex items-center gap-1 ${betting ? '' : 'opacity-60'}`}>
            <button
              disabled={!betting}
              onClick={() => setBet(Math.max(1, shownBet - (shownBet > 10 ? 5 : 1)))}
              aria-label="Apostar menos"
              className="pixel-btn h-9 w-8 rounded-md border-2 border-black bg-[#e9e9e9] font-pixel text-base leading-none font-bold text-black"
            >
              −
            </button>
            <div className="min-w-[3.6rem] rounded-md border-2 border-black bg-[#101820] px-1 py-0.5 text-center leading-none">
              <div className="font-pixel text-[7px] text-[#9ad7f5]">APUESTA</div>
              <div className="mt-0.5 font-pixel text-[13px] font-bold text-[#ffd23f]">{betting ? shownBet : G.stake}</div>
            </div>
            <button
              disabled={!betting}
              onClick={() => setBet(Math.min(maxBet, shownBet + (shownBet >= 10 ? 5 : 1)))}
              aria-label="Apostar más"
              className="pixel-btn h-9 w-8 rounded-md border-2 border-black bg-[#ffd23f] font-pixel text-base leading-none font-bold text-black"
            >
              +
            </button>
          </div>
          <div className={`ml-auto flex gap-1 ${betting ? '' : 'opacity-60'}`}>
            {[5, 10, 25].map((v) => (
              <button
                key={v}
                disabled={!betting || v > coins}
                onClick={() => setBet(v)}
                className="pixel-btn h-9 min-w-[2rem] rounded-md border-2 border-black bg-[#4cc9f0] px-1 font-pixel text-[10px] font-bold text-black"
              >
                {v}
              </button>
            ))}
          </div>
        </div>

        {/* Mano del gato */}
        <div className="relative z-10">
          <p className="h-[18px] text-center font-pixel text-[11px] font-bold text-white" style={OUT}>{dealerLabel}</p>
          <Hand cards={G.dealer} hole={G.hole} fromDealer />
        </div>

        {/* Tu mano */}
        <div className="relative z-10">
          <p className="h-[22px] text-center font-pixel text-[15px] leading-none font-bold text-[#27e3ff]" style={OUT}>{playerLabel}</p>
          <Hand cards={G.player} />
        </div>

        {/* Controles */}
        <div className="relative z-10 grid h-[62px] grid-cols-2 gap-3">
          {G.phase === 'player' ? (
            <>
              <button onClick={hit} className="pixel-btn rounded-xl border-[3px] border-black bg-[#ff9f1c] font-pixel text-[13px] font-bold text-black">
                PEDIR<br />CARTA
              </button>
              <button onClick={stand} className="pixel-btn rounded-xl border-[3px] border-black bg-[#4cc9f0] font-pixel text-[13px] font-bold text-black">
                PLANTARSE
              </button>
            </>
          ) : (
            <button
              onClick={deal}
              disabled={!betting}
              className="pixel-btn col-span-2 rounded-xl border-[3px] border-black bg-[#80ed99] font-pixel text-[15px] font-bold text-black"
            >
              {G.phase === 'bet' ? (coins < 1 ? '+10 GRATIS' : 'REPARTIR') : G.phase === 'done' ? (coins < 1 ? '+10 GRATIS' : 'NUEVA RONDA') : '...'}
            </button>
          )}
        </div>
      </section>
    </div>
  )
}
