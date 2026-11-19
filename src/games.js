/* Los 7 espacios del menú. `locked` = aún no disponible (PRÓXIMAMENTE). */
export const GAMES = [
  {
    id: 'poker',
    name: 'Póker Gato',
    record: 'MEJOR GANANCIA',
    desc: 'Apuesta monedas, cambia cartas una vez y vence al Gato Crupier con la mejor mano de figuras.',
  },
  {
    id: 'ppt',
    name: 'Piedra, Papel o Tijera',
    record: 'MEJOR COBRO',
    desc: 'Duelo contra el gato. Ronda rápida paga 2x; en racha el premio sube 2x → 4x → 8x… si pierdes, lo pierdes todo.',
  },
  {
    id: 'ruleta',
    name: 'Ruleta Ludo',
    record: 'MEJOR GANANCIA',
    desc: 'Apuesta a Gato (2x), Perro (2x) o a la Estrella Verde (14x) y deja que la ruleta decida.',
  },
  { id: 'slots', name: 'Slots', locked: true, desc: 'Tres rodillos, una palanca y el gato vigilando. Muy pronto.' },
  { id: 'veintiuno', name: '21', locked: true, desc: 'Pídele cartas al crupier sin pasarte de 21. Muy pronto.' },
  { id: 'brujita', name: 'La Brujita', locked: true, desc: 'Un juego de cartas con una bruja traicionera. Muy pronto.' },
  { id: 'watergun', name: 'Watergun Roulette', locked: true, desc: 'Seis recámaras, una de ellas con agua. ¿Quién se moja? Muy pronto.' },
]
