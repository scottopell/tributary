// Draws animals on a clear layer above the land. Movement here is for the eye only; what lives where comes from life.js.
import { spine } from './life.js?v=12';
import { stamp, BAD, DIM } from './signs.js?v=12';
const TAU = 6.283, hash = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
const turn = (a, b, k) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + d * k; };

export class Fauna {
  constructor(canvas) { this.c = canvas; this.g = canvas.getContext('2d'); this.clear(); }
  clear() { this.fish = []; this.run = []; this.herons = []; this.deer = []; this.wolves = []; this.beavers = []; this.skein = null; this.was = -1; this.spots = null; this.used = true; }

  // o: { s: life state, f: fields, W, H, cam, k: css px per cell, sky, step, touch, world, moving, big }
  draw(o, t, dt) {
    const { c, g } = this, d = Math.min(2, devicePixelRatio || 1), w = innerWidth, h = innerHeight;
    if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); this.used = true; }
    if (this.used) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); this.used = false; }
    if (!o.s) return; this.used = true;
    this.o = o; this.t = t; this.dt = o.moving ? Math.min(0.05, dt) : 0; this.d = d; this.w = w; this.h = h;
    if (o.world) { this.folkLayer(); this.fogLayer(); this.shroud(0.62); this.plots(); this.geese(); this.migrate(); return; }
    if (!this.spots || t - this.spotT > 1.5) this.look();
    this.tracks(); this.folkLayer(); this.dams(); this.boats(); this.swim(); this.salmon(); this.beaver(); this.graze(); this.hunt(); this.g.globalAlpha = 1; this.wade(); if (!o.big) this.migrate();
    this.fogLayer(); this.shroud(1); this.yields(); this.townLabels(); this.farLabels();
    if (o.sel) this.mark(o.sel.x, o.sel.y, o.sel.r);
  }
  // ---- towns, roads, fields and fog ----
  land() { const { o, d } = this, k = o.k * d; this.g.setTransform(k, 0, 0, k, (this.w / 2 - o.cam.x * o.k) * d, (this.h / 2 - o.cam.y * o.k) * d); }
  sheet(name, every, paint) {
    const { o } = this; let c = this[name]; if (!c || c.width !== o.W || c.height !== o.H) { c = this[name] = document.createElement('canvas'); c.width = o.W; c.height = o.H; c.img = c.getContext('2d').createImageData(o.W, o.H); c.t = -9; }
    if (this.t - c.t > every || c.key !== o.key) { c.t = this.t; c.key = o.key; paint(c.img.data); c.getContext('2d').putImageData(c.img, 0, 0); }
    this.land(); this.g.drawImage(c, -0.5, -0.5);
  }
  folkLayer() {
    const { o, g } = this, fk = o.folk; if (!fk) return; const { W, H, f } = o, N = W * H;
    // worked meadow shows as fields; with a building tool in hand, ground that has flooded before shows blue
    // Each tool lights up what it is about: Town, where a town may stand; Raise, Dig and Plant, the banks (orange bare, green turfed); all of them, ground that has flooded (blue).
    if (o.work || o.mark || o.bank || o.site || o.nav) this.sheet('fieldC', 0.6, d => { for (let i = 0; i < N; i++) { const q = i * 4;
      if (o.site && !o.site[i]) { d[q] = 14; d[q + 1] = 13; d[q + 2] = 10; d[q + 3] = f.h[i] > 0.05 ? 40 : 105; }
      else if (o.bank && o.bank[i] && f.h[i] < 0.05) { const turf = f.veg[i] > 0.6; d[q] = turf ? 110 : 240; d[q + 1] = turf ? 215 : 140; d[q + 2] = turf ? 120 : 50; d[q + 3] = turf ? 95 : 150; }
      else if (o.nav && o.nav[i] > 0) { d[q] = 255; d[q + 1] = 238; d[q + 2] = 165; d[q + 3] = 140; } /* Road: water that carries boats is lit; a gap in the light is a shoal or a dam */
      else if (o.work && o.work[i]) { const dark = ((i / W | 0) + (i % W >> 1)) & 1; d[q] = dark ? 196 : 226; d[q + 1] = dark ? 158 : 190; d[q + 2] = dark ? 62 : 92; d[q + 3] = 120 + 90 * (o.silt ? o.silt[i] : 0); }
      else if (o.mark && o.mark[i] > 0.2 && f.h[i] < 0.05) { d[q] = 70; d[q + 1] = 140; d[q + 2] = 230; d[q + 3] = 70; } else d[q + 3] = 0; } });
    const rc = fk.rc, n = rc.length;
    if (n) {
      if (this.roadKey !== rc || this.roadN !== n) { this.roadKey = rc; this.roadN = n; this.roadMap = new Map(rc.map((c, k) => [c, k])); }
      const m = this.roadMap, segs = [[], [], [], []], dots = [[], [], [], []], idle = k => o.net && o.net.length === n && !o.net[k];
      for (let k = 0; k < n; k++) {
        const c = rc[k], x = c % W, y = c / W | 0, kind = k2 => (fk.rw[k] < 0.5 || fk.rw[k2] < 0.5) ? 2 : idle(k) ? 3 : (fk.rb[k] && fk.rb[k2]) ? 1 : 0; let any = false;
        for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) { const k2 = m.get(c + dy * W + dx); if (k2 === undefined) continue; any = true; if (dx && dy && (m.has(c + dx) || m.has(c + W))) continue; segs[kind(k2)].push(x, y, x + dx, y + dy); }
        if (!any && !m.has(c - 1) && !m.has(c - W) && !m.has(c - W - 1) && !m.has(c - W + 1)) dots[fk.rw[k] < 0.5 ? 2 : idle(k) ? 3 : fk.rb[k] ? 1 : 0].push(x, y);
      }
      for (const t of [...fk.towns, ...(fk.far || [])]) if (t.gate) segs[0].push(t.x, t.y, t.gate[0], t.gate[1]); // a town's join to its road is drawn, so joined and merely near look different
      this.land(); const wd = Math.max(0.62, 2.4 / o.k); g.lineCap = 'round'; g.lineJoin = 'round';
      const stroke = (l, w, col, dash) => { if (!l.length) return; g.setLineDash(dash || []); g.strokeStyle = col; g.lineWidth = w; g.beginPath(); for (let q = 0; q < l.length; q += 4) { g.moveTo(l[q], l[q + 1]); g.lineTo(l[q + 2], l[q + 3]); } g.stroke(); g.setLineDash([]); };
      const spot = (l, r, col) => { g.fillStyle = col; for (let q = 0; q < l.length; q += 2) { g.beginPath(); g.arc(l[q], l[q + 1], r, 0, TAU); g.fill(); } };
      stroke(segs[3], wd * 1.5, '#2c2c29'); stroke(segs[3], wd, '#8f8c82'); spot(dots[3], wd * 0.75, '#2c2c29'); spot(dots[3], wd * 0.5, '#8f8c82'); // grey: joins no town
      stroke(segs[0], wd * 1.5, '#4a3520'); stroke(segs[0], wd, '#c9a56a'); spot(dots[0], wd * 0.75, '#4a3520'); spot(dots[0], wd * 0.5, '#c9a56a');
      stroke(segs[1], wd * 2.1, '#2e2114'); stroke(segs[1], wd * 1.4, '#8a6238'); stroke(segs[1], wd * 0.35, '#c79d63'); spot(dots[1], wd, '#8a6238');
      g.lineCap = 'butt'; stroke(segs[2], wd * 1.5, 'rgba(30,16,10,.75)'); stroke(segs[2], wd * 0.9, '#e0563f', [wd * 1.1, wd * 0.9]); g.lineCap = 'round'; spot(dots[2], wd * 0.75, 'rgba(30,16,10,.75)'); spot(dots[2], wd * 0.5, '#e0563f');
    }
    for (const t of [...fk.towns, ...(fk.far || [])]) {
      if (!t.size) continue; const nb = 3 + t.size * 2, R = 1.1 + t.size * 0.28;
      if (this.pen(t.x, t.y, 0, 1, 2.2)) { this.oval(0, 0.2, R + 0.9, R + 0.7, 'rgba(120,96,60,.55)'); }
      for (let k = 0; k < nb; k++) {
        const an = hash(k * 3.1 + t.id) * TAU, r = k ? R * Math.sqrt(hash(k * 7.7 + t.id * 1.3)) : 0, x = t.x + Math.cos(an) * r, y = t.y + Math.sin(an) * r * 0.8, big = k === 0 ? 1.5 : 0.85 + hash(k + t.id) * 0.35;
        if (!this.pen(x, y, 0, big, 3.2 * big)) continue;
        g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(-0.42, -0.2, 1, 0.75); g.fillStyle = '#e6d9b8'; g.fillRect(-0.5, -0.1, 1, 0.55); // wall
        g.fillStyle = t.good ? (k === 0 ? '#3f5868' : ['#4f6f82', '#5d7f92', '#476476'][k % 3]) : k === 0 ? '#8c2f22' : ['#a3472e', '#b3653a', '#93402a'][k % 3]; /* neighbours roof in slate */ g.beginPath(); g.moveTo(-0.62, -0.08); g.lineTo(0, -0.62); g.lineTo(0.62, -0.08); g.closePath(); g.fill();
      }
    }
  }
  // What nobody has seen yet stays dark.
  // Land nobody has settled lies under a shroud: solid up close, thinner on the world map. Settled valleys carry their own fog.
  shroud(a) {
    const { g, o, d } = this; if (!o.open || !o.seen) return; g.setTransform(d, 0, 0, d, 0, 0); g.beginPath(); g.rect(0, 0, this.w, this.h);
    const m = a < 1 ? 0 : 1.5; // up close, overlap the soft rim of the valley's own fog
    for (const y of o.open) g.rect((m - o.cam.x) * o.k + this.w / 2, (y + m - o.cam.y) * o.k + this.h / 2, (o.W - 2 * m) * o.k, (o.H - 2 * m) * o.k);
    g.fillStyle = `rgba(16,17,15,${a})`; g.fill('evenodd');
  }
  fogLayer() {
    const { o } = this; if (!o.seen) return; const N = o.W * o.H;
    this.g.imageSmoothingEnabled = true; this.sheet('fogC', 0.4, d => { for (let i = 0; i < N; i++) { const q = i * 4; d[q] = 16; d[q + 1] = 17; d[q + 2] = 15; d[q + 3] = o.seen[i] ? 0 : 150; /* a veil, not a wall: unexplored land can be read and reshaped, but not built on */ } });
  }
  // Yield marks: a sign where a good is being gathered (bright disc) or lies out of reach (dim, hollow). Bigger sign, more of it.
  yields() {
    const { o, g, d } = this; if (!o.marks) return; g.setTransform(d, 0, 0, d, 0, 0);
    for (const m of o.marks) {
      const X = (m.x - o.cam.x) * o.k + this.w / 2, Y = (m.y - o.cam.y) * o.k + this.h / 2; if (X < -20 || Y < -20 || X > this.w + 20 || Y > this.h + 20) continue;
      const s = m.id === 'fish' ? 15 : Math.max(12, Math.min(18, 10 + m.v * 5)); g.beginPath(); g.arc(X, Y, s * 0.72, 0, TAU);
      if (m.on) { g.fillStyle = 'rgba(20,16,10,.82)'; g.fill(); stamp(g, m.id, X, Y, s); } else { g.fillStyle = 'rgba(20,16,10,.5)'; g.fill(); g.strokeStyle = 'rgba(201,185,140,.55)'; g.lineWidth = 1; g.setLineDash([2, 2]); g.stroke(); g.setLineDash([]); g.globalAlpha = 0.8; stamp(g, m.id, X, Y, s * 0.9, '#d9cda6'); g.globalAlpha = 1; }
    }
  }
  // City bars: size in a box, name beside it, one pip for each good the town needs.
  townLabels() {
    const { o, g, d } = this, fk = o.folk; if (!fk || o.k < 1.6) return;
    for (const t of fk.towns) {
      const X = (t.x - o.cam.x) * o.k + this.w / 2, Y = (t.y - o.cam.y) * o.k + this.h / 2 + Math.max(9, (2.2 + t.size * 0.3) * o.k); if (X < -80 || Y < -40 || X > this.w + 80 || Y > this.h + 40) continue;
      g.setTransform(d, 0, 0, d, 0, 0); g.font = '700 12px Palatino,"Palatino Linotype","Book Antiqua",Georgia,serif'; g.textBaseline = 'middle';
      const tw = g.measureText(t.name).width, w = 18 + 6 + tw + 8, x0 = X - w / 2;
      g.fillStyle = 'rgba(20,16,10,.72)'; g.fillRect(x0 - 1, Y - 1, w + 2, 20); g.fillStyle = '#8c2f22'; g.fillRect(x0, Y, 18, 18); g.strokeStyle = '#e8d9ad'; g.lineWidth = 1; g.strokeRect(x0 + 0.5, Y + 0.5, 17, 17);
      g.fillStyle = '#fff6dc'; g.textAlign = 'center'; g.fillText(String(t.size), x0 + 9, Y + 9.5); g.textAlign = 'left'; g.fillText(t.name, x0 + 24, Y + 9.5);
      // growth: the bar under the name fills green toward the next size, red toward losing one
      const gp = Math.max(-1, Math.min(1, t.g || 0)); g.fillStyle = 'rgba(20,16,10,.72)'; g.fillRect(x0 - 1, Y + 19, w + 2, 4); g.fillStyle = gp >= 0 ? '#7fc35a' : '#e0563f'; g.fillRect(x0, Y + 20, w * Math.abs(gp), 2);
      // the same signs as the town card: coloured when there is enough for the next size, grey when not yet, red when the town is going short
      const on = o.goods || [2], ids = ['grain', 'timber', 'fish', 'stone', 'salt'], off = [2, 3, 0, 5, 6], nt = t.nt || 1; let px = X - (on.length - 1) * 9;
      g.fillStyle = 'rgba(20,16,10,.72)'; g.fillRect(px - 10, Y + 24, on.length * 18 + 2, 18);
      for (const k of on) { const want = Math.max(0, t.tot + 1 - off[k] * nt), now = Math.max(0, t.tot - off[k] * nt); stamp(g, ids[k], px, Y + 33, 14, t.has[k] < now - 0.25 ? BAD : t.has[k] >= want ? undefined : DIM); px += 18; }
    }
  }
  // A neighbour's bar: slate box, name, and the one good it sends: bright while it reaches you, grey while it does not.
  farLabels() {
    const { o, g, d } = this, fk = o.folk; if (!fk?.far || o.k < 1.6) return;
    for (const t of fk.far) {
      const X = (t.x - o.cam.x) * o.k + this.w / 2, Y = (t.y - o.cam.y) * o.k + this.h / 2 + Math.max(9, (2.2 + t.size * 0.3) * o.k); if (X < -80 || Y < -40 || X > this.w + 80 || Y > this.h + 40) continue;
      g.setTransform(d, 0, 0, d, 0, 0); g.font = '700 12px Palatino,"Palatino Linotype","Book Antiqua",Georgia,serif'; g.textBaseline = 'middle';
      const early = (fk.stage || 0) < 5, name = early ? t.name + ' traders' : t.name; /* until trade opens, the bar says outright that this town is not yours */ if (early) { g.font = 'italic 700 12px Palatino,"Palatino Linotype","Book Antiqua",Georgia,serif'; g.globalAlpha = 0.8; }
      const tw = g.measureText(name).width, w = 18 + 6 + tw + 8 + 18, x0 = X - w / 2, id = ['', '', '', 'stone', 'salt'][t.good], on = t.net && t.size;
      g.fillStyle = 'rgba(20,16,10,.72)'; g.fillRect(x0 - 1, Y - 1, w + 2, 20); g.fillStyle = '#3f5868'; g.fillRect(x0, Y, 18, 18); g.strokeStyle = '#e8d9ad'; g.lineWidth = 1; g.strokeRect(x0 + 0.5, Y + 0.5, 17, 17);
      g.fillStyle = t.size ? '#fff6dc' : '#a89a74'; g.textAlign = 'center'; g.fillText(String(t.size), x0 + 9, Y + 9.5); g.textAlign = 'left'; g.fillStyle = early ? '#b9c6cf' : g.fillStyle; g.fillText(name, x0 + 24, Y + 9.5);
      stamp(g, id, x0 + w - 10, Y + 9, 14, on ? undefined : DIM); g.globalAlpha = 1; if (early) continue;
      const gp = Math.max(-1, Math.min(1, t.g || 0)); g.fillStyle = 'rgba(20,16,10,.72)'; g.fillRect(x0 - 1, Y + 19, w + 2, 4); g.fillStyle = gp >= 0 ? '#7fc35a' : '#e0563f'; g.fillRect(x0, Y + 20, w * Math.abs(gp), 2);
    }
  }
  // Boats on the water are the trade itself: they run between a neighbour and your landing for as long as the way is open.
  boats() {
    const { o, g } = this; if (!o.lanes) return;
    for (const [li, l] of o.lanes.entries()) {
      const p = l.pts, n = p.length; if (n < 3) continue;
      const at = s => { const f = Math.max(0, Math.min(n - 1.001, s)), k = f | 0, u = f - k, sm = q => { const a = p[Math.max(0, q - 2)], b = p[q], c = p[Math.min(n - 1, q + 2)]; return [(a[0] + 2 * b[0] + c[0]) / 4, (a[1] + 2 * b[1] + c[1]) / 4]; }, A = sm(k), B = sm(k + 1); return [A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u, Math.atan2(B[1] - A[1], B[0] - A[0])]; };
      const count = Math.max(1, Math.min(4, n / 25 | 0));
      for (let b = 0; b < count; b++) {
        const ph = (this.t * 0.9 / n + b / count + li * 0.37) % 2, s = (ph < 1 ? ph : 2 - ph) * (n - 1), [x, y, an] = at(s), a = ph < 1 ? an : an + Math.PI;
        if (!this.pen(x, y, a, 2.1, 8)) continue;
        g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(0.1, 0.15, 1.05, 0.42, 0, 0, TAU); g.fill();
        g.fillStyle = '#5a3d22'; g.beginPath(); g.moveTo(-0.95, -0.3); g.lineTo(0.55, -0.34); g.lineTo(1.1, 0); g.lineTo(0.55, 0.34); g.lineTo(-0.95, 0.3); g.closePath(); g.fill();
        g.fillStyle = l.good === 4 ? '#f2efe6' : '#c3bcae'; g.fillRect(-0.55, -0.17, 0.8, 0.34); g.fillStyle = '#f4ead0'; g.beginPath(); g.moveTo(0.3, -0.5); g.lineTo(0.42, 0.5); g.lineTo(-0.25, 0); g.closePath(); g.fill(); /* sail, so a boat reads as a boat from far up */
      }
    }
  }
  groups() { return { fish: [...this.fish, ...this.run], heron: this.herons, beaver: this.beavers, deer: this.deer, wolf: this.wolves }; }
  has(q) { return Object.values(this.groups()).some(l => l.includes(q)); }
  // nearest animal within r cells; big ones win ties with fish
  find(x, y, r, only) {
    let best = null, bd = r;
    for (const [kind, l] of Object.entries(this.groups())) { if (only && kind !== only) continue; for (const q of l) { const d = Math.hypot(q.x - x, q.y - y) + (kind === 'fish' && !only ? r * 0.25 : 0); if (d < bd) { bd = d; best = { kind, q }; } } }
    return best;
  }
  mark(x, y, r) { const { g } = this; if (!this.pen(x, y, 0, 1, 1)) return; const u = Math.max(1, this.o.k); g.lineWidth = 1.6 / u; g.strokeStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.arc(0, 0, Math.max(r, 11 / u), 0, TAU); g.stroke(); g.lineWidth = 1 / u; g.strokeStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.arc(0, 0, Math.max(r, 11 / u) + 1.3 / u, 0, TAU); g.stroke(); }
  // Valleys on the big map: yours outlined, ones you could open dashed.
  plots() {
    const { g, o, d } = this;
    for (const p of o.plots || []) {
      const X = (0 - o.cam.x) * o.k + this.w / 2, Y = (p.y - o.cam.y) * o.k + this.h / 2, W = o.W * o.k, H = o.H * o.k; g.setTransform(d, 0, 0, d, 0, 0);
      g.globalAlpha = p.state === 'shut' ? 0.45 : 0.95; g.setLineDash(p.state === 'open' ? [] : [6, 5]); g.strokeStyle = '#fff7df'; g.lineWidth = p.here ? 2.5 : 1.5; g.strokeRect(X, Y, W, H); g.setLineDash([]);
      g.font = '600 13px Palatino,"Palatino Linotype","Book Antiqua",Georgia,serif'; g.textAlign = 'center'; const lines = p.text.split('\n'); lines.forEach((l, k) => { const y = Math.min(Y + H - 24, Math.max(Y + H / 2, 84)) + (k - (lines.length - 1) / 2) * 17; g.lineWidth = 3.5; g.strokeStyle = 'rgba(20,26,24,.75)'; g.strokeText(l, X + W / 2, y); g.fillStyle = '#fff'; g.fillText(l, X + W / 2, y); }); g.globalAlpha = 1;
    }
  }
  // place the pen at a land position; size in cells, never smaller than `min` css px
  pen(x, y, a, size, min) {
    const { o, d } = this, X = (x - o.cam.x) * o.k + this.w / 2, Y = (y - o.cam.y) * o.k + this.h / 2, s = Math.max(size * o.k, min) * d;
    if (X < -40 || Y < -40 || X > this.w + 40 || Y > this.h + 40) return 0;
    const co = Math.cos(a) * s, si = Math.sin(a) * s; this.g.setTransform(co, si, -si, co, X * d, Y * d); return s / d;
  }
  oval(x, y, a, b, fill) { const { g } = this; g.fillStyle = fill; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, TAU); g.fill(); }
  line(p, w, col) { const { g } = this; g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(p[0], p[1]); for (let k = 2; k < p.length; k += 2) g.lineTo(p[k], p[k + 1]); g.stroke(); }
  at(x, y) { const { W, H } = this.o; return Math.max(1, Math.min(H - 3, Math.round(y))) * W + Math.max(1, Math.min(W - 2, Math.round(x))); }

  shade(i) { const { f, W } = this.o; return Math.max(f.tree[i], f.tree[i - 1], f.tree[i + 1], f.tree[i - W] || 0, f.tree[i + W] || 0); }
  // sort the river into good lies for fish and shallows for herons
  look() {
    const { f, W, H, big } = this.o, D = big ? 2 : 1, pool = [], wade = []; this.spotT = this.t;
    for (let y = 6; y < H - 6; y++) for (let x = 3 + y % 2; x < W - 3; x += 2) {
      const i = y * W + x, h = f.h[i];
      if (h > 0.2 * D) { pool.push(i); if (f.reed[i] + f.tree[i + 2] + f.tree[i - 2] > 0.3) pool.push(i, i); }
      else if (h > 0.02 && h < 0.16 * D && (f.h[i + 3] > 0.2 * D || f.h[i - 3] > 0.2 * D || f.h[i + 3 * W] > 0.2 * D)) wade.push(i);
    }
    this.spots = { pool, wade };
  }
  pick(list) { const i = list[Math.random() * list.length | 0], W = this.o.W; return i === undefined ? null : { x: i % W + Math.random() - 0.5, y: (i / W | 0) + Math.random() - 0.5 }; }
  scared(q, r) { const b = this.o.touch; return b && Math.hypot(b.x - q.x, b.y - q.y) < r ? Math.atan2(q.y - b.y, q.x - b.x) : null; }

  // ---- fish: hold against the current, dart now and then, scatter from a finger ----
  fishShape(col, wag) { const { g } = this; g.fillStyle = col; g.beginPath(); g.moveTo(0.5, 0); g.quadraticCurveTo(0.15, -0.2, -0.25, -0.05); g.lineTo(-0.52, -0.16 + wag); g.lineTo(-0.52, 0.16 + wag); g.lineTo(-0.25, 0.05); g.quadraticCurveTo(0.15, 0.2, 0.5, 0); g.fill(); }
  swim() {
    const { o, fish, dt, t } = this, { f, W } = o, want = Math.min(60, Math.round(o.s.fish)), D = o.big ? 2 : 1;
    while (fish.length > want) fish.pop();
    while (fish.length < want) { const p = this.pick(this.spots.pool); if (!p) break; fish.push({ ...p, a: -1.57, v: 0, n: Math.random() * 99, al: 0, go: 0 }); }
    for (const q of fish) {
      const i = this.at(q.x, q.y), u = f.u[i], v = f.v[i], sp = Math.hypot(u, v), fear = this.scared(q, 12);
      if (f.h[i] < 0.09 * D) { q.al -= dt * 2; if (q.al <= 0) { const p = this.pick(this.spots.pool); if (p) Object.assign(q, p); q.al = 0; } }
      else q.al = Math.min(1, q.al + dt);
      if (fear !== null) { q.a = fear; q.v = 16; } else if ((q.go -= dt) < 0) { q.go = 1 + Math.random() * 5; q.v = 2 + Math.random() * 5; q.a += (Math.random() - 0.5) * 1.6; }
      if (sp > 0.05 && q.v < 3) q.a = turn(q.a, Math.atan2(-v, -u), Math.min(1, dt * 3));
      q.v *= Math.exp(-dt * 2.2);
      const nx = q.x + Math.cos(q.a) * q.v * dt, ny = q.y + Math.sin(q.a) * q.v * dt;
      if (f.h[this.at(nx, ny)] > 0.12 * D) { q.x = nx; q.y = ny; } else { q.a += 2; q.v *= 0.5; }
      const size = o.big ? 5 : 1.5 + hash(q.n | 0) * 0.5;
      if (this.pen(q.x, q.y, q.a, size, 6)) { const wag = 0.1 * Math.sin(t * (6 + q.v * 2) + q.n); this.g.globalAlpha = q.al * 0.8; this.fishShape('rgb(14,30,30)', wag); this.g.globalAlpha = q.al * 0.55; this.line([-0.15, -0.03, 0.3, -0.03], 0.06, 'rgb(170,190,165)'); }
    }
    this.g.globalAlpha = 1;
  }
  salmon() {
    const { o, run, dt, t } = this, { f, W, H } = o, want = o.s.run;
    while (run.length > want) run.pop();
    if (run.length < want && Math.random() < 0.15) { const l = this.spots.pool.filter(i => i > W * (H - 40)); const p = this.pick(l); if (p) run.push({ ...p, a: -1.57, n: Math.random() * 99, stuck: 0 }); }
    for (const q of run) {
      const i = this.at(q.x, q.y), sp = Math.hypot(f.u[i], f.v[i]); q.a = turn(q.a, sp > 0.05 ? Math.atan2(-f.v[i], -f.u[i]) : -1.57, dt * 4);
      let ok = 0; for (const e of [0, 0.5, -0.5, 1.1, -1.1, 1.8, -1.8]) { const nx = q.x + Math.cos(q.a + e) * 7 * dt, ny = q.y + Math.sin(q.a + e) * 7 * dt; if (f.h[this.at(nx + Math.cos(q.a + e), ny + Math.sin(q.a + e))] > 0.07) { q.x = nx; q.y = ny; q.a += e * 0.15; ok = 1; break; } }
      q.stuck = ok ? 0 : q.stuck + dt;
      if (q.y < 7 || q.stuck > 3) { const p = this.pick(this.spots.pool.filter(i => i > W * (H - 40))); if (p) Object.assign(q, p); q.stuck = 0; }
      if (this.pen(q.x, q.y, q.a, 2.1, 8)) this.fishShape('rgb(196,84,62)', 0.13 * Math.sin(t * 14 + q.n));
    }
  }

  // ---- heron: stands still for ages, strikes, flies to the next shallow ----
  wade() {
    const { o, herons, dt, t } = this, { f } = o, want = o.s.heron;
    while (herons.length > want) herons.pop();
    while (herons.length < want) { const p = this.pick(this.spots.wade); if (!p) break; herons.push({ ...p, a: Math.random() * 6, wait: 8 + Math.random() * 14, to: null, n: Math.random() * 99, jab: 0 }); }
    for (const q of herons) {
      const i = this.at(q.x, q.y), fear = this.scared(q, 14);
      if (!q.to && ((q.wait -= dt) < 0 || fear !== null || f.h[i] > 0.35 * (o.big ? 2 : 1))) { q.to = this.pick(this.spots.wade); q.wait = 10 + Math.random() * 16; }
      if (q.to) {
        const dx = q.to.x - q.x, dy = q.to.y - q.y, L = Math.hypot(dx, dy); q.a = turn(q.a, Math.atan2(dy, dx), dt * 5);
        if (L < 0.8) q.to = null; else { q.x += dx / L * Math.min(L, 17 * dt); q.y += dy / L * Math.min(L, 17 * dt); }
        const b = Math.sin(t * 7 + q.n), S = o.big ? 9 : 5; this.g.globalAlpha = 0.25; if (this.pen(q.x + 2.5, q.y + 3, q.a, S, 15)) this.wings(b, 'black'); this.g.globalAlpha = 1; if (this.pen(q.x, q.y, q.a, S, 15)) { this.wings(b, '#dfe5e6'); this.line([0, 0, 0.42, 0], 0.09, '#f3f4ef'); this.line([0.42, 0, 0.6, 0], 0.05, '#dba33a'); }
        continue;
      }
      q.jab = Math.max(0, q.jab - dt * 3); if (dt && Math.random() < 0.004) q.jab = 1;
      const S = o.big ? 7 : 3.2, n = 0.3 + 0.35 * q.jab; this.g.globalAlpha = 0.3; if (this.pen(q.x + 0.8, q.y + 0.9, q.a, S, 10)) this.oval(-0.1, 0, 0.32, 0.13, 'black'); this.g.globalAlpha = 1;
      if (this.pen(q.x, q.y, q.a, S, 10)) { this.oval(-0.15, 0, 0.32, 0.15, '#c3ccd0'); this.oval(-0.25, 0, 0.18, 0.08, '#7f8d95'); this.line([0.12, 0, n, 0.03], 0.09, '#f3f4ef'); this.line([n, 0.03, n + 0.22, 0.03], 0.05, '#dba33a'); }
    }
  }
  wings(b, col) { const { g } = this, y = 0.62 - 0.2 * Math.abs(b), x = 0.12 * b; g.fillStyle = col; g.beginPath(); g.moveTo(0.16, 0); g.quadraticCurveTo(0.12 + x, -y * 0.6, -0.12 + x, -y); g.quadraticCurveTo(-0.14, -y * 0.4, -0.2, 0); g.quadraticCurveTo(-0.14, y * 0.4, -0.12 + x, y); g.quadraticCurveTo(0.12 + x, y * 0.6, 0.16, 0); g.fill(); }

  // ---- beavers: dams, lodges, stumps, and the animals ----
  dams() {
    const { o } = this, { f, s, W } = o;
    for (const [x, y] of s.stump) { const i = this.at(x, y); if (f.h[i] > 0.06 || f.tree[i] > 0.3) continue; if (this.pen(x, y, 0, 1, 2.5)) { this.oval(0, 0, 0.45, 0.45, '#5b4630'); this.oval(0, 0, 0.3, 0.3, '#d9b987'); } }
    for (const d of [...s.bv.map(c => c.dam).filter(Boolean), ...s.old]) {
      const l = spine(d), L = l.length, n = Math.round(L * 6.3 * Math.min(1, d.p));
      for (let k = 0; k < n; k++) {
        const r1 = hash(k + d.x * 7), r2 = hash(k * 3.7 + d.y), r3 = hash(k * 9.1 + 5), m = Math.min(L - 2, k % (L - 1)), p = l[m], q = l[m + 1], a = Math.atan2(q[1] - p[1], q[0] - p[0]), off = (r2 - 0.5) * 2.1, x = p[0] + (q[0] - p[0]) * r1 - Math.sin(a) * off, y = p[1] + (q[1] - p[1]) * r1 + Math.cos(a) * off;
        if (f.z[this.at(x, y)] > d.crest + 0.12) continue; // silted over
        if (this.pen(x, y, a + (r3 - 0.5) * 1.5, 1.9, 5)) this.line([-0.5, 0, 0.5, 0], 0.17, ['#4a3622', '#6b4f31', '#8d6f49', '#3a2c1e'][k % 4]);
      }
    }
    for (const c of s.bv) if (c.dam && c.dam.p > 0.5) {
      if (this.pen(c.x + 0.6, c.y + 0.7, 0, 4, 10)) this.oval(0, 0, 0.5, 0.45, 'rgba(0,0,0,.3)');
      for (let k = 0; k < 34; k++) { const r = 1.7 * (1 - k / 40), an = hash(k + c.x) * TAU; if (this.pen(c.x + Math.cos(an) * r * 0.7, c.y + Math.sin(an) * r * 0.7, an + 1.2 + hash(k) * 0.7, 1.8, 4.5)) this.line([-0.5, 0, 0.5, 0], 0.2, ['#54402a', '#775a3a', '#947650', '#64492d'][k % 4]); }
    }
  }
  beaver() {
    const { o, beavers, dt, t } = this, { s, f, sky } = o, out = sky.winter > 0.3 ? 0 : 1, list = []; for (const c of s.bv) if (c.dam) for (let k = 0; k < Math.min(3, c.fam) * out; k++) list.push(c);
    while (beavers.length > list.length) beavers.pop();
    list.forEach((c, k) => {
      const q = beavers[k] ??= { x: c.x, y: c.y, a: 0, n: Math.random() * 99, wait: k * 2 };
      if (Math.hypot(q.x - c.x, q.y - c.y) > 45) { q.x = c.x; q.y = c.y; q.to = null; }
      if (!q.to) { if ((q.wait -= dt) < 0) { const r = Math.random(), l = spine(c.dam), m = r < 0.2 ? l[0] : r < 0.4 ? l[l.length - 1] : l[Math.random() * l.length | 0]; q.to = r < 0.55 ? { x: m[0], y: m[1], load: 1 } : r < 0.8 && c.tx ? { x: c.tx, y: c.ty } : { x: c.x + (Math.random() - 0.5) * 14, y: c.y + (Math.random() - 0.5) * 14 }; } }
      else { const dx = q.to.x - q.x, dy = q.to.y - q.y, L = Math.hypot(dx, dy); q.a = turn(q.a, Math.atan2(dy, dx) + 0.3 * Math.sin(t + q.n), dt * 3); if (L < 1) { q.wait = 2 + Math.random() * 4; q.load = 0; q.to = null; } else { q.load = q.to.load; const v = f.h[this.at(q.x, q.y)] > 0.08 ? 4.5 : 2.2; q.x += dx / L * v * dt; q.y += dy / L * v * dt; } }
      const wet = f.h[this.at(q.x, q.y)] > 0.08;
      // beaver: near-black, round, low, with a broad paddle tail
      if (this.pen(q.x, q.y, q.a, 2.1, 9)) {
        if (wet && q.to) this.line([-1.3, -0.5, 0.45, 0, -1.3, 0.5], 0.07, 'rgba(235,245,240,.6)');
        const fl = 0.05 * Math.sin(t * 5 + q.n); this.oval(-0.62, fl, 0.27, 0.17, '#15110f'); this.line([-0.8, fl - 0.08, -0.5, fl + 0.08], 0.025, '#4b433d'); this.line([-0.8, fl + 0.08, -0.5, fl - 0.08], 0.025, '#4b433d');
        this.oval(-0.02, 0, 0.4, 0.33, '#2b1c13'); this.oval(-0.04, 0, 0.24, 0.17, '#46301f'); this.oval(0.36, 0, 0.19, 0.2, '#3a2617'); this.oval(0.3, -0.17, 0.05, 0.05, '#15110f'); this.oval(0.3, 0.17, 0.05, 0.05, '#15110f');
        if (q.load) this.line([0.52, -0.75, 0.52, 0.75], 0.12, '#c39a63');
      }
    });
  }

  // ---- deer and wolves ----
  herdTo(list, want, home, spread, speed, make, min) {
    const { o, dt } = this, { f } = o;
    while (list.length > want) list.pop();
    while (list.length < want) list.push({ x: home.x + (Math.random() - 0.5) * spread * 2, y: home.y + (Math.random() - 0.5) * spread * 2, a: Math.random() * 6, wait: 0, n: Math.random() * 99, ox: 0, oy: 0, v: 0 });
    list.forEach((q, k) => {
      if (Math.hypot(q.x - home.x, q.y - home.y) > 40) { q.x = home.x + (Math.random() - 0.5) * spread; q.y = home.y + (Math.random() - 0.5) * spread; }
      if ((q.wait -= dt) < 0) { q.wait = 3 + Math.random() * 7; for (let e = 0; e < 8; e++) { const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * spread * (1 + e * 0.12); q.ox = Math.cos(a) * r; q.oy = Math.sin(a) * r; const i = this.at(home.x + q.ox, home.y + q.oy); if (this.shade(i) < 0.15 && f.h[i] < 0.08) break; } }
      const fear = this.scared(q, 18); let tx = home.x + q.ox, ty = home.y + q.oy; if (fear !== null) { tx = q.x + Math.cos(fear) * 20; ty = q.y + Math.sin(fear) * 20; q.run = 1.5; } q.run = Math.max(0, (q.run || 0) - dt);
      const dx = tx - q.x, dy = ty - q.y, L = Math.hypot(dx, dy), v = L < 0.6 ? 0 : Math.min(q.run ? speed * 3 : speed * (1 + L / 9), L * 2);
      if (v) { q.a = turn(q.a, Math.atan2(dy, dx), dt * 4); q.x = Math.max(2, Math.min(o.W - 3, q.x + dx / L * v * dt)); q.y = Math.max(2, Math.min(o.H - 4, q.y + dy / L * v * dt)); } q.v = v;
      q.vis = (q.vis ?? 1) + ((this.shade(this.at(q.x, q.y)) > 0.15 ? 0.22 : 1) - (q.vis ?? 1)) * Math.min(1, 0.02 + dt * 4); // half hidden under trees
      make(q, k, min);
    });
  }
  legs(q, l, w, col) { const s = q.v > 0.3 ? Math.sin(this.t * (5 + q.v) + q.n) * 0.14 : 0; for (const [x, y, m] of [[0.2, -1, 1], [0.2, 1, -1], [-0.25, -1, -1], [-0.25, 1, 1]]) this.line([x, y * 0.1, x + s * m, y * l], w, col); }
  graze() {
    const { o, t } = this, d = o.s.deer; if (!d) { this.deer.length = 0; return; }
    // deer: pale, long-legged and slim, with a white rump; fawns are spotted, stags carry antlers
    const snow = o.sky.winter * o.sky.snow > 0.3, body = snow ? '#a48a6d' : '#d79a5b', dark = snow ? '#6d5a47' : '#a5683a';
    this.herdTo(this.deer, d.n, d, 3 + Math.sqrt(d.n) * 2, 2.2, (q, k) => {
      const buck = k % 4 === 0, fawn = k % 5 === 4, S = fawn ? 2.1 : 3.1, m = fawn ? 8 : 11; this.g.globalAlpha = 0.3 * q.vis; if (this.pen(q.x + 0.9, q.y + 1, q.a, S, m)) this.oval(0, 0, 0.45, 0.15, 'black'); this.g.globalAlpha = q.vis;
      if (!this.pen(q.x, q.y, q.a, S, m)) return; this.legs(q, 0.27, 0.05, dark); this.oval(-0.06, 0, 0.36, 0.125, body); this.oval(-0.38, 0, 0.09, 0.1, '#fffaf0');
      if (fawn) for (let j = 0; j < 6; j++) this.oval(-0.25 + 0.08 * j, j % 2 ? 0.05 : -0.05, 0.022, 0.022, '#fff6e2');
      const e = q.v < 0.3 ? 0.1 * Math.sin(t * 0.7 + q.n) : 0; this.line([0.24, 0, 0.47, e], 0.09, body); this.oval(0.53, e, 0.1, 0.055, dark); this.line([0.46, e - 0.13, 0.48, e, 0.46, e + 0.13], 0.045, body);
      if (buck && o.sky.p > 0.3) { this.line([0.5, e - 0.04, 0.42, e - 0.26, 0.62, e - 0.34], 0.045, '#f4e6c6'); this.line([0.5, e + 0.04, 0.42, e + 0.26, 0.62, e + 0.34], 0.045, '#f4e6c6'); }
    });
  }
  hunt() {
    const f = this.o.s.wolf; if (!f) { this.wolves.length = 0; return; }
    this.herdTo(this.wolves, f.n, f, f.hunt ? 6 : 4, 3, q => { this.g.globalAlpha = 0.3 * q.vis; if (this.pen(q.x + 0.6, q.y + 0.7, q.a, 2.2, 8)) this.oval(0, 0, 0.45, 0.14, 'black'); this.g.globalAlpha = q.vis; if (!this.pen(q.x, q.y, q.a, 2.2, 8)) return; this.legs(q, 0.2, 0.06, '#33363a'); this.line([-0.35, 0, -0.66, 0.05 * Math.sin(this.t * 3 + q.n)], 0.1, '#3c4045'); this.oval(-0.03, 0, 0.37, 0.13, '#6f747a'); this.oval(-0.06, 0, 0.26, 0.06, '#3c4045'); this.oval(0.42, 0, 0.14, 0.09, '#858a8f'); this.line([0.5, 0, 0.6, 0], 0.06, '#2a2c2f'); });
  }
  // Prints last in snow and soft ground, so you can see who came by while you were away.
  tracks() {
    const { o } = this, { f, s } = o, snow = o.sky.winter * Math.min(1, o.sky.snow * 1.6);
    for (const [x, y, kind, at, a] of s.tr) {
      const i = this.at(x, y); if (f.h[i] > 0.03 || f.tree[i] > 0.4) continue; const soft = Math.max(snow > 0.25 ? 1 : 0, 1 - f.veg[i] * 1.6), al = soft * (1 - (o.step - at) / 5000) * 0.55; if (al < 0.06) continue;
      const S = this.pen(x, y, a, 1, 2.6); if (!S) continue; this.g.globalAlpha = al;
      for (let k = 0; k < 6; k++) { const px = (k - 2.5) * 0.7, py = (k % 2 ? 0.3 : -0.3) + 0.2 * (hash(k + x) - 0.5); if (kind) this.oval(px, py, 0.17, 0.15, '#2a2f36'); else { this.oval(px, py - 0.07, 0.15, 0.05, '#2e2a26'); this.oval(px, py + 0.07, 0.15, 0.05, '#2e2a26'); } }
    }
    this.g.globalAlpha = 1;
  }

  // ---- geese: rest on the delta all winter, cross the valley coming and going ----
  geese() {
    const { o, t } = this, n = o.s.geese, spots = o.rest; if (!n || !spots || !spots.length) return;
    for (let k = 0; k < n; k++) {
      const flock = k / 14 | 0, c = spots[(hash(flock * 3 + o.sky.year) * spots.length) | 0], up = hash(flock + (t / 14 | 0) * 7.7) > 0.72;
      if (up) { const r = 16 + flock * 3, an = t * 0.5 + flock * 2, row = (k % 14) - 7, x = c[0] + Math.cos(an) * r + row * Math.cos(an) * 2.2 - Math.abs(row) * 1.4 * -Math.sin(an), y = c[1] + Math.sin(an) * r + row * Math.sin(an) * 2.2 - Math.abs(row) * 1.4 * Math.cos(an); if (this.pen(x, y, an + 1.57, 3, 5)) this.wings(Math.sin(t * 9 + k), '#2f2d2a'); }
      else { const x = c[0] + (hash(k) - 0.5) * 17, y = c[1] + (hash(k + 50) - 0.5) * 13; if (this.pen(x, y, hash(k + 9) * TAU + 0.3 * Math.sin(t * 0.3 + k), 2.4, 3.8)) { this.oval(-0.1, 0, 0.42, 0.26, '#5f564b'); this.oval(0.35, 0, 0.16, 0.12, '#f1ede2'); } }
    }
  }
  migrate() {
    const { o, dt } = this, p = o.sky.p, dir = p > 0.6 && p < 0.72 ? 1 : p < 0.1 ? -1 : 0;
    if (this.skein) { const q = this.skein; q.y += q.dir * dt * (o.world ? 45 : 24); q.x += dt * 2; if (q.y < q.a || q.y > q.b) this.skein = null; }
    const flock = o.s.geese || (dir < 0 && o.s.geeseWas) || 0;
    if (!this.skein && dir && flock && dt && Math.random() < dt * 0.25) { const top = o.world ? -330 - o.oy : -25, end = o.world ? 500 - o.oy : o.H + 25; this.skein = { x: o.W * (0.25 + Math.random() * 0.5), y: dir > 0 ? top : end, a: top - 1, b: end + 1, dir, n: Math.max(5, Math.min(23, flock / 4 | 0)) }; }
    if (!this.skein) return; const q = this.skein, gap = o.world ? 5 : 3.6;
    for (let k = 0; k < q.n; k++) { const side = k % 2 ? 1 : -1, r = (k + 1) / 2 | 0, x = q.x + side * r * gap * 0.8, y = q.y - q.dir * r * gap, b = Math.sin(this.t * 8 + r * 0.7 + side); if (!o.world) { this.g.globalAlpha = 0.22; if (this.pen(x + 4, y + 5, q.dir * 1.57, 4, 9)) this.wings(b, 'black'); this.g.globalAlpha = 1; } if (this.pen(x, y, q.dir * 1.57, o.world ? 5 : 4, o.world ? 6 : 9)) { this.wings(b, '#4d463e'); this.line([0, 0, 0.42, 0], 0.09, '#2b2825'); } }
  }
}
