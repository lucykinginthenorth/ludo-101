import { useEffect, useState } from 'react'
import { ART } from '../lib/dealerArt.js'

/* ---------- Gato Crupier compartido por los juegos de mesa ----------
   mood: 'idle' | 'confident' (gana el gato) | 'nervous' (gota de sudor, le estás ganando) | 'wet' (empapado y molesto)
   throwKey: al cambiar, ambas manos lanzan cartas (póker)
   slamKey:  al cambiar, la mano derecha golpea la mesa 3 veces (piedra, papel o tijera) */
const layer = 'pointer-events-none absolute inset-0 h-full w-full'
const pix = { imageRendering: 'pixelated' }

/** El gato parpadea cada cierto tiempo. */
export function useBlink() {
  const [blink, setBlink] = useState(false)
  useEffect(() => {
    let t
    let t2
    const loop = () => {
      t = setTimeout(() => {
        setBlink(true)
        t2 = setTimeout(() => setBlink(false), 140)
        loop()
      }, 2200 + Math.random() * 2800)
    }
    loop()
    return () => { clearTimeout(t); clearTimeout(t2) }
  }, [])
  return blink
}

/* compact: para franjas bajas; escala la escena por altura para que se vea la cabeza completa */
export default function DealerScene({ mood = 'idle', blink = false, throwKey = 0, slamKey = 0, cards = true, compact = false, children }) {
  const wet = mood === 'wet'
  const eyes = wet ? ART.eyes.closed : mood === 'confident' ? ART.eyes.happy : mood === 'nervous' ? ART.eyes.wide : blink ? ART.eyes.closed : ART.eyes.open
  const mouth = wet ? ART.mouth.nervous : mood === 'confident' ? ART.mouth.smile : mood === 'nervous' ? ART.mouth.nervous : ART.mouth.neutral
  const rightAnim = slamKey ? 'animate-slam' : throwKey ? 'animate-throw-r' : ''
  return (
    <div className="absolute inset-0 overflow-hidden bg-[#0b0628]">
      {compact && (
        <img src={ART.bg} alt="" draggable={false} className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-70 blur-[2px]" style={pix} />
      )}
      <div
        key={slamKey ? `s${slamKey}` : 'scene'}
        className={`absolute left-1/2 aspect-[120/112] -translate-x-1/2 ${compact ? 'top-[-15%] h-[118%]' : 'bottom-0 w-full'} ${slamKey ? 'animate-table-shake' : ''}`}
      >
        <img src={ART.bg} alt="" draggable={false} className={layer} style={pix} />
        <div className={`${layer} animate-breathe`}>
          <img src={ART.body} alt="" draggable={false} className={layer} style={pix} />
        </div>
        <img src={ART.table} alt="" draggable={false} className={layer} style={pix} />

        {/* manos enguantadas */}
        <div key={`r${throwKey}-${slamKey}`} className={`${layer} ${rightAnim}`}>
          <img src={ART.handR} alt="" draggable={false} className={layer} style={pix} />
        </div>
        <div key={`l${throwKey}`} className={`${layer} ${throwKey && !slamKey ? 'animate-throw-l' : ''}`}>
          <img src={ART.handL} alt="" draggable={false} className={layer} style={pix} />
        </div>

        {/* cabeza con expresiones */}
        <div className={`${layer} animate-bob`}>
          <img src={ART.head} alt="" draggable={false} className={layer} style={pix} />
          <img src={eyes} alt="" draggable={false} className={layer} style={pix} />
          <img src={mouth} alt="" draggable={false} className={layer} style={pix} />
          {wet && <img src={ART.wet} alt="" draggable={false} className={layer} style={pix} />}
          {mood === 'nervous' && <img src={ART.sweat} alt="" draggable={false} className={`${layer} animate-sweat`} style={pix} />}
        </div>

        {/* cartas voladoras */}
        {cards && throwKey > 0 &&
          [0, 1, 2, 3].map((i) => (
            <span
              key={`${throwKey}-${i}`}
              className="animate-cardfly pointer-events-none absolute z-10 block aspect-[5/7] w-[5%] rounded-[2px] border border-black"
              style={{
                left: i % 2 ? '30%' : '64%',
                top: '80%',
                background: 'repeating-linear-gradient(45deg,#d6283f 0 2px,#a81d31 2px 4px)',
                animationDelay: `${i * 90}ms`,
                '--fx': `${(i % 2 ? 1 : -1) * (20 + i * 10)}px`,
                '--fr': `${(i % 2 ? 1 : -1) * 160}deg`,
              }}
            />
          ))}
        {children}
      </div>
    </div>
  )
}
