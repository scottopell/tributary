// One small vocabulary of signs, shared by the town card, the town bars on the map and the Advisors book.
// Each sign is a 16 by 16 filled shape, a colour and a word. Add a line here and it can be shown anywhere.
export const SIGNS = {
  grain: { word: 'Grain', color: '#e9c046', d: 'M8 1c1.6 1.4 1.6 3.4 0 4.8C6.4 4.4 6.4 2.4 8 1z M4.2 5.2c2 .2 3.2 1.6 3.3 3.7-2-.2-3.2-1.6-3.3-3.7z M11.8 5.2c-2 .2-3.2 1.6-3.3 3.7 2-.2 3.2-1.6 3.3-3.7z M4.2 9.4c2 .2 3.2 1.6 3.3 3.7-2-.2-3.2-1.6-3.3-3.7z M11.8 9.4c-2 .2-3.2 1.6-3.3 3.7 2-.2 3.2-1.6 3.3-3.7z M7.5 8h1v7h-1z' },
  timber: { word: 'Timber', color: '#7fc35a', d: 'M8 1l4 5h-2l3 4H9v5H7v-5H3l3-4H4z' },
  fish: { word: 'Fish', color: '#5aa7e0', d: 'M1 8c2-3 5-4 8-3 1.2.4 2.2 1.2 3 2l3-2.5v7L12 9c-.8.8-1.8 1.6-3 2-3 1-6 0-8-3z' },
  stone: { word: 'Stone', color: '#c3bcae', d: 'M2 12l1.5-6L8 3l5 2.5 1.5 6.5-4 2H5z' },
  salt: { word: 'Salt', color: '#f2efe6', d: 'M8 1.5l5.5 6.5L8 14.5 2.5 8z' },
  grow: { word: 'Growing', color: '#7fc35a', d: 'M8 3l5.5 9h-11z' },
  hold: { word: 'Steady', color: '#c9b98c', d: 'M3 7h10v2.4H3z' },
  shrink: { word: 'Shrinking', color: '#e0563f', d: 'M8 13L2.5 4h11z' },
  flood: { word: 'Flooded', color: '#5aa7e0', d: 'M1 6c2-2 3-2 5 0s3 2 5 0 3-2 4 0v2.2c-1-2-2-2-4 0s-3 2-5 0-3-2-5 0z M1 11c2-2 3-2 5 0s3 2 5 0 3-2 4 0v2.2c-1-2-2-2-4 0s-3 2-5 0-3-2-5 0z' },
  wolf: { word: 'Wolves', color: '#d9cda6', d: 'M2 1.5l3.6 3h4.8l3.6-3-.7 7L8 14.5 2.7 8.5z' },
  link: { word: 'Joined', color: '#c9b98c', d: 'M1.5 5.5h5v5h-5z M9.5 5.5h5v5h-5z M6.5 7.3h3v1.4h-3z' },
};
export const BAD = '#e0563f', DIM = '#a89a74';
const NS = 'http://www.w3.org/2000/svg';
export function icon(id) { const s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path'); s.setAttribute('viewBox', '0 0 16 16'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', SIGNS[id].d); s.append(p); return s; }
// A chip is a sign with a short reading beside it: "fish 5/5". state: full | want | starve | plain
export function chip(id, text, state = 'plain') { const c = document.createElement('span'); c.className = 'chip ' + state; c.style.setProperty('--c', state === 'starve' ? BAD : state === 'want' ? DIM : SIGNS[id].color); c.title = SIGNS[id].word; c.append(icon(id)); if (text != null) c.append(String(text)); return c; }
const paths = {};
// The same sign on a canvas, centred at x, y and `size` pixels across.
export function stamp(g, id, x, y, size, color) { const p = paths[id] ??= new Path2D(SIGNS[id].d), k = size / 16; g.save(); g.translate(x - size / 2, y - size / 2); g.scale(k, k); g.fillStyle = color || SIGNS[id].color; g.fill(p); g.restore(); }
