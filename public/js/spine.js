import * as T from '../vendor/three.min.js';

const { MathUtils: M } = T;
const D2R = Math.PI / 180;
const SCALE = 4; // escala del modelo empaquetado
const CARTILAGE = new T.Color('#c3cbe6'), HOT = new T.Color('#ff3f5e'), NERVE = new T.Color('#ffc21f'), DIM = new T.Color('#2a35b4');
const DIMS = ['#2430ae', '#40299c', '#5e2474', '#742f56'].map((c) => new T.Color(c)); // las zonas apagadas toman el color del fondo

async function loadParts() {
  const res = await fetch(new URL('../models/spine.bin', import.meta.url));
  if (!res.ok) throw new Error('modelo ' + res.status);
  const buf = await res.arrayBuffer();
  const n = new Uint32Array(buf, 0, 1)[0], head = new Uint32Array(buf, 4, n * 2), al = (v) => Math.ceil(v / 4) * 4;
  let o = 4 + n * 8;
  return Array.from({ length: n }, (_, k) => {
    const nv = head[k * 2], ni = head[k * 2 + 1];
    const dp = new Int16Array(buf, o, nv * 4); o += al(nv * 8);
    const dn = new Int8Array(buf, o, nv * 3); o += al(nv * 3);
    const di = new Uint16Array(buf, o, ni); o += al(ni * 2);
    const pos = new Int16Array(nv * 4), nor = new Int8Array(nv * 4), col = new Uint8Array(nv * 4), idx = new Uint16Array(ni);
    for (let c = 0; c < 3; c++) for (let i = 0, v = 0, w = 0; i < nv; i++) { v += dp[c * nv + i]; w += dn[c * nv + i]; pos[i * 4 + c] = v; nor[i * 4 + c] = w; }
    for (let i = 0, v = 0; i < nv; i++) { v += dp[3 * nv + i]; col[i * 4] = col[i * 4 + 1] = col[i * 4 + 2] = v; col[i * 4 + 3] = 255; }
    for (let i = 0, v = 0; i < ni; i++) idx[i] = v = (v + di[i]) & 65535;
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 4, true));
    g.setAttribute('normal', new T.BufferAttribute(nor, 4, true));
    g.setAttribute('color', new T.BufferAttribute(col, 4, true));
    g.setIndex(new T.BufferAttribute(idx, 1));
    return g;
  });
}

// En telefono se calcula la mitad del ruido: a ese tamaño no se nota y ahorra bateria
const LITE = Math.min(innerWidth, innerHeight) < 620 && matchMedia('(hover: none)').matches ? 1 : 0;
const NOISE = `
varying vec3 vObj;
#define LITE __LITE__
uniform float uK; uniform vec3 uDim; uniform float uBump;
float h31(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
vec3 bump(vec3 n, float h, float k, float face){ vec3 P = -vViewPosition, sx = dFdx(P), sy = dFdy(P); vec3 r1 = cross(sy, n), r2 = cross(n, sx);
  float d = dot(sx, r1) * face; vec3 g = sign(d) * (dFdx(h) * r1 + dFdy(h) * r2) * k; return normalize(abs(d) * n - g); }`;

// Hueso: marfil con vetas, cavidades oscuras y porosidad que solo aparece de cerca
function patch(mat, u, color, surface) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvObj = position * ${mat.userData.unit.toFixed(1)};`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE.replace('__LITE__', LITE))
      .replace('#include <color_fragment>', 'float fw = length(fwidth(vObj)); float nearK = 1. - smoothstep(.012, .05, fw);\n' + color)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + surface);
  };
  return mat;
}
const BONE_COLOR = `
float ao = vColor.r, lo = vn(vObj * 1.7 + 4.), md = vn(vObj * 5.2), fi = LITE == 1 ? .5 : vn(vObj * 17.);
float pore = LITE == 1 ? 0. : smoothstep(.80, .95, vn(vObj * 40.)) * smoothstep(.35, .75, vn(vObj * 3.1 + 9.)) * nearK;
vec3 bone = mix(vec3(.80,.70,.54), vec3(.62,.45,.27), smoothstep(.35,.85, lo*.65 + md*.35) * .62);
bone *= .95 + .10 * fi;
bone = mix(bone, vec3(.40,.24,.14), pore * .34);
bone *= mix(vec3(.17,.085,.055), vec3(1.), smoothstep(.02, .8, ao));
vec3 off = uDim * mix(.16, 1., ao) * (.85 + .3 * md);
diffuseColor.rgb = mix(off, bone, uK);`;
const BONE_SURF = `float hB = vn(vObj*6.)*.016 + (LITE == 1 ? 0. : vn(vObj*vec3(26.,9.,26.))*.0045*nearK) - pore*.006; normal = bump(normal, hB, uBump, faceDirection);`;
const DISC_COLOR = `float ln = vn(vec3(vObj.x*2.5, vObj.y*16., vObj.z*2.5)); diffuseColor.rgb = mix(uDim*.8, diffuse * (.78 + .34*ln), uK);`;
const DISC_SURF = `float hD = vn(vec3(vObj.x*3., vObj.y*20., vObj.z*3.))*.02; normal = bump(normal, hD, uBump, faceDirection);`;
const NERVE_COLOR = `diffuseColor.rgb = mix(uDim*.8, diffuse * (.82 + .3*vn(vObj*vec3(9.,9.,9.))), uK);`;

function discGeometry() {
  const p = [new T.Vector2(0, -0.5)];
  for (let i = 0; i <= 20; i++) { const a = -Math.PI / 2 + (Math.PI * i) / 20; p.push(new T.Vector2(0.87 + 0.13 * Math.cos(a), 0.5 * Math.sin(a))); }
  p.push(new T.Vector2(0, 0.5));
  return new T.LatheGeometry(p, 56);
}

// Medula y raices nerviosas que salen por los agujeros de conjuncion
function nerveGeometry() {
  const P = [], I = [], R = 12;
  const tube = (pts, rad, S) => {
    const at = (t) => { const f = Math.min(t * (pts.length - 1), pts.length - 1.0001), i = Math.floor(f), u = f - i, g = (k) => pts[M.clamp(k, 0, pts.length - 1)], out = new T.Vector3();
      for (const a of ['x', 'y', 'z']) { const [p0, p1, p2, p3] = [g(i - 1)[a], g(i)[a], g(i + 1)[a], g(i + 2)[a]]; out[a] = 0.5 * (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u ** 3); } return out; };
    const base = P.length / 3, up = new T.Vector3(0, 0, 1);
    for (let s = 0; s <= S; s++) {
      const t = s / S, c = at(t), d = at(Math.min(1, t + 0.01)).sub(at(Math.max(0, t - 0.01))).normalize();
      const x = new T.Vector3().crossVectors(up, d).normalize(), y = new T.Vector3().crossVectors(d, x), r = s === S ? 0.001 : rad(t);
      for (let k = 0; k < R; k++) { const a = (k / R) * Math.PI * 2; P.push(c.x + (x.x * Math.cos(a) + y.x * Math.sin(a)) * r, c.y + (x.y * Math.cos(a) + y.y * Math.sin(a)) * r, c.z + (x.z * Math.cos(a) + y.z * Math.sin(a)) * r); }
      if (s) for (let k = 0; k < R; k++) { const a = base + (s - 1) * R + k, b = base + (s - 1) * R + ((k + 1) % R); I.push(a, b, a + R, b, b + R, a + R); }
    }
  };
  const V = (x, y, z) => new T.Vector3(x, y, z);
  tube([V(0, -0.85, -1.02), V(0, 0, -1.02), V(0, 0.85, -1.02)], () => 0.2, 6);
  for (const s of [1, -1]) tube([V(0.1 * s, 0.3, -1.0), V(0.5 * s, 0.13, -0.93), V(0.92 * s, -0.06, -0.72), V(1.2 * s, -0.36, -0.5), V(1.34 * s, -0.78, -0.34)],
    (t) => 0.082 - 0.03 * t + 0.05 * Math.exp(-(((t - 0.42) / 0.1) ** 2)) - (t > 0.94 ? (t - 0.94) * 0.5 : 0), 30);
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); g.computeVertexNormals();
  return g;
}

// Estudio: ventana grande calida, contraluz azul de marca
function studio(renderer) {
  const s = new T.Scene();
  const box = (c, k, p, d) => { const m = new T.Mesh(new T.BoxGeometry(...d), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k) })); m.position.set(...p); m.lookAt(0, 0, 0); s.add(m); };
  s.add(new T.Mesh(new T.BoxGeometry(30, 30, 30), new T.MeshBasicMaterial({ color: new T.Color('#7a80b4').multiplyScalar(0.5), side: T.BackSide })));
  box('#fff4e4', 7, [-9, 7, 6], [6, 9, 0.2]);
  box('#7f8dff', 9, [11, 2, -6], [3, 13, 0.2]);
  box('#a99bff', 5, [-10, -2, -8], [2.5, 11, 0.2]);
  box('#ffffff', 2, [0, 13, -2], [12, 8, 0.2]);
  const g = new T.PMREMGenerator(renderer), rt = g.fromScene(s, 0.025);
  g.dispose();
  return rt.texture;
}

export async function createSpine(canvas) {
  const small = Math.min(innerWidth, innerHeight) < 620;
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  const [SAC, LB, LM, TB, TM, TA, CB, CM, AX, AT] = await loadParts();
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;

  const scene = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, 1, 80);
  cam.position.z = 24;
  scene.environment = studio(renderer);
  scene.environmentIntensity = 0.5;
  const key = new T.DirectionalLight('#fff1dc', 2.7);
  key.position.set(-9, 9, 9);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(small ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 34 });
  key.shadow.normalBias = 0.03; key.shadow.bias = -0.0005; key.shadow.radius = 3;
  scene.add(key);
  const rim = new T.DirectionalLight('#8f9bff', 2.4);
  rim.position.set(9, 3, -8);
  scene.add(rim);

  const uBump = { value: 1 };
  const mats = [0, 1, 2, 3].map(() => {
    const u = { uK: { value: 1 }, uDim: { value: DIM }, uBump };
    const bone = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.5, clearcoat: 0.22, clearcoatRoughness: 0.42 }); bone.userData.unit = SCALE;
    const disc = new T.MeshPhysicalMaterial({ color: CARTILAGE, roughness: 0.36, clearcoat: 0.5, clearcoatRoughness: 0.3, emissive: HOT, emissiveIntensity: 0 }); disc.userData.unit = 1;
    const nerve = new T.MeshPhysicalMaterial({ color: NERVE, roughness: 0.42, clearcoat: 0.4, clearcoatRoughness: 0.35 }); nerve.userData.unit = 1;
    return { bone: patch(bone, u, BONE_COLOR, BONE_SURF), disc: patch(disc, u, DISC_COLOR, DISC_SURF), nerve: patch(nerve, u, NERVE_COLOR, ''), u, k: 1, hot: 0 };
  });

  // Niveles de abajo arriba: sacro, L5-L1, T12-T1, C7-C1
  const outer = new T.Group(), rig = new T.Group(), disc = discGeometry(), nerves = nerveGeometry(), levels = [];
  outer.add(rig); scene.add(outer);
  const put = (g, m) => { const o = new T.Mesh(g, m); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; rig.add(o); return o; };
  const add = (geo, zone, s, h, w, d, gap, bend, joint = true) => {
    const m = put(geo, mats[zone].bone); m.scale.setScalar(s * SCALE);
    const j = joint && levels.length;
    levels.push({ m, dm: j ? put(disc, mats[zone].disc) : null, nm: j ? put(nerves, mats[zone].nerve) : null, h: h * s, w: w * s, d: d * s, gap, bend, p: new T.Vector3() });
  };
  add(SAC, 3, 1, 0.29, 0.95, 0.56, 0, 0);
  for (let i = 0; i < 5; i++) add(i < 1 ? LB : LM, 2, 1 - i * 0.02, 0.52, 1, 0.7, 0.29, i === 0 ? -9 : -8);
  for (let i = 0; i < 12; i++) add(i < 2 ? TB : i < 8 ? TM : TA, 1, 1.15 - i * 0.029, 0.42, 0.72, 0.66, 0.18, 3.5);
  for (let i = 0; i < 5; i++) add(i < 1 ? CB : CM, 0, 0.98 - i * 0.022, 0.25, 0.6, 0.42, 0.17, i === 0 ? -1 : -5.2);
  add(AX, 0, 0.88, 0.25, 0.6, 0.42, 0.16, -5);
  add(AT, 0, 0.88, 0.2, 0.6, 0.42, 0.17, -3, false);
  const N = levels.length;

  const cur = { x: 0.5, y: 0, size: 1.2, focus: 0.5, rotY: 2.3, rotZ: 0, tension: 1, gap: 1, zone: -1 };
  const target = { ...cur };
  const ptr = { x: 0, y: 0, lx: 0, ly: 0 };
  const pos = new T.Vector3(), step = new T.Vector3(), q = new T.Quaternion(), dq = new T.Quaternion(), half = new T.Quaternion(), e = new T.Euler(), foc = new T.Vector3(), id = new T.Quaternion();

  function pose(t) {
    const br = Math.sin(t * 1.15) * 0.16;
    pos.set(0, 0, 0); q.setFromEuler(e.set(24 * D2R, 0, -ptr.lx * 3 * D2R));
    levels[0].m.position.copy(pos); levels[0].m.quaternion.copy(q); levels[0].p.copy(pos);
    for (let i = 1; i < N; i++) {
      const a = levels[i - 1], b = levels[i], u = i / (N - 1), k = cur.tension;
      const lat = k * (Math.sin(u * 7.6 + 0.5) * 3.7) + ptr.lx * (0.5 + u) * 0.95;
      const sag = b.bend + br + k * (u > 0.72 ? 2.2 : 0.9) - ptr.ly * 0.5;
      dq.setFromEuler(e.set(sag * D2R, (k * Math.cos(u * 6) * 2.4 + ptr.lx * 1.3) * D2R, lat * D2R));
      half.slerpQuaternions(id, dq, 0.5);
      const g = b.gap * cur.gap;
      pos.add(step.set(0, a.h, 0).applyQuaternion(q));
      q.multiply(half);
      pos.add(step.set(0, g / 2, 0).applyQuaternion(q));
      if (b.dm) {
        const w = (a.w + b.w) / 2, d = (a.d + b.d) / 2;
        b.dm.position.copy(pos); b.dm.quaternion.copy(q); b.dm.scale.set(w * 0.99, g + 0.1, d * 0.99);
        b.nm.position.copy(pos); b.nm.quaternion.copy(q); b.nm.scale.set(w, w, Math.max(d * 1.36, w * 0.9));
      }
      pos.add(step.set(0, g / 2, 0).applyQuaternion(q));
      q.multiply(half);
      pos.add(step.set(0, b.h, 0).applyQuaternion(q));
      b.m.position.copy(pos); b.m.quaternion.copy(q); b.p.copy(pos);
    }
  }
  const LEN = 20.6;
  let W = 0, H = 0, quality = 1, slow = 0, seen = 0;
  // Si el equipo no llega a unos 45 cuadros por segundo, baja la resolucion poco a poco
  function adapt(dt) {
    if (++seen < 30 || dt >= 0.059) return;
    slow = slow * 0.95 + (dt > 0.022 ? 0.05 : 0);
    if (slow > 0.6 && quality > 0.55) { quality -= 0.15; slow = 0; seen = 0; W = 0; }
  }
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (w === W && h === H) return;
    W = w; H = h;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2) * quality);
    renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
  }
  function apply(t) {
    pose(t);
    const vh = 2 * cam.position.z * Math.tan((cam.fov * D2R) / 2), s = (cur.size * vh) / LEN;
    const f = M.clamp(cur.focus, 0, 1) * (N - 1), i = Math.min(N - 2, Math.floor(f));
    foc.lerpVectors(levels[i].p, levels[i + 1].p, f - i);
    rig.position.copy(foc).negate();
    outer.scale.setScalar(s); uBump.value = s;
    outer.rotation.set(0.04, cur.rotY + ptr.lx * 0.1, cur.rotZ, 'ZYX');
    outer.position.set((cur.x * vh * cam.aspect) / 2, (cur.y * vh) / 2, 0);
    for (const m of mats) { // la zona que duele se enciende
      m.u.uK.value = m.k;
      m.disc.color.lerpColors(CARTILAGE, HOT, m.hot);
      m.disc.emissiveIntensity = m.hot * (0.32 + 0.12 * Math.sin(t * 2.4));
    }
  }
  return {
    target, cur, ptr,
    snap() { Object.assign(cur, target); },
    draw(t, dt) {
      adapt(dt); resize();
      const damp = (a, b, l) => M.damp(a, b, l, dt);
      for (const k of ['x', 'y', 'size', 'focus', 'rotY', 'rotZ', 'tension', 'gap']) cur[k] = damp(cur[k], target[k], 3.6);
      ptr.lx = damp(ptr.lx, ptr.x, 2.6); ptr.ly = damp(ptr.ly, ptr.y, 2.6);
      mats.forEach((m, i) => { m.k = damp(m.k, target.zone < 0 || target.zone === i ? 1 : 0, 4); m.hot = damp(m.hot, target.zone === i ? 1 : 0, 3); });
      if (target.zone >= 0) DIM.lerp(DIMS[target.zone], 1 - Math.exp(-3 * dt));
      apply(t);
      renderer.render(scene, cam);
    },
  };
}
