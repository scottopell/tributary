// People. You found towns and draw roads; whether anyone stays is up to the valley.
// All state is plain data in `s`, so it travels with every snapshot. No DOM; runs in Node.
export const FT = 100; // steps between updates
export const GOODS = ['grain', 'timber', 'fish', 'stone', 'salt']; // stone and salt come only by trade
const UNIT = { grain: 40, timber: 16, fish: 5 }; // how much land, wood or fish keeps one size of town
const BRIDGE = 3, REACH0 = 36, REACH1 = 14, WORK = 4, YARD = 6, MAXSIZE = 9, QUAY = 16; // QUAY: how far a neighbour's own landing reaches to boat water
const NAMES = ['Alder Ford', 'Mill Reach', 'Stonewater', 'Otter Bank', 'Greywillow', 'Kingsbar', 'Reedham', 'Larkmeadow', 'Highbank', 'Eelbridge', 'Ashcombe', 'Saltmarsh', 'Fennick', 'Marlow Bend', 'Cobble Hythe', 'Heronsgate',
  'Withy Holt', 'Brackwater', 'Plover Green', 'Tanners Wharf', 'Oxbow', 'Sedgeley', 'Corran', 'Loamstead', 'Drakes Landing', 'Mossford', 'Shingle End', 'Elverton', 'Hazel Weir', 'Quillby', 'Marrow Fen', 'Thornwade',
  'Lantern Quay', 'Pikehurst', 'Old Staithe', 'Wrenfield', 'Gravelly', 'Cress Bridge', 'Burdock', 'Teal Hollow'];
const blank = seed => ({ v: 1, r: seed | 0, towns: [], far: [], rc: [], rw: [], rb: [], id: 0, stage: 0 });
// The game opens up a step at a time. Each stage adds one thing to think about.
//   0 settle · 1 fish, roads · 2 grain, moving earth · 3 timber, planting · 4 a second town · 5 stone, boats · 6 salt · 7 the whole river
// A good first shows at the stage before the size that needs it, so there is one size in which to learn it.
const OFF = [2, 3, 0, 5, 6]; // grain for size 3, timber for 4, stone for 6, salt for 7
export const need = (tot, towns, g) => Math.max(0, tot - OFF[g] * towns);
export const active = stage => stage >= 6 ? [0, 1, 2, 3, 4] : stage >= 5 ? [0, 1, 2, 3] : stage >= 3 ? [0, 1, 2] : stage === 2 ? [0, 2] : [2];

export class Folk {
  constructor(sim) {
    this.sim = sim; this.s = blank(sim.seed ^ 0x1b873593); this.land = sim.scene !== 'rocks';
    this.map = new Int32Array(sim.N); this.work = new Uint8Array(sim.N); this.comp = new Int32Array(sim.N); this.queue = new Int32Array(sim.N); this.seen = new Uint8Array(sim.N); this.index();
  }
  // Fog: you know only what your people have seen. They arrive by river, so that is where it starts.
  start() {
    const { sim, seen } = this, { W, H, z } = sim; if (!this.land) { seen.fill(1); return; }
    seen.fill(0); const y = H >> 1; let x = W >> 1, low = 1e9; for (let i = 8; i < W - 8; i++) if (z[y * W + i] < low) { low = z[y * W + i]; x = i; }
    // Land the settlers on the nearest bank that stands clear of the river, so there is dry ground in sight to build on.
    const high = i => { for (let d = -2; d <= 2; d++) if (z[y * W + i + d] < low + 0.4) return false; return true; };
    let site = x; for (let d = 6; d < 26 && site === x; d++) for (const i of [x + d, x - d]) if (i > 10 && i < W - 10 && high(i)) { site = i; break; }
    this.reveal(site, y, 30); this.camp = [site, y];
    if (sim.p.reach && !this.s.far.length) this.neighbours();
  }
  // Two peoples were on the river before you: quarrymen in the hills, salt-boilers by the sea. Nobody runs them.
  // They do well when they are dry and joined to you, and each sends the one thing your towns cannot get at home.
  neighbours() {
    const { sim, s } = this, { W, H, z } = sim;
    // They know the river: each stands on the highest ground within reach of the water, on a mound of its own, with a quay.
    const bank = y0 => { let best = null; for (let y = y0 - 12; y <= y0 + 12; y += 3) { let rx = W >> 1, low = 1e9; for (let i = 8; i < W - 8; i++) if (z[y * W + i] < low) { low = z[y * W + i]; rx = i; }
      for (let x = 12; x < W - 12; x++) { const d = Math.abs(x - rx); if (d < 9 || d > 14) continue; let lo = 1e9; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) lo = Math.min(lo, z[(y + j) * W + x + i]); if (!best || lo - low > best.v) best = { v: lo - low, x, y }; } } return best; };
    s.far = [[H * 0.14 | 0, 3, 'Carrow Scar'], [H * 0.86 | 0, 4, 'Brinemouth']].map(([y0, good, name], k) => { const { x, y } = bank(y0); return { id: 100 + k, x, y, size: 2, g: 0, good, name, wet: 0, net: 0, met: 0 }; });
    for (const f of s.far) { this.mound(f, 0.7); this.reveal(f.x, f.y, 11); }
  }
  // A neighbour's mound is a planted bank, the same thing you can build: turf holds it, so the river goes round, not through.
  mound(f, amt) { const { sim } = this; sim.brush(f.x, f.y, 7, (i, w) => { sim.z[i] += amt * Math.min(1, w * 2.5); if (w > 0.12) { sim.bank[i] = 1; sim.veg[i] = Math.max(sim.veg[i], 0.9); sim.tree[i] *= 0.2; sim.reed[i] = 0; } }); }
  farAt(x, y, r = 4) { let b = null, bd = r; for (const t of this.s.far) { const d = Math.hypot(t.x - x, t.y - y); if (d < bd) { bd = d; b = t; } } return b; }
  // Every stretch of boat water within r cells, each with its nearest cell: Map(label -> cell). Reads the last survey.
  waters(x, y, r) { const { comp, sim } = this, { W, H } = sim, m = new Map(), best = new Map(); for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const X = x + i, Y = y + j; if (X < 1 || Y < 1 || X > W - 2 || Y > H - 2) continue; const c = comp[Y * W + X]; if (c <= 0) continue; const d = i * i + j * j; if (d > r * r + 1) continue; if (!(best.get(c) <= d)) { best.set(c, d); m.set(c, Y * W + X); } } return m; }
  reveal(x, y, r) { const { seen, sim } = this, { W, H } = sim, R = Math.ceil(r); for (let j = Math.max(0, y - R); j <= Math.min(H - 1, y + R); j++) for (let i = Math.max(0, x - R); i <= Math.min(W - 1, x + R); i++) if ((i - x) ** 2 + (j - y) ** 2 <= r * r) seen[j * W + i] = 1; }
  known(x, y) { const { W, H } = this.sim; x = Math.round(x); y = Math.round(y); return x >= 0 && y >= 0 && x < W && y < H && !!this.seen[y * W + x]; }
  rand() { const s = this.s; s.r = (s.r + 0x6d2b79f5) | 0; let t = Math.imul(s.r ^ (s.r >>> 15), 1 | s.r); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  pack() { return JSON.parse(JSON.stringify(this.s)); }
  restore(p, seen) { this.s = p ? JSON.parse(JSON.stringify(p)) : blank(this.sim.seed ^ 0x1b873593); this.s.far ??= []; if (seen) this.seen.set(seen); else this.start(); if (!this.camp && this.land) { const { W, H } = this.sim; let sx = 0, sy = 0, n = 0; for (let i = 0; i < W * H; i++) if (this.seen[i]) { sx += i % W; sy += i / W | 0; n++; } this.camp = n ? [Math.round(sx / n), Math.round(sy / n)] : [W >> 1, H >> 1]; } this.index(); this.work.fill(0); if (this.s.towns.length) this.survey(); }
  index() { const { map, s } = this; map.fill(0); for (let k = 0; k < s.rc.length; k++) map[s.rc[k]] = k + 1; }
  tell(t) { this.sim.life.tell(t); }

  // ---- what you may build ----
  cap() { return this.s.towns.reduce((n, t) => n + REACH0 + REACH1 * (t.size - 1), 0); }
  used() { let n = 0; for (const b of this.s.rb) n += b ? BRIDGE : 1; return n; }
  best() { return this.s.towns.reduce((n, t) => Math.max(n, t.size), 0); }
  allowed() { const { towns } = this.s; return 1 + Math.floor(towns.reduce((n, t) => n + t.size, 0) / 3); }
  // Why a town cannot go here, or '' if it can.
  // Before the first town there must always be somewhere in sight to put it: if the river has
  // covered every known site, the settlers scout as far as the nearest dry one.
  scout() {
    const { sim, s, seen, camp } = this, { W, H, h } = sim; if (!this.land || s.towns.length || !camp) return;
    const dry = (x, y) => { for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (h[(y + j) * W + x + i] > 0.03) return false; return true; };
    let n = 0, far = 1e9;
    for (let y = 8; y <= H - 10; y += 2) for (let x = 6; x <= W - 7; x += 2) { if (!dry(x, y)) continue; if (seen[y * W + x]) n++; else far = Math.min(far, Math.hypot(x - camp[0], y - camp[1])); }
    if (n < 30 && far < 1e9) this.reveal(camp[0], camp[1], far + 10);
  }
  canTown(x, y) {
    const { sim, s } = this, { W, H, h } = sim; x = Math.round(x); y = Math.round(y);
    if (!this.land) return 'Nobody settles here.';
    if (!this.known(x, y)) return 'Unexplored. Towns and roads only go on land you have reached.';
    if (x < 6 || y < 8 || x > W - 7 || y > H - 10) return 'Too close to the edge of the valley.';
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (h[(y + j) * W + x + i] > 0.03) return 'Towns need dry ground.';
    if (s.towns.concat(s.far).some(t => Math.hypot(t.x - x, t.y - y) < 16)) return 'Too close to another town.';
    if (s.towns.length && s.stage < 4) return 'One town for now. Grow it to size 4 and settlers will set out.';
    if (s.towns.length >= this.allowed()) return `A new town needs settlers. Grow your towns to a combined size of ${s.towns.length * 3} first.`;
    return '';
  }
  addTown(x, y) {
    // No two towns share a name, in this valley or any other. Folk.all, set by the game, lists every valley's settlers.
    const { s } = this, used = new Set((Folk.all?.() || [this]).concat([this]).flatMap(f => f.s.towns.map(t => t.name))), free = NAMES.filter(n => !used.has(n));
    const t = { id: ++s.id, x: Math.round(x), y: Math.round(y), size: 1, g: 0, name: free[this.rand() * free.length | 0] || `Town ${s.id}`, has: [0, 0, 0], tot: 1, short: '', wet: 0 };
    s.towns.push(t); if (!s.stage) s.stage = 1; this.clear(t); this.reveal(t.x, t.y, 22); this.tell(`${t.name} is founded.`); this.survey(); return t;
  }
  // A town stands on a low mound its builders raise.
  clear(t) { const { sim } = this; sim.brush(t.x, t.y, 4, (i, w) => { sim.z[i] += 0.22 * Math.min(1, w * 2.5); if (w > 0.3) { sim.tree[i] *= 0.2; sim.reed[i] = 0; } }); }
  townAt(x, y, r = 3) { let b = null, bd = r; for (const t of this.s.towns) { const d = Math.hypot(t.x - x, t.y - y); if (d < bd) { bd = d; b = t; } } return b; }
  roadAt(x, y, r = 1.5, below = 1e9) {
    const { sim, map } = this, { W } = sim, R = Math.ceil(r); let b = 0, bd = r + 0.01; x = Math.round(x); y = Math.round(y);
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const X = x + i, Y = y + j; if (X < 1 || Y < 1 || X > W - 2 || Y > sim.H - 2) continue; const k = map[Y * W + X]; if (k && k <= below && Math.hypot(i, j) < bd) { bd = Math.hypot(i, j); b = k; } }
    return b - 1; // index into rc, or -1
  }
  // A road can only start from a town or from road already laid.
  near(x, y) { return !!this.townAt(x, y, 4.5) || this.roadAt(x, y, 2.5) >= 0; }
  // Where a new stretch of road joins on: the nearest road cell or town centre within r cells of a touch, or null.
  // A stroke is laid from here, so a finger that lands a little off still makes one joined road.
  anchor(x, y, r) {
    const { W } = this.sim, k = this.roadAt(x, y, r), t = this.townAt(x, y, r + 2);
    const road = k >= 0 ? { x: this.s.rc[k] % W, y: this.s.rc[k] / W | 0 } : null;
    if (road && t) return Math.hypot(road.x - x, road.y - y) <= Math.hypot(t.x - x, t.y - y) ? road : { x: t.x, y: t.y };
    return road || (t ? { x: t.x, y: t.y } : null);
  }
  // Where a stroke that stops just short should join on: the nearest road cell that was there before the stroke
  // (the first n0 cells), within r, and not simply the place the stroke set out from.
  landing(x, y, r, n0, from) {
    const { W } = this.sim, k = this.roadAt(x, y, r, n0); if (k < 0) return null;
    const q = { x: this.s.rc[k] % W, y: this.s.rc[k] / W | 0 };
    return Math.hypot(q.x - x, q.y - y) > 1.5 && (!from || Math.hypot(q.x - from.x, q.y - from.y) > r + 2) ? q : null;
  }
  // Lay one cell of road. Returns 'ok', 'same', 'full', 'edge', or 'mended'.
  pave(x, y) {
    const { sim, s, map } = this, { W, H, h } = sim; x = Math.round(x); y = Math.round(y);
    if (x < 3 || y < 5 || x > W - 4 || y > H - 7) return 'edge';
    const i = y * W + x, k = map[i] - 1; if (!this.seen[i]) return 'fog';
    if (k >= 0) { if (s.rw[k] >= 0.5) return 'same'; return this.mend(k) ? 'mended' : 'full'; }
    const wet = h[i] > 0.04, cost = wet ? BRIDGE : 1;
    if (this.used() + cost > this.cap()) return 'full';
    s.rc.push(i); s.rw.push(1); s.rb.push(wet ? 1 : 0); map[i] = s.rc.length;
    sim.tree[i] = 0; sim.reed[i] = 0; if (!wet) sim.z[i] += 0.1; // a road is a low causeway
    this.reveal(x, y, 9); return 'ok';
  }
  // Mend the whole broken stretch that cell k belongs to. Stretches now under water become bridges.
  mend(k) {
    const { sim, s, map } = this, { W, h } = sim, run = [k], seen = new Set([k]);
    for (let a = 0; a < run.length; a++) { const i = s.rc[run[a]]; for (let j = -1; j <= 1; j++) for (let d = -1; d <= 1; d++) { const q = map[i + j * W + d] - 1; if (q >= 0 && !seen.has(q) && s.rw[q] < 0.5) { seen.add(q); run.push(q); } } }
    // Mending never fails. A stretch that turns into bridge may push the total past the limit; that only stops new road.
    for (const q of run) { s.rw[q] = 1; if (h[s.rc[q]] > 0.04) s.rb[q] = 1; }
    return true;
  }
  broken() { let n = 0; for (const w of this.s.rw) if (w < 0.5) n++; return n; }
  // Digging takes up road.
  hit(x, y, r) {
    const { s, sim } = this, { W } = sim; if (!s.rc.length) return;
    const keep = s.rc.map(i => Math.hypot(i % W - x, (i / W | 0) - y) >= r * 0.7); if (keep.every(Boolean)) return;
    s.rc = s.rc.filter((_, k) => keep[k]); s.rw = s.rw.filter((_, k) => keep[k]); s.rb = s.rb.filter((_, k) => keep[k]); this.index();
  }
  nearest(i) { const W = this.sim.W, x = i % W, y = i / W | 0; let b = null, bd = 1e9; for (const t of this.s.towns) { const d = Math.hypot(t.x - x, t.y - y); if (d < bd) { bd = d; b = t; } } return b; }

  tick() {
    if (!this.land) return; const { s, sim } = this, { W, h, u, v, tree, reed, veg } = sim;
    if (!s.towns.length) this.scout();
    // The neighbours keep their own mounds up against the ordinary river. Only deep, lasting water beats them.
    for (const f of s.far) if (f.size && h[f.y * W + f.x] > 0.04 && (f.up || 0) < 1.5) { this.mound(f, 0.03); f.up = (f.up || 0) + 0.03; }
    if (!s.towns.length && !s.rc.length) return;
    // The river against the roads: standing water rots a road, fast deep water takes a bridge.
    let lostRoad = null, lostBridge = null;
    for (let k = 0; k < s.rc.length; k++) {
      const i = s.rc[k], d = h[i], was = s.rw[k];
      if (was < 0.5) { if (!s.rb[k] && d < 0.05) s.rw[k] = was + 0.02; continue; } // once the water is gone, people patch a road themselves
      if (s.rb[k]) { const load = d * Math.hypot(u[i], v[i]); if (load > 0.8) s.rw[k] = Math.max(0, was - (load - 0.8) * 0.5); if (s.rw[k] < 0.5) lostBridge = i; }
      else { if (d > 0.2) s.rw[k] = Math.max(0, was - 0.03 - 0.3 * d * Math.hypot(u[i], v[i])); else if (d < 0.05 && was < 1) s.rw[k] = Math.min(1, was + 0.05); if (s.rw[k] < 0.5) lostRoad = i; }
      tree[i] = 0; reed[i] = 0; if (veg[i] > 0.35) veg[i] = 0.35;
    }
    if (lostBridge !== null) this.tell(`High water took a bridge near ${this.nearest(lostBridge)?.name || 'the river'}.`);
    else if (lostRoad !== null) this.tell(`Floodwater cut the road near ${this.nearest(lostRoad)?.name || 'the river'}.`);
    const nets = this.survey(), on = active(s.stage);
    for (const t of s.towns) this.reveal(t.x, t.y, 20 + 2 * t.size);
    // Towns grow while every good covers one size more, and shrink slowly when one runs short.
    for (const n of nets) {
      const nt = n.towns.length, lack = on.filter(g => n.has[g] < need(n.tot, nt, g) - 0.25).sort((a, b) => (n.has[a] - need(n.tot, nt, a)) - (n.has[b] - need(n.tot, nt, b)))[0], list = n.towns.slice().sort((a, b) => a.size - b.size || a.id - b.id);
      for (const t of list) {
        t.wet = h[t.y * W + t.x] > 0.12 ? t.wet + 1 : 0;
        if (t.wet > 2) { t.g -= 1 / 24; t.why = 'flood'; }
      }
      const grow = list.find(t => t.size < MAXSIZE && !(t.wet > 2)), big = list[list.length - 1];
      if (on.every(g => n.has[g] >= need(n.tot + 1, nt, g)) && grow) { grow.g += 1 / 100; /* about one size a year: one lesson per turn of the seasons */ for (const t of list) if (t !== grow && t.g < 0 && !(t.wet > 2)) t.g = Math.min(0, t.g + 1 / 36); }
      else if (lack !== undefined && big.size > 1) { big.g -= 1 / 70; big.why = GOODS[lack]; }
      else for (const t of list) if (!(t.wet > 2)) t.g -= Math.sign(t.g) * Math.min(Math.abs(t.g), 1 / 60);
      for (const t of list) {
        if (t.g >= 1) { t.size++; t.g = 0; this.tell(`${t.name} grew to size ${t.size}.`); if (s.stage < 7 && t.size > s.stage) s.stage = t.size; }
        else if (t.g <= -1) { t.g = 0; if (t.size > 1) { t.size--; this.tell(t.why === 'flood' ? `${t.name} shrank to size ${t.size}: flooded out.` : `${t.name} shrank to size ${t.size}: short of ${t.why}.`); } }
      }
      // What they take: wood from the stands they work, fish from the river.
      if (n.wood.length && this.rand() < n.tot * 0.09) { const i = n.wood[this.rand() * n.wood.length | 0]; tree[i] *= 0.3; if (this.rand() < 0.3) { const st = sim.life.s.stump; st.push([i % W, i / W | 0, sim.step_]); if (st.length > 50) st.shift(); } }
      if (n.landing) sim.life.s.fish = Math.max(0, sim.life.s.fish - 0.03 * Math.min(n.tot, n.has[2]));
    }
    // The neighbours: flooded, they dwindle and leave; joined to you, they grow on the trade; left alone, they get by.
    for (const f of s.far) {
      f.wet = h[f.y * W + f.x] > 0.12 ? f.wet + 1 : 0; const linked = !!f.net && f.size > 0;
      if (f.wet > 6) f.g -= 1 / 24; else if (!f.size) f.g += 1 / 90; else if (linked && f.size < 6) f.g += 1 / 60; else if (!linked && f.size > 2) f.g -= 1 / 150; else f.g -= Math.sign(f.g) * Math.min(Math.abs(f.g), 1 / 60);
      if (f.g >= 1) { f.g = 0; f.size++; this.tell(f.size === 1 ? `People have come back to ${f.name}.` : `${f.name} grew to size ${f.size} on your trade.`); }
      else if (f.g <= -1) { f.g = 0; if (f.size > 0) { f.size--; this.tell(!f.size ? `${f.name} is abandoned: flooded out. Its ${GOODS[f.good]} is lost to you.` : f.wet > 6 ? `${f.name} shrank to size ${f.size}: flooded.` : `${f.name} shrank to size ${f.size}: no trade.`); } }
      if (linked && !f.met) { f.met = 1; this.tell(`${f.name} is trading with you: ${GOODS[f.good]}.`); }
      if (!linked && f.on && sim.step_ - (f.told || 0) > 3000) { f.told = sim.step_; this.tell(`The way to ${f.name} is cut.`); }
      f.on = linked ? 1 : 0;
    }
    // The end the game points at: big towns, both neighbours trading, and a valley still wild enough for wolves.
    if (!s.whole && this.best() >= 7 && s.far.length && s.far.every(f => f.net && f.size) && sim.life.s.wolf) { s.whole = sim.step_; this.tell('The river is whole: towns, trade and wolves together.'); }
  }

  // Who is joined to whom, and what each joined group can draw on. Roads join; so does water deep enough for boats.
  survey() {
    const { s, sim, map, work, comp, queue } = this, { W, H, N, h, z, rock, tree, veg, silt } = sim, R = s.rc.length, T = s.towns.length, F = s.far.length;
    // water a boat can use: deep enough, and not across a dam
    comp.fill(0); let labels = 0;
    for (let i0 = W * 4; i0 < N - W * 4; i0++) {
      if (comp[i0] || h[i0] < 0.14 || rock[i0] > z[i0]) continue; let a = 0, b = 0; comp[i0] = ++labels; queue[b++] = i0;
      while (a < b) { const i = queue[a++], x = i % W; for (const j of [i - 1, i + 1, i - W, i + W]) if (!comp[j] && j >= W * 4 && j < N - W * 4 && x > 0 && x < W - 1 && h[j] >= 0.14 && rock[j] <= z[j]) { comp[j] = labels; queue[b++] = j; } }
      if (b < 30) for (let k = 0; k < b; k++) comp[queue[k]] = -1; // puddles carry no boats
    }
    // union: road cells, then towns, then stretches of water
    const p = new Int32Array(R + T + F + labels + 1); for (let k = 0; k < p.length; k++) p[k] = k;
    const find = a => { while (p[a] !== a) { p[a] = p[p[a]]; a = p[a]; } return a; }, join = (a, b) => { a = find(a); b = find(b); if (a !== b) p[a] = b; };
    const shore = (x, y, r) => { let wet = false; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const X = x + i, Y = y + j; if (X < 1 || Y < 1 || X > W - 2 || Y > H - 2) continue; const c = comp[Y * W + X]; if (c > 0) wet = c; else if (!wet && h[Y * W + X] > 0.08) wet = -1; } return wet; };
    const land = new Uint8Array(R + T), wat = new Uint8Array(R);
    for (let k = 0; k < R; k++) {
      if (s.rw[k] < 0.5) continue; const i = s.rc[k];
      for (let j = -1; j <= 1; j++) for (let d = -1; d <= 1; d++) { const q = map[i + j * W + d] - 1; if (q > k && s.rw[q] >= 0.5) join(k, q); }
      const c = shore(i % W, i / W | 0, 3); if (c) land[k] = 1; if (c > 0) { wat[k] = 1; join(k, R + T + F + c); }
    }
    for (let t = 0; t < T; t++) {
      const o = s.towns[t]; let gd = 9; o.gate = null; // gate: the road cell the town is joined to, so the join can be drawn
      for (let j = -3; j <= 3; j++) for (let d = -3; d <= 3; d++) { const q = map[(o.y + j) * W + o.x + d] - 1; if (q >= 0 && s.rw[q] >= 0.5 && Math.hypot(j, d) < 3.6) { join(R + t, q); if (Math.hypot(j, d) < gd) { gd = Math.hypot(j, d); o.gate = [o.x + d, o.y + j]; } } }
      const c = shore(o.x, o.y, 8); if (c) land[R + t] = 1; for (const l of this.waters(o.x, o.y, 8).keys()) join(R + t, R + T + F + l);
    }
    for (let t = 0; t < F; t++) {
      const o = s.far[t]; let gd = 9; o.gate = null; if (!o.size || s.stage < 5) continue; // traders take notice once you have a town of size 5
      for (let j = -3; j <= 3; j++) for (let d = -3; d <= 3; d++) { const q = map[(o.y + j) * W + o.x + d] - 1; if (q >= 0 && s.rw[q] >= 0.5 && Math.hypot(j, d) < 3.6) { join(R + T + t, q); if (Math.hypot(j, d) < gd) { gd = Math.hypot(j, d); o.gate = [o.x + d, o.y + j]; } } }
      for (const l of this.waters(o.x, o.y, QUAY).keys()) join(R + T + t, R + T + F + l);
    }
    const nets = [], at = new Map();
    for (let t = 0; t < T; t++) { const r = find(R + t); let n = at.get(r); if (!n) { n = { id: nets.length + 1, towns: [], tot: 0, raw: [0, 0, 0], has: [0, 0, 0], landing: false, wood: [], far: [], docks: [] }; at.set(r, n); nets.push(n); } n.towns.push(s.towns[t]); n.tot += s.towns[t].size; if (land[R + t]) n.landing = true; }
    for (let t = 0; t < F; t++) { const o = s.far[t], n = o.size ? at.get(find(R + T + t)) : null; o.net = n ? n.id : 0; if (n) n.far.push(o); }
    // the land each group works: a short way either side of its roads, a little more round its towns
    work.fill(0);
    // yield marks: in each block of land, how much of each good is being gathered (on) and how much lies unreached (off)
    const B = 8, bw = Math.ceil(W / B), blocks = new Map();
    const add = (i, g, v, on) => { const key = (((i / W | 0) / B | 0) * bw + ((i % W) / B | 0)) * 4 + g * 2 + (on ? 1 : 0); let m = blocks.get(key); if (!m) blocks.set(key, m = { g, on, v: 0, x: 0, y: 0 }); m.v += v; m.x += v * (i % W); m.y += v * (i / W | 0); };
    const stamp = (x, y, r, id) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const X = x + i, Y = y + j; if (X < 2 || Y < 4 || X > W - 3 || Y > H - 5 || i * i + j * j > r * r + 1) continue; const c = Y * W + X; if (!work[c]) work[c] = id; } };
    for (let t = 0; t < T; t++) stamp(s.towns[t].x, s.towns[t].y, YARD, at.get(find(R + t)).id);
    const rnet = this.rnet = new Uint8Array(R); // which group each road cell serves; 0 = joins no town, so it earns nothing
    for (let t = 0; t < T; t++) if (land[R + t]) at.get(find(R + t)).dockAt ??= [s.towns[t].x, s.towns[t].y + 2];
    for (let k = 0; k < R; k++) { if (s.rw[k] < 0.5) continue; const n = at.get(find(k)); if (!n) continue; rnet[k] = n.id; if (land[k]) { n.landing = true; n.dockAt ??= [s.rc[k] % W, s.rc[k] / W | 0]; } if (wat[k] && n.docks.length < 24) n.docks.push(s.rc[k]); stamp(s.rc[k] % W, s.rc[k] / W | 0, WORK, n.id); }
    for (let i = W * 4; i < N - W * 4; i++) {
      const id = work[i], n = id ? nets[id - 1] : null, see = this.seen[i];
      if (map[i] || h[i] > 0.03 || sim.bank[i]) { work[i] = 0; continue; }
      if (tree[i] > 0.35) { if (n) { n.raw[1] += tree[i]; if (n.wood.length < 400) n.wood.push(i); } if (n || see) add(i, 1, tree[i] / UNIT.timber, !!n); work[i] = 0; }
      else if (veg[i] > 0.45 && tree[i] < 0.25) { const v = 0.5 + 0.7 * silt[i]; if (n) n.raw[0] += v; if (n || see) add(i, 0, v / UNIT.grain, !!n); } // meadow; best where a flood left silt
      else work[i] = 0;
    }
    for (const t of s.towns) for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) work[(t.y + j) * W + t.x + i] = 0;
    const docks = nets.filter(n => n.landing).length, fish = sim.life.s.fish / UNIT.fish;
    for (const n of nets) {
      n.raw[2] = n.landing ? fish / Math.max(1, docks) : 0;
      // Towns keep stores. What is gathered fills them within a season; when supply fails they run down over most of a year,
      // so a town answers to how the valley has been doing, not to one bad week.
      const now = [n.raw[0] / UNIT.grain, n.raw[1] / UNIT.timber, n.raw[2], ...[3, 4].map(g => n.far.reduce((a, f) => a + (f.good === g ? f.size : 0), 0))], old = n.towns.filter(t => t.st);
      n.has = now.map((v, g) => { if (!old.length) return v; const st = old.reduce((a, t) => a + (t.st[g] ?? v), 0) / old.length; return st + (v - st) * (v > st ? 0.15 : 1 / 80); });
      for (const t of n.towns) t.st = n.has.slice();
      const on = active(s.stage), nt = n.towns.length, want = on.find(g => n.has[g] < need(n.tot + 1, nt, g)), lack = on.some(g => n.has[g] < need(n.tot, nt, g) - 0.25);
      for (const t of n.towns) { t.has = n.has.map(v => Math.round(v * 10) / 10); t.tot = n.tot; t.nt = nt; t.short = want === undefined ? '' : GOODS[want]; t.lack = lack && n.tot > nt ? 1 : 0; t.dock = n.landing ? 1 : 0; t.net = n.id; }
    }
    this.marks = [...blocks.values()].filter(m => m.v >= (m.on ? 0.12 : 0.3)).map(m => ({ id: GOODS[m.g], x: m.x / m.v, y: m.y / m.v, v: m.v, on: m.on }));
    for (const n of nets) if (n.dockAt) this.marks.push({ id: 'fish', x: n.dockAt[0], y: n.dockAt[1], v: n.raw[2], on: true });
    // Boats: where water joins a neighbour to one of your landings, the way they go is kept so it can be drawn.
    const lanes = this.lanes = [], par = this.par ??= new Int32Array(N);
    for (const o of s.far) {
      if (!o.net || !o.size) continue; const n = nets[o.net - 1], mine = this.waters(o.x, o.y, QUAY), ends = new Map();
      for (const t of n.towns) for (const [l, c] of this.waters(t.x, t.y, 8)) if (mine.has(l)) ends.set(c, l);
      for (const d of n.docks) for (const [l, c] of this.waters(d % W, d / W | 0, 4)) if (mine.has(l)) ends.set(c, l);
      if (!ends.size) continue; const lab = ends.values().next().value, a = mine.get(lab); par.fill(-1); let qa = 0, qb = 0, hit = -1; queue[qb++] = a; par[a] = a;
      while (qa < qb) { const i = queue[qa++]; if (ends.has(i)) { hit = i; break; } for (const j of [i - 1, i + 1, i - W, i + W]) if (par[j] < 0 && comp[j] === lab) { par[j] = i; queue[qb++] = j; } }
      if (hit < 0) continue; const pts = []; for (let i = hit, k = 0; ; i = par[i], k++) { if (k % 3 === 0 || i === a) pts.push([i % W, i / W | 0]); if (i === a) break; }
      if (pts.length > 2) lanes.push({ good: o.good, pts });
    }
    this.nets = nets; return nets;
  }
}

// Plain words for a tapped town or road.
// A town in a form that can be drawn: its trend, and for each good what it has against what the next size needs.
export function reading(folk, t) {
  const on = active(folk.s.stage), nt = t.nt || 1;
  const goods = on.map(k => { const have = Math.floor(t.has[k] + 0.05), want = need(t.tot + 1, nt, k), now = need(t.tot, nt, k); return { id: GOODS[k], have, want, state: t.has[k] < now - 0.25 ? 'starve' : t.has[k] >= want ? 'full' : 'want' }; });
  const trend = t.wet > 2 ? 'flood' : t.lack ? 'shrink' : goods.every(g => g.state === 'full') ? 'grow' : 'hold';
  return { name: t.name, size: t.size, trend, goods, joined: nt > 1 ? nt : 0, g: t.g || 0 };
}
export function words(folk, x, y) {
  const s = folk.s, t = folk.townAt(x, y, 4);
  if (t) {
    const on = active(s.stage), nt = t.nt || 1, cap = v => v[0].toUpperCase() + v.slice(1);
    const fix = { grain: 'Bring more meadow within reach of its roads. Ground a flood has silted grows most.', timber: 'Bring a stand of grown trees within reach of its roads.', fish: t.dock ? 'The river needs more fish: deep, shaded, clear water.' : 'Run a road down to the water.', ...Object.fromEntries(s.far.map(f => [GOODS[f.good], !f.size ? `${f.name} is abandoned. Keep its ground dry and people return.` : `Only ${f.name} has it, ${f.y < t.y ? 'upstream' : 'downstream'}. Join it by road, or by water deep enough for boats.`])) };
    const have = cap(on.map(k => `${GOODS[k]} ${Math.floor(t.has[k] + 0.05)}`).join(', ')), next = on.map(k => `${GOODS[k]} ${need(t.tot + 1, nt, k)}`).filter(v => !v.endsWith(' 0')).join(', ');
    return { t: `${t.name}, size ${t.size}`, town: reading(folk, t), w: t.wet > 2 ? 'Under water. Raise the ground or wait for the river to fall.' : t.short ? fix[t.short] : 'Has all it needs for the next size.' };
  }
  const f = folk.farAt(x, y, 4);
  if (f) { const linked = !!f.net && f.size > 0; return { t: f.name, far: { name: f.name, size: f.size, trend: f.wet > 6 ? 'flood' : linked && f.size < 6 ? 'grow' : !linked && f.size > 2 ? 'shrink' : 'hold', good: GOODS[f.good], linked, early: s.stage < 5 }, w: s.stage < 5 ? `Traders in ${GOODS[f.good]}. They deal with a town of size 5.` : !f.size ? 'Abandoned: flooded out. Keep the ground dry and people come back.' : linked ? `Sends your towns ${GOODS[f.good]}: as much as its size. It grows on the trade.` : 'No way through yet. Join it to a town by road, or by water deep enough for boats.' }; }
  const k = folk.roadAt(x, y, 1.6); if (k < 0) return null;
  const bad = s.rw[k] < 0.5, net = folk.nets?.[(folk.rnet?.[k] || 0) - 1];
  if (!bad) return { t: s.rb[k] ? 'Bridge' : 'Road', chips: net ? active(s.stage).map(g => [GOODS[g], Math.floor(net.has[g] + 0.05), 'plain']) : [], w: net ? `Serves ${net.towns.map(t => t.name).join(' and ')}. Totals are for all its roads.` : 'Idle: joins no town, so it gathers nothing. Bring it to within a few steps of a town.' };
  return { t: s.rb[k] ? (bad ? 'Broken bridge' : 'Bridge') : bad ? 'Washed-out road' : 'Road', w: bad ? 'Nothing passes. Pick Road and tap it to mend the whole stretch.' : s.rb[k] ? 'Costs three lengths of road. A big flood in a deep, fast channel can take it.' : 'People work the land a short way either side. Standing water ruins it.' };
}
