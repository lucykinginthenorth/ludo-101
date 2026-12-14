import { useRef, useState } from 'react'
import { GAMES } from '../games.js'
import { useCoins } from '../store.jsx'
import CoinPill from './CoinPill.jsx'
import { RPS } from '../lib/rpsArt.js'
import { GUN } from '../lib/gunArt.js'
import { SPRITES } from '../lib/symbols.jsx'
import { isMuted, setMuted, sfx } from '../lib/sfx.js'

const SLOT = 112 // ancho de icono (96) + separación (16)
const BLUE = '#1f6fe5'
const INK = '#4a4a4a'

/* ---------- Portadas pixel / geométricas ---------- */
const px = { shapeRendering: 'crispEdges' }
const pixImg = { imageRendering: 'pixelated' }

function CoverPoker() {
  return (
    <svg viewBox="0 0 32 32" className="h-full w-full" style={px}>
      <rect width="32" height="32" fill="#2e9d62" />
      {/* carta estrella */}
      <g transform="rotate(-14 11 17)">
        <rect x="3" y="7" width="15" height="21" fill="#fff" stroke="#3a3a3a" strokeWidth="1" />
        <polygon points="10.5,10 12.2,14.4 17,14.6 13.2,17.5 14.6,22 10.5,19.4 6.4,22 7.8,17.5 4,14.6 8.8,14.4" fill="#4361ee" />
      </g>
      {/* carta corona */}
      <g transform="rotate(12 21 16)">
        <rect x="14" y="5" width="15" height="21" fill="#fff" stroke="#3a3a3a" strokeWidth="1" />
        <polygon points="16.5,19 15.5,11 19,14 21.5,9.5 24,14 27.5,11 26.5,19" fill="#ffc93c" stroke="#b8860b" strokeWidth=".8" />
        <rect x="16.5" y="19" width="10" height="2" fill="#a66cff" />
      </g>
    </svg>
  )
}


function CoverRps() {
  return (
    <div className="relative h-full w-full bg-[#2e9d62]" style={{ backgroundImage: 'radial-gradient(#00000018 1px, transparent 1.5px)', backgroundSize: '5px 5px' }}>
      <img src={RPS[0]} alt="" className="absolute top-[8%] left-[6%] h-[46%] w-[46%]" style={pixImg} />
      <img src={RPS[1]} alt="" className="absolute top-[8%] right-[6%] h-[46%] w-[46%]" style={pixImg} />
      <img src={RPS[2]} alt="" className="absolute bottom-[4%] left-1/2 h-[48%] w-[48%] -translate-x-1/2" style={pixImg} />
    </div>
  )
}

function CoverRoulette() {
  const n = 15
  const wedges = Array.from({ length: n }, (_, i) => {
    const a0 = ((i - 0.5) / n) * Math.PI * 2 - Math.PI / 2
    const a1 = ((i + 0.5) / n) * Math.PI * 2 - Math.PI / 2
    const col = i === 0 ? '#20d67a' : i % 2 ? '#ff7a1c' : '#2346b8'
    return <path key={i} d={`M16 17 L${16 + 13 * Math.cos(a0)} ${17 + 13 * Math.sin(a0)} A13 13 0 0 1 ${16 + 13 * Math.cos(a1)} ${17 + 13 * Math.sin(a1)} Z`} fill={col} />
  })
  return (
    <svg viewBox="0 0 32 32" className="h-full w-full">
      <rect width="32" height="32" fill="#1a0d4b" />
      <circle cx="16" cy="17" r="14.5" fill="#ffd23f" />
      {wedges}
      <circle cx="16" cy="17" r="5" fill="#1a1030" />
      <circle cx="16" cy="17" r="3.4" fill="#ffd23f" />
      <polygon points="13,1 19,1 16,6" fill="#fff" stroke="#1a1030" strokeWidth="1" />
    </svg>
  )
}

function CoverSlots() {
  return (
    <div className="relative h-full w-full bg-[#5b45d6]" style={{ backgroundImage: 'linear-gradient(90deg,#9a7dff,#5b45d6 50%,#3a2a9a)' }}>
      <div className="absolute inset-x-[10%] top-[8%] h-[14%] border-2 border-black bg-[#ffd23f]" />
      <div className="absolute inset-x-[10%] top-[26%] flex h-[40%] gap-[4%] border-2 border-black bg-[#0b0b12] p-[3%]">
        {[0, 1, 2].map((i) => (
          <div key={i} className="grid flex-1 place-items-center bg-[#DFF2FE]">
            <img src={SPRITES[5]} alt="" className="h-[90%] w-[90%]" style={pixImg} />
          </div>
        ))}
      </div>
      <div className="absolute inset-x-[10%] top-[26%] h-[40%] border-y-0 bg-transparent"><span className="absolute inset-x-0 top-1/2 h-[2px] bg-[#ff3d5a]" /></div>
      <div className="absolute right-[3%] top-[30%] h-[28%] w-[3%] bg-[#c9d0e0]" />
      <div className="absolute right-[1%] top-[22%] h-[10%] w-[8%] rounded-full bg-[#ff3d5a]" />
      <div className="absolute inset-x-[10%] bottom-[8%] h-[16%] bg-[#3a2a9a]" />
      <div className="absolute bottom-[12%] left-1/2 h-[8%] w-[30%] -translate-x-1/2 bg-[#ffd23f]" />
    </div>
  )
}

function Cover21() {
  const face = { background: 'linear-gradient(160deg,#f4fbff,#DFF2FE 55%,#c6e4f7)' }
  return (
    <div className="relative h-full w-full bg-[#1f8f4e]" style={{ backgroundImage: 'radial-gradient(#00000018 1px, transparent 1.5px)', backgroundSize: '5px 5px' }}>
      <div className="absolute top-[12%] left-[8%] grid aspect-[5/7] w-[46%] -rotate-12 place-items-center rounded-[5px] border-2 border-black" style={face}>
        <img src={SPRITES[5]} alt="" className="h-[72%] w-[80%]" style={pixImg} />
      </div>
      <div className="absolute top-[8%] right-[8%] grid aspect-[5/7] w-[46%] rotate-[10deg] place-items-center rounded-[5px] border-2 border-black font-pixel text-[17px] font-bold text-[#1a1030]" style={face}>10</div>
      <span className="absolute bottom-[4%] left-1/2 -translate-x-1/2 rounded-[3px] border-2 border-black bg-[#ffd23f] px-1.5 font-pixel text-[11px] leading-[15px] font-bold text-black">21</span>
    </div>
  )
}

function CoverWitch() {
  const R = [
    [0,0,32,32,'#1a1030'],
    [14,3,4,2,'#7b2cbf'],[13,5,6,2,'#7b2cbf'],[12,7,7,2,'#9d4edd'],[11,9,9,2,'#7b2cbf'],[10,11,11,2,'#7b2cbf'],
    [9,13,13,2,'#7b2cbf'],[8,15,15,2,'#7b2cbf'],[8,17,15,2,'#ffd23f'],[8,19,15,2,'#5a189a'],
    [3,21,25,4,'#3c096c'],[3,21,25,2,'#5a189a'],
    [11,27,2,2,'#ffe66d'],[19,27,2,2,'#ffe66d'],
    [25,5,2,2,'#fff3a0'],[4,8,2,2,'#fff3a0'],[27,15,2,2,'#fff3a0'],[5,16,2,2,'#fff3a0'],
  ]
  return (
    <svg viewBox="0 0 32 32" className="h-full w-full" style={px} shapeRendering="crispEdges">
      {R.map(([x,y,w,h,c],i)=><rect key={i} x={x} y={y} width={w} height={h} fill={c} />)}
    </svg>
  )
}

function CoverWatergun() {
  return (
    <div className="relative h-full w-full overflow-hidden bg-[#4cc9f0]" style={{ backgroundImage: 'radial-gradient(#ffffff55 1px, transparent 1.5px)', backgroundSize: '6px 6px' }}>
      <img src={GUN} alt="" className="absolute top-1/2 left-1/2 w-[92%] -translate-x-1/2 -translate-y-1/2 -rotate-12" style={pixImg} />
      <span className="absolute top-[18%] right-[8%] h-1.5 w-1.5 bg-white" /><span className="absolute top-[34%] right-[3%] h-1 w-1 bg-white" /><span className="absolute top-[8%] right-[22%] h-1 w-1 bg-white" />
    </div>
  )
}

const COVERS = {
  poker: CoverPoker, ppt: CoverRps, ruleta: CoverRoulette,
  slots: CoverSlots, blackjack: Cover21, brujita: CoverWitch, watergun: CoverWatergun,
}

function Lock() {
  return (
    <span className="pointer-events-none absolute inset-0 grid place-items-center bg-[#1a1030]/30">
      <svg viewBox="0 0 16 18" className="h-9 w-8" style={px} aria-hidden="true">
        <rect x="4" y="1" width="8" height="2" fill="#1a1030" /><rect x="3" y="2" width="2" height="7" fill="#1a1030" /><rect x="11" y="2" width="2" height="7" fill="#1a1030" />
        <rect x="4" y="2" width="1" height="6" fill="#d6dcec" /><rect x="11" y="2" width="1" height="6" fill="#d6dcec" /><rect x="5" y="1" width="6" height="1" fill="#d6dcec" />
        <rect x="1" y="8" width="14" height="10" fill="#1a1030" />
        <rect x="2" y="9" width="12" height="8" fill="#ffd23f" /><rect x="2" y="9" width="12" height="2" fill="#fff3a0" />
        <rect x="7" y="12" width="2" height="3" fill="#1a1030" />
      </svg>
    </span>
  )
}

/* ---------- Menú ---------- */
export default function Menu({ onPlay, initial = 0 }) {
  const [sel, setSel] = useState(initial)
  const [muted, setMute] = useState(isMuted)
  const { best } = useCoins()
  const drag = useRef(null)
  const moved = useRef(false)
  const game = GAMES[sel]
  const N = GAMES.length
  const go = (i) => {
    const n = Math.max(0, Math.min(N - 1, i))
    if (n !== sel) sfx.tick()
    setSel(n)
  }
  const play = (i) => {
    if (GAMES[i].locked) { sfx.lose(); return }
    sfx.click()
    onPlay(GAMES[i].id, i)
  }

  const onDown = (e) => { drag.current = e.clientX; moved.current = false }
  const onUp = (e) => {
    if (drag.current == null) return
    const dx = e.clientX - drag.current
    drag.current = null
    if (Math.abs(dx) > 40) { moved.current = true; go(sel + (dx < 0 ? 1 : -1)) }
  }
  const tap = (i) => {
    if (moved.current) return
    if (i === sel) play(i)
    else go(i)
  }
  const toggleMute = () => { setMuted(!muted); setMute(!muted); if (muted) sfx.click() }

  // Indicador inferior: N casillas con separación de 6px dentro de un riel con 6px de margen
  const col = `((100% - 12px - ${6 * (N - 1)}px) / ${N})`

  return (
    <div
      className="relative flex min-h-0 flex-1 flex-col"
      style={{
        color: INK,
        backgroundColor: '#f1f1f1',
        backgroundImage: 'repeating-linear-gradient(to bottom, #e6e6e6 0 1px, transparent 1px 4px)',
      }}
    >
      {/* Marca + monedas globales */}
      <div className="flex shrink-0 items-center justify-between gap-2 px-4 pt-3">
        <div className="leading-none">
          <p className="font-pixel text-[20px] font-bold tracking-wide text-[#1f6fe5]" style={{ textShadow: '2px 2px 0 #0e3f8f33' }}>
            LUDO<span className="text-[#ff5ca8]">101</span>
          </p>
          <p className="mt-1 font-pixel text-[8px] tracking-wider text-[#8a8a8a]">LUDOPATÍA PARA DUMMIES</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={toggleMute}
            aria-label={muted ? 'Activar sonido' : 'Silenciar'}
            className="grid h-8 w-8 place-items-center rounded-md bg-[#eaeaea] shadow-[0_3px_0_#a8a8a8] active:translate-y-0.5"
          >
            <svg viewBox="0 0 16 16" className="h-4 w-4" style={px} aria-hidden="true">
              <rect x="1" y="5" width="3" height="6" fill={BLUE} /><polygon points="4,5 9,1 9,15 4,11" fill={BLUE} />
              {muted ? (
                <><rect x="11" y="5" width="1" height="1" fill="#ff3d5a" /><rect x="12" y="6" width="1" height="1" fill="#ff3d5a" /><rect x="13" y="7" width="1" height="1" fill="#ff3d5a" /><rect x="14" y="8" width="1" height="1" fill="#ff3d5a" /><rect x="14" y="5" width="1" height="1" fill="#ff3d5a" /><rect x="13" y="6" width="1" height="1" fill="#ff3d5a" /><rect x="12" y="8" width="1" height="1" fill="#ff3d5a" /><rect x="11" y="9" width="1" height="1" fill="#ff3d5a" /><rect x="14" y="9" width="1" height="1" fill="#ff3d5a" /><rect x="11" y="4" width="1" height="1" fill="#ff3d5a" /></>
              ) : (
                <><rect x="11" y="6" width="1" height="4" fill={BLUE} /><rect x="13" y="4" width="1" height="8" fill={BLUE} /></>
              )}
            </svg>
          </button>
          <CoinPill />
        </div>
      </div>

      {/* Globo de título */}
      <div className="flex min-h-0 flex-[1.3] flex-col px-4 pt-3">
        <div
          key={game.id}
          className="animate-pop-in flex flex-1 flex-col items-center justify-center rounded-xl border-[3px] border-[#9a9a9a] bg-white px-5 py-4 text-center"
        >
          <h2 className="text-[26px] leading-tight font-semibold text-[#3d3d3d]">{game.name}</h2>
          {game.locked ? (
            <p className="animate-blink mt-2 font-pixel text-[11px] tracking-wider text-[#ff5ca8]">PRÓXIMAMENTE</p>
          ) : (
            <p className="mt-2 font-pixel text-[11px] tracking-wider text-[#8a8a8a]">
              {game.record}: <span className="text-[#1f6fe5]">{best[game.id] || 0}</span>
            </p>
          )}
          <p className="mt-3 max-w-[18rem] text-[15px] leading-snug text-[#5a5a5a]">{game.desc}</p>
        </div>
        {/* Flecha del globo */}
        <div className="-mt-[3px] flex justify-center">
          <svg width="30" height="16" viewBox="0 0 30 16" aria-hidden="true">
            <polygon points="0,0 30,0 15,15" fill="#fff" />
            <polyline points="0,0 15,15 30,0" fill="none" stroke="#9a9a9a" strokeWidth="3" strokeLinejoin="miter" />
            <rect x="1.5" y="-1" width="27" height="4" fill="#fff" />
          </svg>
        </div>
      </div>

      {/* Carrusel */}
      <div
        className="relative h-[178px] shrink-0 touch-pan-y overflow-hidden"
        onPointerDown={onDown}
        onPointerUp={onUp}
        onPointerCancel={() => (drag.current = null)}
      >
        <div
          className="absolute top-3 left-1/2 flex gap-4 transition-transform duration-300 ease-out"
          style={{ transform: `translateX(${-(sel + 0.5) * SLOT + 8}px)` }}
        >
          {GAMES.map((g, i) => {
            const Cover = COVERS[g.id]
            const active = i === sel
            return (
              <div key={g.id} className="relative flex w-24 flex-col items-center">
                <button
                  onClick={() => tap(i)}
                  aria-label={g.locked ? `${g.name} (próximamente)` : active ? `Jugar ${g.name}` : g.name}
                  className={`relative block h-24 w-24 rounded-xl border-2 p-2 transition-transform duration-300 ${
                    active
                      ? g.locked
                        ? 'scale-[1.12] border-[#8a8a8a] bg-[#9a9a9a] shadow-[0_5px_0_#5a5a5a]'
                        : 'scale-[1.12] border-[#1f6fe5] bg-[#1f6fe5] shadow-[0_5px_0_#0e3f8f]'
                      : 'border-[#b4b4b4] bg-white opacity-95 shadow-[0_5px_0_#b4b4b4]'
                  }`}
                >
                  <span
                    className={`relative block h-full w-full overflow-hidden rounded-md border-2 ${
                      active ? 'border-white' : 'border-[#d2d2d2]'
                    }`}
                    style={g.locked ? { filter: 'grayscale(0.85) brightness(0.9)' } : undefined}
                  >
                    <Cover />
                    {g.locked && <Lock />}
                  </span>
                </button>
                {active && (
                  <button
                    onClick={() => play(i)}
                    disabled={g.locked}
                    className={`animate-pop-in absolute top-[104px] z-10 w-[104px] rounded-b-lg border-2 border-t-0 py-1 font-pixel font-bold text-white active:translate-y-0.5 ${
                      g.locked
                        ? 'border-[#5a5a5a] bg-[#8a8a8a] text-[9px] tracking-wide shadow-[0_4px_0_#5a5a5a]'
                        : 'border-[#0e3f8f] bg-[#1f6fe5] text-[13px] tracking-widest shadow-[0_4px_0_#0e3f8f]'
                    }`}
                  >
                    {g.locked ? 'PRÓXIMAMENTE' : 'JUGAR'}
                  </button>
                )}
              </div>
            )
          })}
        </div>
      </div>

      <div className="flex-1" />

      {/* Barra inferior de navegación */}
      <div className="flex shrink-0 items-center gap-2 border-t-2 border-[#a8a8a8] bg-[#d6d6d6] px-2 py-3">
        <button
          onClick={() => go(sel - 1)}
          disabled={sel === 0}
          aria-label="Anterior"
          className="grid h-11 w-9 place-items-center rounded-md bg-[#eaeaea] shadow-[0_3px_0_#a8a8a8] disabled:opacity-40"
        >
          <svg width="16" height="20" viewBox="0 0 16 20"><polygon points="14,2 3,10 14,18" fill={BLUE} /></svg>
        </button>

        <div className="relative flex h-9 flex-1 items-center rounded-md border-2 border-[#a8a8a8] bg-[#f4f4f4] px-1.5">
          <div className="grid w-full gap-1.5" style={{ gridTemplateColumns: `repeat(${N}, minmax(0, 1fr))` }}>
            {GAMES.map((g, i) => (
              <button
                key={g.id}
                onClick={() => go(i)}
                aria-label={g.name}
                className={`h-4 rounded-sm ${g.locked ? 'bg-[#dcdcdc]' : 'bg-[#bdbdbd]'}`}
              />
            ))}
          </div>
          {/* Indicador deslizante */}
          <div
            className="pointer-events-none absolute top-[3px] bottom-[3px] rounded-sm border-[3px] transition-[left] duration-300 ease-out"
            style={{
              borderColor: BLUE,
              background: '#ffffffaa',
              width: `calc(${col} + 6px)`,
              left: `calc(6px - 3px + ${sel} * (${col} + 6px))`,
            }}
          />
        </div>

        <button
          onClick={() => go(sel + 1)}
          disabled={sel === N - 1}
          aria-label="Siguiente"
          className="grid h-11 w-9 place-items-center rounded-md bg-[#eaeaea] shadow-[0_3px_0_#a8a8a8] disabled:opacity-40"
        >
          <svg width="16" height="20" viewBox="0 0 16 20"><polygon points="2,2 13,10 2,18" fill={BLUE} /></svg>
        </button>
      </div>
    </div>
  )
}
