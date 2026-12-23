// Genera public/models/spine.bin: once piezas esculpidas con campos de distancia y convertidas a malla.
// Solo hace falta si se quiere cambiar la anatomia:  node tools/bake-spine.mjs
import { writeFileSync } from 'node:fs';

const { min, max, abs, hypot, floor } = Math;
const clamp = (v, a, b) => min(b, max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
const smax = (a, b, k) => -smin(-a, -b, k);

const hash = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
const noise = (x, y, z) => {
  const i = floor(x), j = floor(y), k = floor(z); let u = x - i, v = y - j, w = z - k;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const L = (a, b, t) => a + (b - a) * t;
  return L(L(L(hash(i, j, k), hash(i + 1, j, k), u), L(hash(i, j + 1, k), hash(i + 1, j + 1, k), u), v),
    L(L(hash(i, j, k + 1), hash(i + 1, j, k + 1), u), L(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), u), v), w) - 0.5;
};
// Irregularidad natural: rompe la simetria perfecta
const organic = (q, s, amp = 1) => amp * (0.042 * noise(q[0] * 2.3 + s, q[1] * 2.3, q[2] * 2.3) + 0.014 * noise(q[0] * 5.5 + s, q[1] * 5.5, q[2] * 5.5));

// Capsula con seccion ovalada: e = estiramiento por eje (mayor que 1 aplana)
const cap = (p, a, b, ra, rb = ra, e = [1, 1, 1]) => {
  const bx = (b[0] - a[0]) * e[0], by = (b[1] - a[1]) * e[1], bz = (b[2] - a[2]) * e[2];
  const px = (p[0] - a[0]) * e[0], py = (p[1] - a[1]) * e[1], pz = (p[2] - a[2]) * e[2];
  const t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz), 0, 1);
  return (hypot(px - bx * t, py - by * t, pz - bz * t) - (ra + (rb - ra) * t)) / max(e[0], e[1], e[2]);
};
const ell = (p, c, r) => {
  const x = p[0] - c[0], y = p[1] - c[1], z = p[2] - c[2];
  const k0 = hypot(x / r[0], y / r[1], z / r[2]), k1 = hypot(x / r[0] ** 2, y / r[1] ** 2, z / r[2] ** 2);
  return k1 < 1e-6 ? -min(...r) : (k0 * (k0 - 1)) / k1;
};
// Cuerpo vertebral: cintura concava, labio en los bordes y platillo hundido
const body = (p, { w, d, h, waist, lip = 0.035, dent = 0.12 }) => {
  const x = p[0], z = p[2], m = min(w, d), n = clamp(p[1] / h, -1, 1), r = 0.06;
  const rho = (Math.pow(Math.pow(abs(x / w), 2.3) + Math.pow(abs(z / d), 2.3), 1 / 2.3));
  const dr = (rho - 1) * m + waist * (1 - n * n) - lip * smooth(0.6, 0.95, abs(n)) + r;
  const dy = abs(p[1]) - h + 0.05 * (1 - min(rho, 1) ** 2) + r;
  const s = min(max(dr, dy), 0) + hypot(max(dr, 0), max(dy, 0)) - r;
  return smax(s, -(hypot(x / 1.5, z + d + 0.34) - 0.34 - dent), 0.12); // cara posterior concava
};
const canalCut = (s, p, cz, rx, rz, k = 0.06) => smax(s, -(hypot(p[0] / rx, (p[2] - cz) / rz) - 1) * min(rx, rz), k);

const lumbar = (o = {}) => (q) => {
  const p = [abs(q[0]), q[1], q[2]], w = 1.0, d = 0.7, h = 0.52, B = -d;
  let s = body(p, { w, d, h, waist: 0.13, lip: 0.045 });
  const tl = o.trans ?? 1.62, sp = o.spin ?? 1;
  let a = cap(p, [0.56, 0.2, B + 0.25], [0.6, 0.18, B - 0.4], 0.2, 0.19, [1.25, 0.85, 1]);
  a = smin(a, cap(p, [0.56, 0.06, B - 0.42], [0.04, -0.2, B - 0.92], 0.15, 0.16, [1, 0.58, 1.15]), 0.14);
  a = smin(a, cap(p, [0.62, 0.14, B - 0.42], [0.66, 0.6, B - 0.5], 0.19, 0.16, [1.25, 0.95, 0.95]), 0.12);
  a = smin(a, ell(p, [0.76, 0.52, B - 0.6], [0.13, 0.2, 0.17]), 0.1);
  a = smin(a, cap(p, [0.44, -0.12, B - 0.64], [0.4, -0.72, B - 0.7], 0.18, 0.15, [1.05, 0.9, 1.15]), 0.13);
  a = smin(a, cap(p, [0.64, 0.16, B - 0.36], [tl, 0.24, B - 0.56], 0.2, 0.13, [1, 0.95, 1.9]), 0.16);
  a = smin(a, ell(p, [tl, 0.24, B - 0.57], [0.15, 0.17, 0.085]), 0.1);
  // Apofisis espinosa en hacha
  const e = -B + 0.85, L = 0.78 * sp;
  a = smin(a, cap(p, [0, -0.12, -e], [0, -0.2, -e - L], 0.25, 0.27, [3.1, 0.95, 1]), 0.13);
  a = smin(a, cap(p, [0, 0.0, -e - L - 0.12], [0, -0.42, -e - L - 0.06], 0.105, 0.13), 0.13);
  s = smin(s, a, 0.13);
  s = canalCut(s, p, B - 0.33, 0.44, 0.33);
  return s + organic(q, 3 + tl * 10);
};

const thoracic = (o) => (q) => {
  const p = [abs(q[0]), q[1], q[2]], w = 0.72, d = 0.66, h = 0.42, B = -d;
  let s = body(p, { w, d, h, waist: 0.095, lip: 0.035, dent: 0.08 });
  s = smin(s, ell(p, [0.6, 0.27, B + 0.2], [0.17, 0.13, 0.17]), 0.1); // carilla costal
  let a = cap(p, [0.42, 0.22, B + 0.2], [0.46, 0.2, B - 0.36], 0.155, 0.15, [1.2, 0.85, 1]);
  a = smin(a, cap(p, [0.44, 0.02, B - 0.4], [0.03, -0.2, B - 0.74], 0.14, 0.15, [1, 0.5, 1.2]), 0.13);
  a = smin(a, cap(p, [0.4, 0.16, B - 0.42], [0.38, 0.56, B - 0.46], 0.15, 0.12, [0.9, 1, 1.7]), 0.1);
  a = smin(a, cap(p, [0.36, -0.12, B - 0.56], [0.33, -0.55, B - 0.6], 0.15, 0.12, [0.9, 1, 1.6]), 0.1);
  const T = o.trans;
  a = smin(a, cap(p, [0.5, 0.12, B - 0.42], T, 0.16, 0.13, [1, 0.95, 1.1]), 0.15);
  a = smin(a, ell(p, T, [0.17, 0.21, 0.15]), 0.1);
  a = smax(a, -ell(p, [T[0] + 0.05, T[1] + 0.04, T[2] + 0.23], [0.13, 0.13, 0.12]), 0.06); // carilla para la costilla
  const [sy, sz] = o.spin;
  a = smin(a, cap(p, [0, -0.12, B - 0.66], [0, sy, B + sz], 0.22, 0.13, [1.9, 1, 1]), 0.14);
  a = smin(a, ell(p, [0, sy - 0.02, B + sz], [0.105, 0.13, 0.13]), 0.1);
  s = smin(s, a, 0.12);
  s = canalCut(s, p, B - 0.27, 0.33, 0.28);
  return s + organic(q, 40 + sy * 9, 0.9);
};

const cervical = (o) => (q) => {
  const p = [abs(q[0]), q[1], q[2]], w = 0.6, d = 0.42, h = 0.25, B = -d;
  let s = body(p, { w, d, h, waist: 0.05, lip: 0.03, dent: 0.03 });
  s = smin(s, cap(p, [0.52, 0.22, 0.05], [0.52, 0.27, -0.26], 0.085, 0.1), 0.1); // apofisis unciformes
  if (o.dens) {
    s = smin(s, cap(p, [0, 0.1, 0], [0, 0.92, 0.02], 0.27, 0.19), 0.16);
    s = smin(s, ell(p, [0, 0.86, 0.02], [0.23, 0.22, 0.22]), 0.08);
    s = smin(s, ell(p, [0.52, 0.27, -0.12], [0.36, 0.13, 0.33]), 0.14);
  }
  // Transversa con sus dos tuberculos y el agujero de la arteria vertebral
  let a = cap(p, [0.5, -0.02, -0.02], [1.04, -0.1, -0.06], 0.11, 0.1, [1, 1, 1]);
  a = smin(a, cap(p, [0.6, 0.0, -0.46], [1.08, -0.1, -0.36], 0.12, 0.1), 0.07);
  a = smin(a, ell(p, [1.07, -0.12, -0.2], [0.09, 0.09, 0.2]), 0.08);
  a = smin(a, cap(p, [0.7, 0.2, B - 0.12], [0.7, -0.24, B - 0.26], 0.19, 0.18, [0.95, 1, 1.1]), 0.12);
  a = smin(a, cap(p, [0.66, 0.0, B - 0.26], [0.04, -0.06, B - 0.86], 0.1, 0.11, [1, 0.55, 1.1]), 0.12);
  const [sy, sz, fork] = o.spin;
  a = smin(a, cap(p, [0, -0.06, B - 0.8], [0, sy, B + sz], 0.17, 0.13, [1.5, 0.95, 1]), 0.13);
  if (fork) a = smin(a, cap(p, [0.03, sy + 0.02, B + sz + 0.05], [0.17, sy - 0.07, B + sz - 0.2], 0.1, 0.075), 0.08);
  else a = smin(a, ell(p, [0, sy, B + sz], [0.14, 0.14, 0.16]), 0.1);
  s = smin(s, a, 0.09);
  s = canalCut(s, p, B - 0.32, 0.44, 0.31);
  return s + organic(q, 70 + sz * 7, 0.7);
};

// Atlas: anillo sin cuerpo
const atlas = (q) => {
  const p = [abs(q[0]), q[1], q[2]];
  const ring = (cz, rx, rz, y, r, e) => { const l = hypot(p[0] / rx, (p[2] - cz) / rz); return hypot((l - 1) * min(rx, rz), (p[1] - y) * e) - r; };
  let s = ring(-0.42, 0.72, 0.84, 0, 0.115, 0.85);
  s = smin(s, ell(p, [0, 0, 0.44], [0.17, 0.16, 0.12]), 0.12);
  s = smin(s, ell(p, [0, 0.02, -1.29], [0.15, 0.13, 0.12]), 0.12);
  s = smin(s, ell(p, [0.64, 0.0, -0.12], [0.27, 0.27, 0.42]), 0.12);
  s = smax(s, -ell(p, [0.6, 0.42, -0.08], [0.22, 0.24, 0.42]), 0.06);
  let a = cap(p, [0.8, -0.02, -0.02], [1.3, -0.06, -0.2], 0.12, 0.11);
  a = smin(a, cap(p, [0.78, -0.02, -0.42], [1.3, -0.06, -0.26], 0.12, 0.12), 0.07);
  s = smin(s, a, 0.1);
  return s + organic(q, 91, 0.7);
};

const sacrum = (q) => {
  const p = [abs(q[0]), q[1], q[2]];
  let s = 1e3;
  for (let i = 0; i < 5; i++) {
    const t = i / 4, y = -0.05 - t * 2.05, z = -t * 1.0 + 0.62 * t * t * t, w = 0.95 * (1 - t * 0.66), d = 0.56 * (1 - t * 0.6);
    const l = [p[0], p[1] - y, p[2] - z];
    s = smin(s, body(l, { w, d, h: 0.29, waist: 0.035, lip: 0.03, dent: -0.1 }), 0.12);
    if (i < 4) s = smin(s, cap(p, [0, y + 0.02, z - d - 0.4 * (1 - t * 0.5)], [0, y - 0.24, z - d - 0.46 * (1 - t * 0.5)], 0.12, 0.14, [1.2, 1, 1]), 0.24);
    if (i < 4) s = smin(s, ell(p, [0.5 * (1 - t * 0.5), y - 0.1, z - d - 0.24 * (1 - t * 0.5)], [0.09, 0.16, 0.08]), 0.16);
  }
  const f = 1.25, wing = (a, b, ra, rb) => cap([p[0], p[1], p[2] * f], [a[0], a[1], a[2] * f], [b[0], b[1], b[2] * f], ra, rb) / f;
  s = smin(s, wing([1.12, -0.2, -0.32], [0.88, -1.0, -0.66], 0.55, 0.43), 0.28);
  s = smin(s, wing([0.88, -1.0, -0.66], [0.3, -2.1, -0.52], 0.41, 0.2), 0.28);
  s = smax(s, -ell(p, [1.86, -0.62, -0.42], [0.24, 0.62, 0.4]), 0.12); // superficie auricular
  s = smin(s, cap(p, [0.66, -0.3, -0.8], [0.58, 0.42, -0.88], 0.2, 0.14), 0.18);
  for (let i = 0; i < 4; i++) {
    const t = (i + 0.5) / 4, y = -0.05 - t * 2.05, z = -t * 1.0 + 0.62 * t * t * t;
    s = smax(s, -cap(p, [0.74 * (1 - t * 0.55), y, z + 0.9], [0.68 * (1 - t * 0.55), y, z - 1.2], 0.13 * (1 - t * 0.35)), 0.09);
  }
  for (let i = 0; i < 3; i++) s = smin(s, ell(p, [0, -2.52 - i * 0.24, -0.33 + i * 0.13], [0.2 - i * 0.045, 0.16, 0.15 - i * 0.03]), 0.07);
  return s + organic(q, 120, 1.15);
};

function mesh(sdf, lo, hi, cell) {
  const n = lo.map((l, i) => Math.ceil((hi[i] - l) / cell) + 1), [nx, ny, nz] = n;
  const f = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) f[id(i, j, k)] = sdf([lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell]);
  const vid = new Int32Array(f.length).fill(-1), P = [], I = [], E = [];
  for (let a = 0; a < 8; a++) for (let b = 0; b < 3; b++) if (!(a & (1 << b))) E.push([a, a | (1 << b)]);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const v = []; let m = 0;
    for (let c = 0; c < 8; c++) { v[c] = f[id(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]; if (v[c] < 0) m |= 1 << c; }
    if (m === 0 || m === 255) continue;
    let x = 0, y = 0, z = 0, cnt = 0;
    for (const [a, b] of E) if ((v[a] < 0) !== (v[b] < 0)) {
      const t = v[a] / (v[a] - v[b]);
      x += (a & 1) + t * ((b & 1) - (a & 1)); y += ((a >> 1) & 1) + t * (((b >> 1) & 1) - ((a >> 1) & 1)); z += (a >> 2) + t * ((b >> 2) - (a >> 2)); cnt++;
    }
    vid[id(i, j, k)] = P.length / 3;
    P.push(lo[0] + (i + x / cnt) * cell, lo[1] + (j + y / cnt) * cell, lo[2] + (k + z / cnt) * cell);
  }
  const quad = (a, b, c, d, flip) => { if (min(a, b, c, d) < 0) return; flip ? I.push(a, c, b, a, d, c) : I.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = f[id(i, j, k)] < 0;
    if (s !== f[id(i + 1, j, k)] < 0) quad(vid[id(i, j - 1, k - 1)], vid[id(i, j, k - 1)], vid[id(i, j, k)], vid[id(i, j - 1, k)], !s);
    if (s !== f[id(i, j + 1, k)] < 0) quad(vid[id(i - 1, j, k - 1)], vid[id(i - 1, j, k)], vid[id(i, j, k)], vid[id(i, j, k - 1)], !s);
    if (s !== f[id(i, j, k + 1)] < 0) quad(vid[id(i - 1, j - 1, k)], vid[id(i, j - 1, k)], vid[id(i, j, k)], vid[id(i - 1, j, k)], !s);
  }
  const N = [], A = [], e = 0.01; // normales del gradiente y oclusion ambiental
  for (let i = 0; i < P.length; i += 3) {
    const p = [P[i], P[i + 1], P[i + 2]];
    let g = [0, 1, 2].map((a) => { const u = [...p], w = [...p]; u[a] += e; w[a] -= e; return sdf(u) - sdf(w); });
    const l = hypot(...g) || 1; g = g.map((c) => c / l); N.push(...g);
    let o = 0, wt = 0;
    for (const [h, w] of [[0.06, 1], [0.15, 0.95], [0.32, 0.75], [0.6, 0.5]]) { o += w * clamp((h - sdf([p[0] + g[0] * h, p[1] + g[1] * h, p[2] + g[2] * h])) / h, 0, 1); wt += w; }
    A.push(1 - 0.9 * (o / wt));
  }
  return { P, N, A, I };
}

const t0 = Date.now();
const T = (o) => mesh(thoracic(o), [-1.45, -1.45, -2.7], [1.45, 0.85, 0.8], 0.047);
const C = (o, top = 0.55) => mesh(cervical(o), [-1.3, -0.6, -2.25], [1.3, top, 0.6], 0.038);
const L = (o) => mesh(lumbar(o), [-1.95, -1.0, -2.75], [1.95, 0.9, 0.85], 0.054);
const parts = {
  sacro: mesh(sacrum, [-2.1, -3.4, -1.9], [2.1, 0.85, 0.8], 0.057),
  lumbarBaja: L({ trans: 1.5, spin: 0.72 }), lumbar: L({ trans: 1.66, spin: 1 }),
  dorsalBaja: T({ trans: [0.86, 0.18, -1.32], spin: [-0.42, -1.42] }),
  dorsalMedia: T({ trans: [1.08, 0.24, -1.55], spin: [-1.12, -1.5] }),
  dorsalAlta: T({ trans: [1.18, 0.22, -1.38], spin: [-0.72, -1.72] }),
  cervicalBaja: C({ spin: [-0.24, -1.6, false] }), cervical: C({ spin: [-0.18, -1.14, true] }),
  axis: C({ spin: [-0.16, -1.24, true], dens: true }, 1.25),
  atlas: mesh(atlas, [-1.55, -0.45, -1.6], [1.55, 0.45, 0.7], 0.038),
};
// Formato: n, [nVert, nIdx]*n (uint32); por pieza y en diferencias: x,y,z,ao int16 planar, normal int8 planar, indices uint16
const list = Object.entries(parts), SCALE = 4, head = new Uint32Array(1 + list.length * 2); head[0] = list.length;
const chunks = [Buffer.from(head.buffer)];
list.forEach(([name, m], k) => {
  const nv = m.P.length / 3; if (nv > 65535) throw new Error('demasiados vertices');
  head[1 + k * 2] = nv; head[2 + k * 2] = m.I.length;
  const pos = new Int16Array(nv * 4), nor = new Int8Array(nv * 3), idx = new Uint16Array(m.I.length);
  for (let c = 0; c < 4; c++) { let pr = 0; for (let i = 0; i < nv; i++) { const v = c < 3 ? Math.round((m.P[i * 3 + c] / SCALE) * 32767) : Math.round(clamp(m.A[i], 0, 1) * 255); pos[c * nv + i] = v - pr; pr = v; } }
  for (let c = 0; c < 3; c++) { let pr = 0; for (let i = 0; i < nv; i++) { const v = Math.round(m.N[i * 3 + c] * 127); nor[c * nv + i] = v - pr; pr = v; } }
  let pr = 0; for (let i = 0; i < idx.length; i++) { idx[i] = m.I[i] - pr; pr = m.I[i]; }
  const pad = (b) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4)]);
  chunks.push(pad(Buffer.from(pos.buffer)), pad(Buffer.from(nor.buffer)), pad(Buffer.from(idx.buffer)));
  console.log(name, nv, 'vertices', m.I.length / 3, 'triangulos');
});
const out = Buffer.concat(chunks);
writeFileSync(new URL('../public/models/spine.bin', import.meta.url), out);
console.log((out.length / 1024).toFixed(0) + ' KB', Date.now() - t0 + ' ms');
