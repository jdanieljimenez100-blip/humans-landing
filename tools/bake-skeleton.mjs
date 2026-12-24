// Prepara public/models/skeleton.bin a partir de BodyParts3D 4.0 (partof, OBJ 99%).
// Uso: node tools/bake-skeleton.mjs <carpeta con los FJ*.obj y list.json>
// Fuente: BodyParts3D, (c) The Database Center for Life Science, CC BY 4.0. Modificado: huesos elegidos, simplificados y sombreados.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const DIR = process.argv[2], MUL = Number(process.argv[3] || 1), t0 = Date.now();
const list = JSON.parse(readFileSync(join(DIR, 'list.json'), 'utf8')).filter(([f]) => { const n = +f.match(/\d+/)[0]; return n >= 3152 && n <= 3395; });
const { hypot, max, min, sqrt, floor, round } = Math;

// Malla movil: 0 cabeza, 1-7 cervicales, 8 columna y pelvis, 9 torax, 10 brazos, 11 piernas. Zona: 0 cuello, 1 espalda alta, 2 lumbar, 3 pelvis, 4 resto
const ORD = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth', 'Eleventh', 'Twelfth'];
function classify(name, b) {
  const n = name.toLowerCase(), disc = /disk/.test(n), y = (b[2] + b[5]) / 2;
  const ord = ORD.findIndex((o) => n.includes(o.toLowerCase() + ' ')) + 1;
  if (/atlas/.test(n)) return { m: 1, z: 0, c: 0, t: 1500 };
  if (/axis/.test(n)) return { m: 2, z: 0, c: +disc, t: disc ? 220 : 1700 };
  if (/cervical/.test(n)) return { m: ord, z: 0, c: +disc, t: disc ? 220 : 1500 };
  if (/thoracic/.test(n)) return { m: 8, z: 1, c: +disc, t: disc ? 260 : 1500 };
  if (/lumbar/.test(n)) return { m: 8, z: 2, c: +disc, t: disc ? 380 : 1900 };
  if (disc) return { m: 8, z: y > 1080 ? 1 : 2, c: 1, t: 300 };
  if (/sacrum/.test(n)) return { m: 8, z: 3, c: 0, t: 4200 };
  if (/hip bone/.test(n)) return { m: 8, z: 3, c: 0, t: 4000 };
  if (/costal cartilage/.test(n)) return { m: 9, z: 1, c: 1, t: 260 };
  if (/ rib$/.test(n)) return { m: 9, z: 1, c: 0, t: 760 };
  if (/sternum|manubrium|xiphoid/.test(n)) return { m: 9, z: 1, c: 0, t: 700 };
  if (/scapula/.test(n)) return { m: 10, z: 1, c: 0, t: 2600 };
  if (/clavicle/.test(n)) return { m: 10, z: 4, c: 0, t: 700 };
  if (/humerus/.test(n)) return { m: 10, z: 4, c: 0, t: 1500 };
  if (/radius|ulna$/.test(n)) return { m: 10, z: 4, c: 0, t: 800 };
  if (/finger|thumb|metacarp|scaphoid|lunate|triquetral|pisiform|trapez|capitate|hamate/.test(n)) return { m: 10, z: 4, c: 0, t: 170 };
  if (/femur/.test(n)) return { m: 11, z: 4, c: 0, t: 2000 };
  if (/tibia|fibula/.test(n)) return { m: 11, z: 4, c: 0, t: 900 };
  if (/toe|metatars|calcaneus|talus|navicular|cuboid|cuneiform|patella/.test(n)) return { m: 11, z: 4, c: 0, t: 170 };
  const T = [[/mandible/, 5200], [/maxilla/, 4000], [/frontal/, 4600], [/parietal/, 2400], [/occipital/, 3400], [/temporal/, 3200], [/sphenoid/, 3600], [/ethmoid/, 2200], [/zygomatic/, 1000], [/nasal/, 260], [/hyoid/, 420], [/vomer|palatine|lacrimal/, 420]].find(([r]) => r.test(n));
  if (!T) console.log('sin clasificar:', name);
  return { m: 0, z: 4, c: 0, t: T ? T[1] : 400 };
}

function load(file) { // en unidades de 100 mm; frente = +Z, arriba = +Y
  const P = [], I = [], remap = [], key = new Map();
  for (const l of readFileSync(join(DIR, file), 'utf8').split('\n')) {
    if (l.startsWith('v ')) {
      const [, x, y, z] = l.trim().split(/\s+/).map(Number), k = `${x.toFixed(2)},${y.toFixed(2)},${z.toFixed(2)}`;
      let id = key.get(k); if (id === undefined) { id = P.length / 3; key.set(k, id); P.push(x / 100, z / 100, -y / 100); } remap.push(id);
    } else if (l.startsWith('f ')) { const [a, b, c] = l.trim().split(/\s+/).slice(1).map((s) => remap[parseInt(s) - 1]); if (a !== b && b !== c && a !== c) I.push(a, b, c); }
  }
  return { P, I };
}
function normals({ P, I }) {
  const N = new Float64Array(P.length);
  for (let i = 0; i < I.length; i += 3) {
    const [a, b, c] = [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3];
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (const q of [a, b, c]) for (let k = 0; k < 3; k++) N[q + k] += n[k];
  }
  for (let i = 0; i < N.length; i += 3) { const l = hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
  return N;
}

const parts = list.map(([f, name, b]) => ({ name, ...classify(name, b.match(/-?[\d.]+/g).map(Number)), ...load(f) }));
// El modelo original no trae dientes: se modelan sobre los arcos de la maxila y la mandibula (medidas en mm)
function teeth(up) {
  const R = up ? [46, 45.6, 40, 35, 29.4, 27, 26] : [41, 39.6, 35.4, 32, 29, 28.2, 28], base = up ? 1465 : 1448, s = up ? -1 : 1, Cy = -130;
  const at = (deg) => { const f = min(Math.abs(deg) / 15, 5.999), i = floor(f), r = R[i] + (R[i + 1] - R[i]) * (f - i), a = (deg * Math.PI) / 180; return [r * Math.sin(a), Cy - r * Math.cos(a)]; };
  const path = [[0, ...at(0)]]; let len = 0; for (let d = 0.5; d <= 90; d += 0.5) { const p = at(d), q = path[path.length - 1]; len += hypot(p[0] - q[1], p[1] - q[2]); path.push([len, ...p]); }
  for (let y = 1; y <= 8; y++) path.push([len + y, path[180][1] + y * 0.12, path[180][2] + y]); // los molares siguen hacia atras
  const pos = (l) => { let i = path.findIndex((p) => p[0] >= l); if (i < 1) i = i < 0 ? path.length - 1 : 1; const a = path[i - 1], b = path[i], f = (l - a[0]) / (b[0] - a[0] || 1); return [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; };
  // ancho, fondo, alto, filo (0 = cortante, 1 = plano)
  const kinds = up ? [[8.6, 7, 10.2, 0.16], [6.7, 6.2, 9.2, 0.18], [7.7, 8, 10, 0.12], [7, 9, 8.4, 0.62], [6.8, 9, 8, 0.66], [10.2, 10.6, 7.6, 0.82], [9.6, 10.4, 7.2, 0.82]] : [[5.4, 6, 8.8, 0.16], [6, 6.3, 9, 0.16], [6.9, 7.6, 10, 0.12], [7, 7.8, 8.6, 0.6], [7.1, 8.4, 8.2, 0.7], [11, 10.2, 7.4, 0.84], [10.5, 10, 7, 0.84]];
  const out = [], M = 16, K = 9; let l0 = 0;
  kinds.forEach(([w, d, h, edge], n) => {
    const c = pos(l0 + w / 2), e = pos(l0 + w / 2 + 0.6), tl = hypot(e[0] - c[0], e[1] - c[1]) || 1, tx = (e[0] - c[0]) / tl, ty = (e[1] - c[1]) / tl; l0 += w;
    for (const side of [1, -1]) {
      const P = [], I = [], add = (u, v, z) => { P.push((side * (c[0] + tx * u + ty * v)) / 100, (base + s * z) / 100, -(c[1] + ty * u - tx * v) / 100); };
      for (let k = 0; k < K; k++) {
        const t = k / (K - 1), z = -5 + (h + 5) * t, crown = max(0, (t * (h + 5) - 5) / h);
        const wide = (0.74 + 0.23 * Math.sin(min(1, 0.25 + t) * Math.PI * 0.62)) * (n === 2 ? 1 - 0.55 * crown ** 3 : 1) * (t === 1 ? 0.93 : 1), deep = (0.82 + 0.16 * Math.sin(t * Math.PI)) * (1 - (1 - edge) * crown ** 1.35) * (t === 1 ? 0.9 : 1);
        for (let j = 0; j < M; j++) { const a = (j / M) * 2 * Math.PI, q = (x) => Math.sign(x) * Math.abs(x) ** 0.78; const cusp = n > 2 && t === 1 ? 0.45 * Math.cos(a * (n > 4 ? 4 : 2) + (n > 4 ? Math.PI : 0)) : 0; add((w / 2) * wide * q(Math.cos(a)), (d / 2) * deep * q(Math.sin(a)), z + cusp); }
      }
      add(0, 0, h - (n > 2 ? 1.3 : -0.1)); const top = K * M;
      for (let k = 0; k < K - 1; k++) for (let j = 0; j < M; j++) { const a = k * M + j, b = k * M + ((j + 1) % M); I.push(a, b, a + M, b, b + M, a + M); }
      for (let j = 0; j < M; j++) I.push((K - 1) * M + j, (K - 1) * M + ((j + 1) % M), top);
      let vol = 0; for (let i = 0; i < I.length; i += 3) { const [a, b, q] = [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3], ox = P[top * 3], oy = (base / 100), oz = P[top * 3 + 2]; const A = [P[a] - ox, P[a + 1] - oy, P[a + 2] - oz], B = [P[b] - ox, P[b + 1] - oy, P[b + 2] - oz], C = [P[q] - ox, P[q + 1] - oy, P[q + 2] - oz]; vol += A[0] * (B[1] * C[2] - B[2] * C[1]) - A[1] * (B[0] * C[2] - B[2] * C[0]) + A[2] * (B[0] * C[1] - B[1] * C[0]); }
      if (vol < 0) for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]];
      out.push({ name: 'diente', m: 0, z: 4, c: 2, t: 1e9, P, I });
    }
  });
  return out;
}
parts.push(...teeth(true), ...teeth(false));
console.log(parts.length, 'piezas', parts.reduce((s, p) => s + p.I.length / 3, 0), 'triangulos', Date.now() - t0, 'ms');

// Rejilla de ocupacion para la oclusion ambiental
const H = 0.028, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
for (const p of parts) for (let i = 0; i < p.P.length; i++) { lo[i % 3] = min(lo[i % 3], p.P[i]); hi[i % 3] = max(hi[i % 3], p.P[i]); }
const G = [0, 1, 2].map((k) => Math.ceil((hi[k] - lo[k]) / H) + 5), occ = new Uint8Array(G[0] * G[1] * G[2]);
const cell = (x, y, z) => { const i = floor((x - lo[0]) / H) + 2, j = floor((y - lo[1]) / H) + 2, k = floor((z - lo[2]) / H) + 2; return i < 0 || j < 0 || k < 0 || i >= G[0] || j >= G[1] || k >= G[2] ? -1 : i + G[0] * (j + G[1] * k); };
for (const { P, I } of parts) for (let i = 0; i < I.length; i += 3) {
  const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, L = max(hypot(P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2]), hypot(P[a] - P[c], P[a + 1] - P[c + 1], P[a + 2] - P[c + 2]), hypot(P[b] - P[c], P[b + 1] - P[c + 1], P[b + 2] - P[c + 2])), S = Math.ceil(L / (H * 0.6));
  for (let u = 0; u <= S; u++) for (let v = 0; v <= S - u; v++) { const s = u / (S || 1), t = v / (S || 1), w = 1 - s - t; occ[cell(P[a] * w + P[b] * s + P[c] * t, P[a + 1] * w + P[b + 1] * s + P[c + 1] * t, P[a + 2] * w + P[b + 2] * s + P[c + 2] * t)] = 1; }
}
const RAYS = 40, dirs = Array.from({ length: RAYS }, (_, i) => { const r = sqrt((i + 0.5) / RAYS), a = i * 2.399963; return [r * Math.cos(a), r * Math.sin(a), sqrt(1 - r * r)]; });
function light(P, N) { // [oclusion, fraccion de rayos que salen]
  const n = P.length / 3, A = new Float32Array(n), E = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2], s = nz < 0 ? -1 : 1, a = -1 / (s + nz), b = nx * ny * a, T = [1 + s * nx * nx * a, s * b, -s * nx], B = [b, s + ny * ny * a, -ny];
    let o = 0, free = 0;
    for (const [dx, dy, dz] of dirs) {
      const x = T[0] * dx + B[0] * dy + nx * dz, y = T[1] * dx + B[1] * dy + ny * dz, z = T[2] * dx + B[2] * dy + nz * dz;
      let hit = 0;
      for (let d = H * 2; d < 3.2; d += H * (d < 0.6 ? 1 : 1.6)) {
        const c = cell(P[i * 3] + nx * H * 0.9 + x * d, P[i * 3 + 1] + ny * H * 0.9 + y * d, P[i * 3 + 2] + nz * H * 0.9 + z * d);
        if (c < 0) break; if (occ[c]) { hit = d; break; }
      }
      if (hit) o += Math.exp(-hit / 0.75); else free++;
    }
    A[i] = 1 - o / RAYS; E[i] = free / RAYS;
  }
  return [A, E];
}

// Simplificacion por colapso de aristas con cuadricas de error
function simplify(P, I, target) {
  const nv = P.length / 3; let nf = I.length / 3;
  const Q = new Float64Array(nv * 10), F = Int32Array.from(I), dead = new Uint8Array(nf), gone = new Uint8Array(nv), ver = new Int32Array(nv), adj = Array.from({ length: nv }, () => new Set());
  const cross = (a, b, c) => { const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2]; return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; };
  const addPlane = (v, n, d, w) => { const [a, b, c] = n, q = v * 10; const m = [a * a, a * b, a * c, a * d, b * b, b * c, b * d, c * c, c * d, d * d]; for (let k = 0; k < 10; k++) Q[q + k] += m[k] * w; };
  const edges = new Map();
  for (let f = 0; f < nf; f++) {
    const [a, b, c] = [F[f * 3], F[f * 3 + 1], F[f * 3 + 2]], n = cross(a, b, c), l = hypot(...n) || 1e-12, u = n.map((x) => x / l), d = -(u[0] * P[a * 3] + u[1] * P[a * 3 + 1] + u[2] * P[a * 3 + 2]);
    for (const v of [a, b, c]) { adj[v].add(f); addPlane(v, u, d, l); }
    for (const [p, q] of [[a, b], [b, c], [c, a]]) { const k = min(p, q) * nv + max(p, q), e = edges.get(k); if (e) e.n++; else edges.set(k, { p, q, u, l, n: 1 }); }
  }
  for (const { p, q, u, l, n } of edges.values()) if (n === 1) { // bordes: plano perpendicular para que no se encojan
    const e = [0, 1, 2].map((k) => P[q * 3 + k] - P[p * 3 + k]), w = [e[1] * u[2] - e[2] * u[1], e[2] * u[0] - e[0] * u[2], e[0] * u[1] - e[1] * u[0]], m = hypot(...w) || 1e-12, z = w.map((x) => x / m), d = -(z[0] * P[p * 3] + z[1] * P[p * 3 + 1] + z[2] * P[p * 3 + 2]);
    addPlane(p, z, d, m * m * 4); addPlane(q, z, d, m * m * 4);
  }
  const heap = [], push = (e) => { let i = heap.length; heap.push(e); while (i) { const j = (i - 1) >> 1; if (heap[j].c <= e.c) break; heap[i] = heap[j]; i = j; } heap[i] = e; };
  const pop = () => { const r = heap[0], e = heap.pop(); if (heap.length) { let i = 0; for (;;) { let j = i * 2 + 1; if (j >= heap.length) break; if (j + 1 < heap.length && heap[j + 1].c < heap[j].c) j++; if (heap[j].c >= e.c) break; heap[i] = heap[j]; i = j; } heap[i] = e; } return r; };
  const q = new Float64Array(10), err = (x, y, z) => q[0] * x * x + 2 * q[1] * x * y + 2 * q[2] * x * z + 2 * q[3] * x + q[4] * y * y + 2 * q[5] * y * z + 2 * q[6] * y + q[7] * z * z + 2 * q[8] * z + q[9];
  const cand = (a, b) => {
    for (let k = 0; k < 10; k++) q[k] = Q[a * 10 + k] + Q[b * 10 + k];
    const pa = [P[a * 3], P[a * 3 + 1], P[a * 3 + 2]], pb = [P[b * 3], P[b * 3 + 1], P[b * 3 + 2]], md = pa.map((x, k) => (x + pb[k]) / 2), len = hypot(pa[0] - pb[0], pa[1] - pb[1], pa[2] - pb[2]), opts = [pa, pb, md];
    const [A, B, C, D, EE, FF, GG, HH, J] = q, det = A * (EE * HH - FF * FF) - B * (B * HH - FF * C) + C * (B * FF - EE * C);
    if (Math.abs(det) > 1e-14) { const x = -(D * (EE * HH - FF * FF) - B * (GG * HH - FF * J) + C * (GG * FF - EE * J)) / det, y = -(A * (GG * HH - J * FF) - D * (B * HH - FF * C) + C * (B * J - GG * C)) / det, z = -(A * (EE * J - FF * GG) - B * (B * J - GG * C) + D * (B * FF - EE * C)) / det; if (hypot(x - md[0], y - md[1], z - md[2]) < len) opts.push([x, y, z]); }
    let best = opts[2], c = 1e9; for (const o of opts) { const e = err(...o); if (e < c) { c = e; best = o; } }
    push({ a, b, va: ver[a], vb: ver[b], p: best, c: max(c, 0) + len * len * 1e-7 });
  };
  for (const { p, q: r } of edges.values()) cand(p, r);
  const flips = (v, o, p) => { for (const f of adj[v]) { const t = [F[f * 3], F[f * 3 + 1], F[f * 3 + 2]]; if (t.includes(o)) continue; const n0 = cross(...t), s = [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]]; P[v * 3] = p[0]; P[v * 3 + 1] = p[1]; P[v * 3 + 2] = p[2]; const n1 = cross(...t); P[v * 3] = s[0]; P[v * 3 + 1] = s[1]; P[v * 3 + 2] = s[2]; if (n0[0] * n1[0] + n0[1] * n1[1] + n0[2] * n1[2] < 0.25 * hypot(...n0) * hypot(...n1)) return true; } return false; };
  while (nf > target && heap.length) {
    const { a, b, va, vb, p } = pop();
    if (gone[a] || gone[b] || ver[a] !== va || ver[b] !== vb || flips(a, b, p) || flips(b, a, p)) continue;
    P[a * 3] = p[0]; P[a * 3 + 1] = p[1]; P[a * 3 + 2] = p[2]; for (let k = 0; k < 10; k++) Q[a * 10 + k] += Q[b * 10 + k];
    for (const f of adj[b]) { const i = f * 3; if (F[i] === a || F[i + 1] === a || F[i + 2] === a) { dead[f] = 1; nf--; for (let k = 0; k < 3; k++) if (F[i + k] !== b) adj[F[i + k]].delete(f); } else { for (let k = 0; k < 3; k++) if (F[i + k] === b) F[i + k] = a; adj[a].add(f); } }
    gone[b] = 1; ver[a]++; adj[b].clear();
    const nb = new Set(); for (const f of adj[a]) for (let k = 0; k < 3; k++) if (F[f * 3 + k] !== a) nb.add(F[f * 3 + k]); for (const v of nb) cand(a, v);
  }
  return compact(P, F, (f) => !dead[f]);
}
function compact(P, F, keep) {
  const id = new Map(), O = [], J = [];
  for (let f = 0; f < F.length / 3; f++) if (keep(f)) for (let k = 0; k < 3; k++) { const v = F[f * 3 + k]; let n = id.get(v); if (n === undefined) { n = O.length / 3; id.set(v, n); O.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); } J.push(n); }
  return { P: O, I: J };
}

let hidden = 0;
for (const p of parts) {
  if (p.c === 2) continue;
  const [, E] = light(p.P, normals(p)), n0 = p.I.length; // fuera lo que nunca se ve: interior del craneo, cavidades
  Object.assign(p, compact(p.P, p.I, (f) => max(E[p.I[f * 3]], E[p.I[f * 3 + 1]], E[p.I[f * 3 + 2]]) > 0.04)); hidden += (n0 - p.I.length) / 3;
}
console.log('ocultos', hidden, Date.now() - t0, 'ms');
for (const p of parts) { Object.assign(p, simplify(p.P, p.I, p.t * MUL)); p.N = normals(p); p.A = light(p.P, p.N)[0]; }

// Formato: n (uint32), [vertices, indices, malla|zona<<8|cartilago<<16] * n; por pieza: posicion int16*3, normal int8*3, oclusion uint8, indices uint16
const head = new Uint32Array(1 + parts.length * 3), chunks = [Buffer.from(head.buffer)], pad = (b) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4)]); head[0] = parts.length;
let tv = 0, tf = 0; const by = {};
parts.sort((a, b) => a.m - b.m).forEach((p, k) => {
  const nv = p.P.length / 3; head.set([nv, p.I.length, p.m | (p.z << 8) | (p.c << 16)], 1 + k * 3); tv += nv; tf += p.I.length / 3; by[p.m] = (by[p.m] || 0) + nv;
  const pos = Int16Array.from(p.P, (v, i) => round(((v - (i % 3 === 1 ? 8 : 0)) / 10) * 32767)), nor = Int8Array.from(p.N, (v) => round(v * 127)), ao = Uint8Array.from(p.A, (v) => round(max(0, min(1, v)) * 255));
  for (const a of [pos, nor, ao, Uint16Array.from(p.I)]) chunks.push(pad(Buffer.from(a.buffer)));
});
const out = Buffer.concat(chunks); writeFileSync(new URL('../public/models/skeleton.bin', import.meta.url), out);
console.log(tv, 'vertices', tf, 'triangulos', (out.length / 1024).toFixed(0), 'KB', by, 'caja', lo.map((v) => +v.toFixed(2)), hi.map((v) => +v.toFixed(2)), Date.now() - t0, 'ms');
