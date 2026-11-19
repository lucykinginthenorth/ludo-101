import { canvas, ellipse, line, outline, poly, px, pxs, rect, toURI } from './pixelEngine.js'

/* Sprites 16x16 de Piedra, Papel y Tijera, mismo estilo sombreado que los del póker. */
const S = 16

function rock() {
  const c = canvas(S, S)
  const t = ['#d6d9e6', '#a3a8bd', '#6f7590', '#4a4f66']
  poly(c, [[2, 12], [2.5, 7], [5, 3.6], [9.5, 2.6], [13, 5], [14.2, 9.5], [13, 13.4], [7, 14.2], [3.4, 13.8]], t)
  // grietas y brillos
  pxs(c, [[8, 6], [9, 7], [9, 8], [10, 9], [6, 10], [5, 11]], '#4a4f66')
  pxs(c, [[5, 5], [6, 4], [4, 6], [7, 4]], '#f2f4ff')
  pxs(c, [[11, 11], [12, 10]], '#4a4f66')
  outline(c)
  return c
}

function paper() {
  const c = canvas(S, S)
  poly(c, [[3, 1.5], [10.5, 1.5], [13.5, 4.5], [13.5, 14.5], [3, 14.5]], ['#ffffff', '#f4f6ff', '#d7dcf0', '#b8c0de'], 0.7)
  // esquina doblada
  poly(c, [[10.5, 1.5], [13.5, 4.5], [10.5, 4.5]], ['#c9d0ea', '#aab3d6'])
  // renglones
  for (const y of [6, 8, 10, 12]) for (let x = 5; x < (y === 12 ? 9 : 12); x++) px(c, x, y, '#8fb4ff')
  px(c, 4, 6, '#ff7a9a')
  outline(c)
  return c
}

function scissors() {
  const c = canvas(S, S)
  const steel = ['#ffffff', '#d6dcec', '#9aa4c0', '#6a7392']
  // hojas cruzadas
  poly(c, [[4.6, 9.6], [11.6, 1.2], [12.8, 2.2], [6.6, 10.8]], steel)
  poly(c, [[11.4, 9.6], [4.4, 1.2], [3.2, 2.2], [9.4, 10.8]], steel)
  // tornillo
  rect(c, 7, 7, 2, 2, ['#ffd23f', '#a86e00'])
  // mangos rojos
  const red = ['#ff9aa8', '#ff3d5a', '#c41e3a', '#7d1230']
  ellipse(c, 4.6, 12.4, 2.9, 2.6, red)
  ellipse(c, 11.4, 12.4, 2.9, 2.6, red)
  px(c, 4, 12, null); px(c, 5, 12, null); px(c, 4, 13, null); px(c, 5, 13, null)
  px(c, 11, 12, null); px(c, 12, 12, null); px(c, 11, 13, null); px(c, 12, 13, null)
  outline(c)
  line(c, 11, 2, 7, 7, '#ffffff')
  return c
}

/* Orden: 0 Piedra · 1 Papel · 2 Tijera (cada una vence a la anterior: (i+1)%3 vence a i) */
export const RPS = [rock(), paper(), scissors()].map(toURI)
export const RPS_NAMES = ['PIEDRA', 'PAPEL', 'TIJERA']
/** 1 = gana a, -1 = gana b, 0 = empate */
export const rpsResult = (a, b) => (a === b ? 0 : (a - b + 3) % 3 === 1 ? 1 : -1)
