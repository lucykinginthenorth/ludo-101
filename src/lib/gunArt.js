import { canvas, ellipse, line, outline, poly, px, pxs, rect, toURI } from './pixelEngine.js'

const BLUE = ['#d8f6ff', '#7fd4ff', '#3b9ee8', '#1f5fa8']
const PINK = ['#ffc2d8', '#ff5ca8', '#c4307a', '#7d1a4e']
const YEL = ['#fff3a0', '#ffd23f', '#e8a500', '#a86e00']
const STEEL = ['#ffffff', '#d6dcec', '#9aa4c0', '#6a7392']

/* Pistola de agua retro (44x26), el cañón apunta a la derecha */
function gun() {
  const c = canvas(44, 26)
  ellipse(c, 17, 6, 9, 4.6, BLUE) // tanque
  rect(c, 10, 6, 14, 3, ['#3b9ee8', '#1f5fa8'])
  pxs(c, [[11, 3], [12, 3], [13, 3]], '#ffffff')
  poly(c, [[5, 10], [31, 10], [35, 12], [35, 17], [12, 17], [5, 17]], PINK) // cuerpo
  rect(c, 34, 11, 8, 5, YEL, 'h') // boquilla
  rect(c, 41, 12, 2, 3, ['#1a1030'])
  poly(c, [[7, 17], [15, 17], [13, 25], [5, 25]], ['#ff9ec4', '#c4307a', '#7d1a4e']) // empuñadura
  rect(c, 19, 17, 9, 3, YEL) // bomba
  pxs(c, [[16, 18], [16, 19], [17, 20]], '#7d1a4e') // gatillo
  pxs(c, [[8, 11], [9, 11], [10, 11], [8, 12]], '#ffffff')
  outline(c)
  return c
}

/* Gota de vida (llena / vacía) 9x12 */
function drop(full) {
  const c = canvas(9, 12)
  const t = full ? BLUE : ['#7a7a96', '#4a4a64', '#33334a']
  poly(c, [[4.5, 0.5], [7.8, 6], [1.2, 6]], t)
  ellipse(c, 4.5, 8, 3.6, 3.6, t)
  if (full) pxs(c, [[3, 7], [3, 8], [4, 6]], '#ffffff')
  outline(c)
  return c
}

const hole = (c, cx, cy, r) => {
  for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 < r * r) c.g[y][x] = null
}

/* Objetos 16x16 */
function lupa() {
  const c = canvas(16, 16)
  ellipse(c, 6.5, 6.5, 5.8, 5.8, YEL)
  ellipse(c, 6.5, 6.5, 4.2, 4.2, ['#d8f6ff', '#9be0ff', '#5fb4f0'])
  pxs(c, [[4, 4], [5, 3], [3, 5]], '#ffffff')
  poly(c, [[10, 10], [12, 9], [15, 13], [13, 15]], ['#c98f45', '#7a4a21', '#4f2f14'])
  outline(c)
  return c
}

function turbo() {
  const c = canvas(16, 16)
  poly(c, [[3, 5], [9, 5], [14.5, 1.5], [14.5, 14.5], [9, 11], [3, 11]], ['#ffc470', '#ff9f1c', '#d9680f', '#a8480a'])
  rect(c, 1, 4, 3, 8, ['#9aa4c0', '#6a7392', '#3a4060'])
  pxs(c, [[8, 6], [7, 7], [8, 7], [7, 8], [8, 8], [6, 10], [7, 9]], '#fff3a0')
  pxs(c, [[10, 5], [11, 4]], '#ffe9c8')
  outline(c)
  return c
}

function soda() {
  const c = canvas(16, 16)
  rect(c, 4, 3, 8, 12, ['#ff8a9a', '#e63a4a', '#b01e3a', '#7d1230'], 'h')
  rect(c, 4, 7, 8, 3, ['#ffffff', '#dfe6f8'])
  ellipse(c, 8, 3, 4, 1.3, ['#eef2fb', '#9aa6c8'])
  pxs(c, [[6, 8], [7, 8], [8, 8]], '#e63a4a')
  line(c, 9, 2, 12, 0, '#ffd23f')
  line(c, 12, 0, 14, 0, '#ffd23f')
  outline(c)
  return c
}

function cuffs() {
  const c = canvas(16, 16)
  ellipse(c, 4, 10, 3.8, 3.8, STEEL)
  ellipse(c, 12, 10, 3.8, 3.8, STEEL)
  hole(c, 4, 10, 1.6)
  hole(c, 12, 10, 1.6)
  rect(c, 3, 4, 3, 3, STEEL)
  rect(c, 11, 4, 3, 3, STEEL)
  pxs(c, [[6, 5], [7, 5], [8, 5], [9, 5], [10, 5]], '#6a7392')
  px(c, 4, 4, '#fff3a0')
  outline(c)
  return c
}

export const GUN = toURI(gun())
export const DROP = { full: toURI(drop(true)), empty: toURI(drop(false)) }
export const ITEM = { lupa: toURI(lupa()), turbo: toURI(turbo()), soda: toURI(soda()), cuff: toURI(cuffs()) }
