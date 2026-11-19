import { useEffect, useMemo, useReducer, useRef } from 'react'
import { useCoins } from '../store.jsx'
import DealerScene, { useBlink } from '../components/DealerScene.jsx'
import { PixelCoin } from '../lib/symbols.jsx'
import { DROP, GUN, ITEM } from '../lib/gunArt.js'
import { sfx } from '../lib/sfx.js'

/* ---------- Reglas ----------
   3 vidas cada uno. El tambor lleva N cargas (reales = agua, vacías = aire) mezcladas.
   Dispararte con vacía = repites turno. Cualquier otro disparo pasa el turno.
   Objetos (2 por bando, al azar): lupa, turbo (x2 daño, solo el siguiente disparo), refresco (+1 vida), esposas (salta turno). */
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
const ITEMS = {
  lupa: { name: 'LUPA', desc: 'VER CARGA' },
  turbo: { name: 'TURBO', desc: 'DAÑO x2' },
  soda: { name: 'REFRESCO', desc: '+1 VIDA' },
  cuff: { name: 'ESPOSAS', desc: 'SALTA TURNO' },
}
const KINDS = Object.keys(ITEMS)
const rnd = (n) => Math.floor(Math.random() * n)
const pickItems = () => [KINDS[rnd(4)], KINDS[rnd(4)]]
const shuffle = (a) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = rnd(i + 1)
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

let seq = 0
const fresh = () => ({
  hp: { p: 3, c: 3 },
  mag: [],
  items: { p: pickItems(), c: pickItems() },
  turn: 'p',
  phase: 'load', // load → turn | cat → anim → over
  load: null,
  turbo: { p: false, c: false },
  cuff: { p: false, c: false },
  known: { p: false, c: false },
  mood: 'idle',
  pill: null,
  angle: 0,
  jet: null,
  splash: 0,
  catSplash: 0,
  shake: 0,
  result: null,
  reward: 0,
  confirm: false,
})

/* ---------- Piezas visuales ---------- */
function Lives({ n }) {
  return (
    <span className="flex gap-[3px]" aria-label={`${n} vidas`}>
      {[0, 1, 2].map((i) => (
        <img key={i} src={i < n ? DROP.full : DROP.empty} alt="" draggable={false} className={`h-[22px] w-[17px] ${i === n ? 'animate-pop-in' : ''}`} style={pix} />
      ))}
    </span>
  )
}

function Splat({ k, n = 16, full = true }) {
  const blobs = useMemo(
    () =>
      Array.from({ length: n }, (_, i) => ({
        x: 4 + Math.random() * 92,
        y: full ? 4 + Math.random() * 80 : 20 + Math.random() * 40,
        s: (full ? 28 : 12) + Math.random() * (full ? 70 : 18),
        c: ['#3fb8f0', '#7fd4ff', '#1f7fc0', '#d8f6ff'][i % 4],
        d: 30 + Math.random() * 90,
        round: i % 3 !== 0,
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [k],
  )
  return blobs.map((b, i) => (
    <span
      key={i}
      className="animate-splat absolute"
      style={{
        left: `${b.x}%`, top: `${b.y}%`, width: b.s, height: b.s, background: b.c,
        borderRadius: b.round ? '50%' : 3, border: '2px solid #1f5fa8', '--dy': `${b.d}px`,
        animationDelay: `${(i % 5) * 25}ms`,
      }}
    />
  ))
}

function CoinRain() {
  const coins = useMemo(() => Array.from({ length: 22 }, () => ({ x: Math.random() * 94, d: Math.random() * 1.6 })), [])
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {coins.map((c, i) => (
        <span key={i} className="animate-coinfall absolute -top-8" style={{ left: `${c.x}%`, animationDelay: `${c.d}s` }}>
          <PixelCoin className="h-7 w-7" />
        </span>
      ))}
    </div>
  )
}

function Shell({ real, hidden, i }) {
  return (
    <span
      className="animate-pop-in relative block h-[30px] w-[15px] rounded-[4px] border-2 border-black"
      style={{
        animationDelay: `${i * 70}ms`,
        background: hidden ? 'repeating-linear-gradient(45deg,#5a5a76 0 3px,#2c2c3d 3px 6px)' : real ? 'linear-gradient(90deg,#ff9aa8,#e63a4a 55%,#9a1430)' : 'linear-gradient(90deg,#d8f6ff,#4cc9f0 55%,#1f5fa8)',
      }}
    >
      <span className="absolute inset-x-0 top-[6px] h-[4px] bg-white/80" />
    </span>
  )
}

export default function Watergun({ onExit }) {
  const { coins, addCoins, reportBest } = useCoins()
  const blink = useBlink()
  const [, force] = useReducer((x) => x + 1, 0)
  const g = useRef(null)
  if (!g.current) g.current = fresh()
  const G = g.current
  const timers = useRef([])
  const coinsRef = useRef(coins)
  coinsRef.current = coins

  const later = (fn, ms) => {
    timers.current.push(setTimeout(() => { fn(); force() }, ms))
  }
  const say = (text, color = '#ffd23f', ms = 1500) => {
    const k = ++seq
    G.pill = { text, color, k }
    later(() => { if (G.pill && G.pill.k === k) G.pill = null }, ms)
  }

  /* ----- Cargador ----- */
  const reloadThen = (next) => {
    const n = 2 + rnd(5)
    const real = 1 + rnd(n - 1)
    G.mag = shuffle([...Array(real).fill('real'), ...Array(n - real).fill('blank')])
    G.load = { real, blank: n - real, mixing: false }
    G.known = { p: false, c: false }
    G.phase = 'load'
    sfx.load()
    later(() => { G.load.mixing = true; sfx.shuffle() }, 1700)
    later(() => { G.load = null; next() }, 2700)
  }

  const startTurn = () => {
    if (G.phase === 'over') return
    G.mood = 'idle'
    G.phase = G.turn === 'p' ? 'turn' : 'cat'
    if (G.turn === 'c') later(catAct, 1000)
  }

  const begin = () => {
    timers.current.forEach(clearTimeout)
    timers.current = []
    Object.assign(G, fresh())
    reloadThen(startTurn)
    force()
  }

  useEffect(() => {
    begin()
    return () => timers.current.forEach(clearTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* ----- Objetos ----- */
  const applyItem = (who, kind) => {
    const me = who === 'p'
    const opp = me ? 'c' : 'p'
    if (kind === 'lupa') G.known[who] = true
    if (kind === 'turbo') G.turbo[who] = true
    if (kind === 'soda') { G.hp[who] = Math.min(3, G.hp[who] + 1); sfx.heal() } else sfx.item()
    if (kind === 'cuff') G.cuff[opp] = true
    const who2 = me ? 'USAS' : 'EL GATO USA'
    say(`${who2} ${ITEMS[kind].name}`, '#ffd23f', 1200)
  }

  const useItem = (i) => {
    if (G.phase !== 'turn') return
    const kind = G.items.p[i]
    if (!kind) return
    G.items.p[i] = null
    applyItem('p', kind)
    force()
  }

  /* ----- Disparo ----- */
  const finish = (res) => {
    G.phase = 'over'
    G.result = res
    G.pill = null
    if (res === 'win') {
      G.reward = 20 + rnd(31)
      G.mood = 'wet'
      addCoins(G.reward)
      reportBest('watergun', G.reward)
      sfx.big()
      for (let i = 0; i < 6; i++) later(() => sfx.coin(), 300 + i * 140)
    } else {
      G.reward = Math.min(20, coinsRef.current)
      G.mood = 'confident'
      addCoins(-G.reward)
      sfx.lose()
    }
  }

  const afterShot = (shooter, target, shell) => {
    if (G.hp.c <= 0) return finish('win')
    if (G.hp.p <= 0) return finish('lose')
    let next = shooter
    if (!(shell === 'blank' && shooter === target)) {
      const opp = shooter === 'p' ? 'c' : 'p'
      if (G.cuff[opp]) {
        G.cuff[opp] = false
        say(opp === 'c' ? 'GATO ESPOSADO: PIERDE TURNO' : 'ESTÁS ESPOSADO: PIERDES TURNO', '#4cc9f0', 1400)
      } else next = opp
    }
    G.turn = next
    if (G.mag.length === 0) reloadThen(startTurn)
    else later(startTurn, 500)
  }

  const shoot = (shooter, target) => {
    G.phase = 'anim'
    G.pill = null
    G.jet = null
    const base = Math.floor(G.angle / 360) * 360
    G.angle = base + 360 + (target === 'c' ? 270 : 90)
    sfx.spin()
    later(() => {
      const shell = G.mag.shift()
      const real = shell === 'real'
      const dmg = real ? (G.turbo[shooter] ? 2 : 1) : 0
      G.turbo[shooter] = false // el turbo dura solo un disparo, real o vacío
      G.known = { p: false, c: false }
      G.jet = { key: ++seq, target, real }
      const mine = shooter === 'p'
      const self = shooter === target
      if (real) {
        G.hp[target] = Math.max(0, G.hp[target] - dmg)
        sfx.squirt()
        if (target === 'p') { G.splash = ++seq; G.shake++ } else G.catSplash = ++seq
      } else sfx.puff()
      const tag = dmg > 1 ? ` −${dmg}` : ' −1'
      if (mine && !self && real) { G.mood = 'wet'; say(`¡MOJASTE AL GATO!${tag}`, '#80ed99', 1000) }
      else if (mine && !self) { G.mood = 'confident'; say('SOLO AIRE... EL GATO SE RÍE', '#ffd23f', 1000) }
      else if (mine && real) { G.mood = 'confident'; say(`¡TE MOJASTE!${tag}`, '#ff6b81', 1000) }
      else if (mine) say('AIRE · TIRAS OTRA VEZ', '#4cc9f0', 1000)
      else if (!self && real) { G.mood = 'confident'; say(`EL GATO TE MOJA${tag}`, '#ff6b81', 1000) }
      else if (!self) { G.mood = 'nervous'; say('¡EL GATO FALLA!', '#80ed99', 1000) }
      else if (real) { G.mood = 'nervous'; say(`EL GATO SE MOJÓ${tag}`, '#80ed99', 1000) }
      else say('EL GATO SE SALVA · TIRA OTRA VEZ', '#ffd23f', 1000)
      later(() => afterShot(shooter, target, shell), 1250)
    }, 800)
  }

  const leave = () => {
    if (G.phase !== 'over') addCoins(-Math.min(20, coinsRef.current))
    onExit()
  }
  const askLeave = () => {
    if (G.phase === 'over') onExit()
    else { G.confirm = true; force() }
  }

  const fire = (target) => {
    if (G.phase !== 'turn') return
    sfx.click()
    shoot('p', target)
    force()
  }

  /* ----- IA del gato ----- */
  function catAct() {
    if (G.phase === 'over' || G.turn !== 'c') return
    const it = G.items.c
    const n = G.mag.length
    const real = G.mag.filter((x) => x === 'real').length
    const sure = G.known.c || n === 1 ? G.mag[0] : null
    const prob = sure ? (sure === 'real' ? 1 : 0) : real / n
    const idx = (k) => it.indexOf(k)
    const use = (k) => {
      it[idx(k)] = null
      applyItem('c', k)
      later(catAct, 1100)
      force()
    }
    if (idx('soda') >= 0 && G.hp.c <= 2) return use('soda')
    if (idx('lupa') >= 0 && !sure) return use('lupa')

    let target = prob >= 0.5 ? 'p' : prob <= 0.34 ? 'c' : Math.random() < 0.5 ? 'p' : 'c'
    if (sure === 'real') target = 'p'
    if (sure === 'blank') target = 'c'
    if (G.hp.c <= 1 && sure !== 'blank') target = 'p'
    if (target === 'p' && prob >= 0.5) {
      if (idx('cuff') >= 0 && !G.cuff.p) return use('cuff')
      if (idx('turbo') >= 0 && !G.turbo.c) return use('turbo')
    }
    shoot('c', target)
    force()
  }

  /* ----- Render ----- */
  const myTurn = G.phase === 'turn'
  const canUse = (kind) =>
    myTurn && (kind !== 'lupa' || (!G.known.p && G.mag.length > 0)) && (kind !== 'soda' || G.hp.p < 3) && (kind !== 'turbo' || !G.turbo.p) && (kind !== 'cuff' || !G.cuff.c)
  const peek = G.known.p && G.mag.length ? G.mag[0] : null

  let status = 'CARGANDO...'
  if (G.phase === 'turn') status = 'TU TURNO'
  else if (G.phase === 'cat') status = 'TURNO DEL GATO'
  else if (G.phase === 'anim') status = '¡FUEGO!'
  else if (G.phase === 'over') status = G.result === 'win' ? '¡VICTORIA!' : 'DERROTA'

  return (
    <div className={`relative flex min-h-0 flex-1 flex-col bg-black ${G.shake ? (G.shake % 2 ? 'shake-a' : 'shake-b') : ''}`}>
      {/* ===== Mitad superior: el gato, la mesa y la pistola ===== */}
      <section className="relative h-[43%] shrink-0 overflow-hidden border-b-4 border-black">
        <DealerScene mood={G.mood} blink={blink} cards={false}>
          {G.jet && (
            <span
              key={G.jet.key}
              className={`pointer-events-none absolute z-[9] ${G.jet.target === 'c' ? 'animate-jet-up' : 'animate-jet-down'}`}
              style={{
                left: '50%',
                width: G.jet.real ? 10 : 6,
                ...(G.jet.target === 'c' ? { bottom: '12%', height: G.jet.real ? '50%' : '16%' } : { top: '88%', height: '12%' }),
                background: G.jet.real ? 'linear-gradient(#d8f6ff,#3fb8f0)' : '#e8fbffaa',
                border: G.jet.real ? '2px solid #1f5fa8' : 'none',
              }}
            />
          )}
          {G.catSplash > 0 && (
            <div key={G.catSplash} className="pointer-events-none absolute z-[9]" style={{ left: '34%', top: '22%', width: '32%', height: '32%' }}>
              <Splat k={G.catSplash} n={9} full={false} />
            </div>
          )}
          <div
            className="pointer-events-none absolute z-10"
            style={{ left: '50%', top: '88%', width: '25%', transform: `translate(-50%, -50%) rotate(${G.angle}deg)`, transition: 'transform 0.75s cubic-bezier(.2,.8,.3,1)' }}
          >
            <img src={GUN} alt="Pistola de agua" draggable={false} className="w-full" style={pix} />
          </div>
        </DealerScene>

        {/* Vidas y objetos del gato */}
        <div className="pointer-events-none absolute top-2 left-2 z-10 flex flex-col gap-1 rounded-md border-2 border-black bg-[#101820]/90 px-1.5 py-1">
          <div className="flex items-center gap-1.5">
            <span className="font-pixel text-[8px] font-bold text-[#ffb347]">GATO</span>
            <Lives n={G.hp.c} />
          </div>
          <div className="flex items-center gap-1">
            {G.items.c.map((k, i) => (
              <span key={i} className="grid h-[24px] w-[24px] place-items-center rounded-[4px] bg-[#dff2fe]">
                {k ? <img src={ITEM[k]} alt={ITEMS[k].name} draggable={false} className="h-[20px] w-[20px]" style={pix} /> : <span className="h-1 w-1 bg-[#8a8aa0]" />}
              </span>
            ))}
            {G.turbo.c && <span className="rounded-[3px] bg-[#ff9f1c] px-1 font-pixel text-[7px] font-bold text-black">TURBO</span>}
            {G.cuff.c && <span className="rounded-[3px] bg-[#4cc9f0] px-1 font-pixel text-[7px] font-bold text-black">ESPOS.</span>}
          </div>
        </div>
        <button
          onClick={askLeave}
          className="pixel-btn absolute top-2 right-2 z-10 rounded-md border-2 border-black bg-white px-2 py-1.5 font-pixel text-[10px] font-bold text-black"
        >
          ◀ MENÚ
        </button>
      </section>

      {G.pill && (
        <div
          key={G.pill.k}
          className="animate-pop-in absolute top-[43%] left-1/2 z-30 max-w-[94%] -translate-x-1/2 -translate-y-1/2 rounded-lg border-[3px] border-black px-3 py-1.5 text-center font-pixel text-[10px] font-bold text-black"
          style={{ background: G.pill.color }}
        >
          {G.pill.text}
        </div>
      )}

      {/* ===== Mitad inferior: tapete ===== */}
      <section className={`relative flex min-h-0 flex-1 flex-col justify-between gap-2 overflow-hidden px-3 pt-2 pb-3 ${G.load || G.phase === 'over' || G.confirm ? 'pointer-events-none' : ''}`} style={FELT}>
        {/* Tus vidas */}
        <div className="relative z-10 flex items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-md border-2 border-black bg-[#101820] px-1.5 py-1">
            <span className="font-pixel text-[8px] font-bold text-[#4cc9f0]">TÚ</span>
            <Lives n={G.hp.p} />
          </div>
          {G.turbo.p && <span className="rounded-[3px] border-2 border-black bg-[#ff9f1c] px-1 font-pixel text-[8px] font-bold text-black">TURBO</span>}
          {G.cuff.p && <span className="rounded-[3px] border-2 border-black bg-[#4cc9f0] px-1 font-pixel text-[8px] font-bold text-black">ESPOSADO</span>}
          <span className="ml-auto flex items-center gap-1 rounded-md border-2 border-black bg-[#101820] px-1.5 py-1 font-pixel text-[9px] font-bold text-white">
            <PixelCoin className="h-4 w-4" /> {coins}
          </span>
        </div>

        {/* Estado */}
        <div className="relative z-10 text-center">
          <p key={status} className="animate-pop-in font-pixel text-[18px] leading-none font-bold text-[#27e3ff]" style={OUT}>{status}</p>
          <p className="mt-1.5 min-h-[10px] font-pixel text-[9px] font-bold" style={{ color: peek ? (peek === 'real' ? '#ff9aa8' : '#9be0ff') : '#ffffffcc', ...(peek ? OUT : {}) }}>
            {peek ? `LA RECÁMARA ES: ${peek === 'real' ? 'REAL (AGUA)' : 'VACÍA (AIRE)'}` : G.mag.length ? `CARGAS REALES: ${G.mag.filter((x) => x === 'real').length}/${G.mag.length}` : ''}
          </p>
        </div>

        {/* Disparar */}
        <div className="relative z-10 grid grid-cols-2 gap-3">
          <button
            disabled={!myTurn}
            onClick={() => fire('c')}
            className="pixel-btn flex h-[78px] flex-col items-center justify-center gap-1 rounded-xl border-[3px] border-black bg-[#ff9f1c] font-pixel font-bold text-black"
          >
            <img src={GUN} alt="" draggable={false} className="h-6 -scale-x-100 -rotate-12" style={pix} />
            <span className="text-[11px] leading-none">DISPARAR</span>
            <span className="text-[11px] leading-none">AL GATO</span>
          </button>
          <button
            disabled={!myTurn}
            onClick={() => fire('p')}
            className="pixel-btn flex h-[78px] flex-col items-center justify-center gap-1 rounded-xl border-[3px] border-black bg-[#4cc9f0] font-pixel font-bold text-black"
          >
            <img src={GUN} alt="" draggable={false} className="h-6 rotate-[200deg]" style={pix} />
            <span className="text-[11px] leading-none">DISPARARTE</span>
            <span className="text-[11px] leading-none">A TI</span>
          </button>
        </div>
        <p className="relative z-10 text-center font-pixel text-[8px] font-bold text-white/80">VACÍA CONTRA TI = TIRAS OTRA VEZ</p>

        {/* Tus objetos */}
        <div className="relative z-10 grid grid-cols-2 gap-3">
          {G.items.p.map((k, i) =>
            k ? (
              <button
                key={i}
                disabled={!canUse(k)}
                onClick={() => useItem(i)}
                className="pixel-btn flex items-center gap-2 rounded-xl border-[3px] border-black px-2 py-1.5 text-left"
                style={{ background: 'linear-gradient(160deg,#f4fbff,#dff2fe 55%,#c6e4f7)' }}
              >
                <img src={ITEM[k]} alt="" draggable={false} className="h-9 w-9 shrink-0" style={pix} />
                <span className="flex flex-col font-pixel leading-tight font-bold text-black">
                  <span className="text-[10px]">{ITEMS[k].name}</span>
                  <span className="text-[8px] text-[#3a4a7a]">{ITEMS[k].desc}</span>
                </span>
              </button>
            ) : (
              <div key={i} className="grid h-[54px] place-items-center rounded-xl border-[3px] border-dashed border-black/40 font-pixel text-[8px] font-bold text-white/50">USADO</div>
            ),
          )}
        </div>

        {/* Carga del cargador: cartel opaco que tapa por completo el tablero */}
        {G.load && (
          <div className="pointer-events-auto absolute inset-0 z-50 flex items-center justify-center bg-[#0b0720] px-4" style={{ position: 'absolute', inset: 0, zIndex: 50, background: '#0b0720', pointerEvents: 'auto' }}>
            <div className="animate-pop-in w-full max-w-[19rem] rounded-xl border-4 border-black bg-[#2b1d5c] p-4 text-center shadow-[0_6px_0_#000]">
              <p className="font-pixel text-[13px] font-bold text-[#ffd23f]" style={OUT}>CARGADOR</p>
              <div className={`mt-3 flex min-h-[38px] items-end justify-center gap-1.5 rounded-lg border-2 border-black bg-[#101820] px-2 py-2 ${G.load.mixing ? 'animate-shake-x' : ''}`}>
                {[...Array(G.load.real).fill(true), ...Array(G.load.blank).fill(false)].map((r, i) => (
                  <Shell key={i} i={i} real={r} hidden={G.load.mixing} />
                ))}
              </div>
              {G.load.mixing ? (
                <p className="mt-3 font-pixel text-[12px] font-bold text-white">MEZCLANDO...</p>
              ) : (
                <>
                  <p className="mt-3 font-pixel text-[10px] font-bold text-white">ENTRAN</p>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <div className="rounded-lg border-[3px] border-black bg-[#e63a4a] py-2 font-pixel font-bold text-white">
                      <div className="text-[22px] leading-none">{G.load.real}</div>
                      <div className="mt-1 text-[9px]">{G.load.real === 1 ? 'REAL' : 'REALES'}</div>
                    </div>
                    <div className="rounded-lg border-[3px] border-black bg-[#2b7de0] py-2 font-pixel font-bold text-white">
                      <div className="text-[22px] leading-none">{G.load.blank}</div>
                      <div className="mt-1 text-[9px]">{G.load.blank === 1 ? 'VACÍA' : 'VACÍAS'}</div>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Salpicadura que cubre la pantalla */}
      {G.splash > 0 && (
        <div key={G.splash} className="animate-splash-tint pointer-events-none absolute inset-0 z-40 overflow-hidden">
          <Splat k={G.splash} n={18} />
        </div>
      )}

      {/* Aviso al abandonar a mitad de partida */}
      {G.confirm && G.phase !== 'over' && (
        <div className="pointer-events-auto absolute inset-0 z-[60] flex items-center justify-center bg-[#0b0720f5] p-6" style={{ position: 'absolute', inset: 0, zIndex: 60, background: '#0b0720f5', pointerEvents: 'auto' }}>
          <div className="animate-pop-in w-full max-w-xs rounded-2xl border-4 border-black bg-[#2b1d5c] p-5 text-center shadow-[0_8px_0_#000]">
            <p className="font-pixel text-base text-[#ffd23f] text-outline">¿ABANDONAR?</p>
            <p className="mt-3 text-sm text-white/80">Salir a mitad de la partida cuenta como derrota.</p>
            <div className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-[#1b0b3a] p-3 font-pixel text-2xl text-[#ff6b81]">
              <PixelCoin className="h-7 w-7" />−{Math.min(20, coins)}
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <button type="button" onClick={leave} className="pixel-btn pointer-events-auto relative z-10 rounded-xl border-[3px] border-black bg-[#d6283f] py-3 font-pixel text-[11px] font-bold !text-white" style={{ background: '#d6283f', color: '#fff', zIndex: 10 }}>SALIR</button>
              <button type="button" onClick={() => { G.confirm = false; force() }} className="pixel-btn pointer-events-auto relative z-10 rounded-xl border-[3px] border-black bg-[#80ed99] py-3 font-pixel text-[11px] font-bold !text-black" style={{ background: '#80ed99', color: '#000', zIndex: 10 }}>SEGUIR</button>
            </div>
          </div>
        </div>
      )}

      {/* Fin de la partida */}
      {G.phase === 'over' && (
        <div className="pointer-events-auto absolute inset-0 z-50 flex items-center justify-center bg-[#0b0720f5] p-6" style={{ position: 'absolute', inset: 0, zIndex: 50, background: '#0b0720f5', pointerEvents: 'auto' }}>
          {G.result === 'win' && <CoinRain />}
          <div className="animate-pop-in relative z-10 w-full max-w-xs rounded-2xl border-4 border-black bg-[#2b1d5c] p-5 text-center shadow-[0_8px_0_#000]">
            <p className={`font-pixel text-lg text-outline ${G.result === 'win' ? 'text-[#80ed99]' : 'text-[#ff5ca8]'}`}>{G.result === 'win' ? '¡GANASTE!' : 'PERDISTE'}</p>
            <p className="mt-3 text-sm text-white/80">{G.result === 'win' ? 'Empapaste al Gato Crupier.' : 'El Gato te dejó empapado.'}</p>
            <div className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-[#1b0b3a] p-3 font-pixel text-2xl" style={{ color: G.result === 'win' ? '#ffd23f' : '#ff6b81' }}>
              <PixelCoin className="h-7 w-7" />
              {G.result === 'win' ? `+${G.reward}` : `−${G.reward}`}
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <button type="button" onClick={onExit} className="pixel-btn pointer-events-auto relative z-10 rounded-xl border-[3px] border-black bg-[#d6283f] py-3 font-pixel text-[11px] font-bold !text-white" style={{ background: '#d6283f', color: '#fff', zIndex: 10 }}>MENÚ</button>
              <button type="button" onClick={begin} className="pixel-btn pointer-events-auto relative z-10 rounded-xl border-[3px] border-black bg-[#80ed99] py-3 font-pixel text-[11px] font-bold !text-black" style={{ background: '#80ed99', color: '#000', zIndex: 10 }}>REVANCHA</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
