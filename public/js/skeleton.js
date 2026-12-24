// Esqueleto completo. Modelo: BodyParts3D, (c) The Database Center for Life Science, CC BY 4.0 (modificado)
import * as T from '../vendor/three.min.js';
import { NOISE_KIT, patch, studio } from './spine.js';

const { MathUtils: M } = T, D2R = Math.PI / 180;
const TALL = 17.06, FLOOR = -8.7, AXIS = 0.8, UNIT = 10; // 1 unidad = 10 cm
const DIMS = ['#2430ae', '#40299c', '#5e2474', '#742f56'].map((c) => new T.Color(c));

async function loadMeshes() {
  const res = await fetch(new URL('../models/skeleton.bin', import.meta.url));
  if (!res.ok) throw new Error('modelo ' + res.status);
  const buf = await res.arrayBuffer(), n = new Uint32Array(buf, 0, 1)[0], head = new Uint32Array(buf, 4, n * 3), al = (v) => Math.ceil(v / 4) * 4;
  const groups = [];
  for (let k = 0, o = 4 + n * 12; k < n; k++) {
    const nv = head[k * 3], ni = head[k * 3 + 1], tag = head[k * 3 + 2], p = { nv, ni, z: (tag >> 8) & 255, c: tag >> 16 };
    p.pos = new Int16Array(buf, o, nv * 3); o += al(nv * 6);
    p.nor = new Int8Array(buf, o, nv * 3); o += al(nv * 3);
    p.ao = new Uint8Array(buf, o, nv); o += al(nv);
    p.idx = new Uint16Array(buf, o, ni); o += al(ni * 2);
    (groups[tag & 255] ||= []).push(p);
  }
  return groups.map((ps) => {
    const nv = ps.reduce((s, p) => s + p.nv, 0), ni = ps.reduce((s, p) => s + p.ni, 0);
    const pos = new Int16Array(nv * 4), nor = new Int8Array(nv * 4), col = new Uint8Array(nv * 4), idx = new Uint16Array(ni);
    let v = 0, i = 0;
    for (const p of ps) {
      for (let a = 0; a < p.ni; a++) idx[i++] = p.idx[a] + v;
      for (let a = 0; a < p.nv; a++, v++) {
        for (let c = 0; c < 3; c++) { pos[v * 4 + c] = p.pos[a * 3 + c]; nor[v * 4 + c] = p.nor[a * 3 + c]; }
        col[v * 4] = p.ao[a]; col[v * 4 + 1] = p.z * 50; col[v * 4 + 2] = [0, 255, 100][p.c]; col[v * 4 + 3] = 255;
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 4, true));
    g.setAttribute('normal', new T.BufferAttribute(nor, 4, true));
    g.setAttribute('color', new T.BufferAttribute(col, 4, true));
    g.setIndex(new T.BufferAttribute(idx, 1));
    return g;
  });
}

// Un solo material: la zona y el tipo de tejido viajan en el color de cada vertice
const COLOR = `
int zn = int(vColor.g * 5.1 + .5); float uKz = uZ[zn], cart = step(.5, vColor.b), tooth = step(.2, vColor.b) * (1. - cart);
${NOISE_KIT.color.replace(/uK\);\s*$/, 'uKz);')}
vec3 soft = vec3(.55,.60,.80) * (.82 + .3 * md) * mix(vec3(.25,.2,.3), vec3(1.), smoothstep(.02, .8, ao));
soft = mix(soft, vec3(1., .05, .11), uHot[zn] * step(float(zn), 3.5));
vec3 enamel = vec3(.84,.79,.67) * mix(vec3(.3,.2,.15), vec3(1.), smoothstep(.02, .7, ao));
diffuseColor.rgb = mix(mix(diffuseColor.rgb, mix(off, soft, uKz), cart), mix(off, enamel, uKz), tooth);`;

export async function createFigure(canvas) {
  const small = Math.min(innerWidth, innerHeight) < 620;
  const geos = await loadMeshes();
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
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

  const DIM = new T.Color('#2a35b4');
  const u = { uZ: { value: [1, 1, 1, 1, 1] }, uHot: { value: [0, 0, 0, 0, 0] }, uDim: { value: DIM }, uBump: { value: 1 } };
  const mat = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.5, clearcoat: 0.22, clearcoatRoughness: 0.42 });
  mat.userData.unit = UNIT * 4.5;
  patch(mat, u, COLOR, NOISE_KIT.surface, 'uniform float uZ[5]; uniform float uHot[5];');

  const outer = new T.Group(), rig = new T.Group();
  outer.add(rig); scene.add(outer);
  const meshes = geos.map((g) => { const m = new T.Mesh(g, mat); m.scale.setScalar(UNIT); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; rig.add(m); return m; });

  const cur = { x: 0.5, y: 0, size: 1.2, focus: 0.5, rotY: 0.5, rotZ: 0, zone: -1 }, target = { ...cur };
  const ptr = { x: 0, y: 0, lx: 0, ly: 0 }, e = new T.Euler(), v = new T.Vector3(), lit = [1, 1, 1, 1, 1], hot = [0, 0, 0, 0, 0];
  // Gira una pieza alrededor de un punto del cuerpo
  const turn = (m, px, py, pz, rx, ry, rz) => { m.quaternion.setFromEuler(e.set(rx, ry, rz, 'YXZ')); m.position.set(px, py, pz).sub(v.set(px, py, pz).applyQuaternion(m.quaternion)); };

  function pose(t) {
    const br = 0.5 + 0.5 * Math.sin(t * 1.15), yaw = (ptr.lx * 15 + Math.sin(t * 0.31) * 2.5) * D2R, nod = (ptr.ly * 7 + Math.sin(t * 0.43) * 1.2) * D2R;
    turn(meshes[0], 0, 5.75, 0.6, nod, yaw, -yaw * 0.18); // la cabeza mira hacia el cursor y el cuello reparte el giro
    for (let i = 1; i <= 7; i++) { const w = (8 - i) / 8; turn(meshes[i], 0, 5.75, 0.6, nod * w, yaw * w, -yaw * 0.18 * w); }
    const th = meshes[9]; // respiracion: el torax se abre desde la columna
    th.scale.set(UNIT * (1 + br * 0.012), UNIT * (1 + br * 0.004), UNIT * (1 + br * 0.028));
    th.position.set(0, -4.6 * br * 0.004 + br * 0.012, -0.5 * br * 0.028);
    meshes[10].position.y = br * 0.03;
  }
  let W = 0, HH = 0, quality = 1, slow = 0, seen = 0;
  function adapt(dt) { // si el equipo no llega a unos 45 cuadros por segundo, baja la resolucion poco a poco
    if (++seen < 30 || dt >= 0.059) return;
    slow = slow * 0.95 + (dt > 0.022 ? 0.05 : 0);
    if (slow > 0.6 && quality > 0.55) { quality -= 0.15; slow = 0; seen = 0; W = 0; }
  }
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (w === W && h === HH) return;
    W = w; HH = h;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2) * quality);
    renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
  }
  return {
    target, cur, ptr,
    snap() { Object.assign(cur, target); },
    draw(t, dt) {
      adapt(dt); resize();
      const damp = (a, b, l) => M.damp(a, b, l, dt);
      for (const k of ['x', 'y', 'size', 'focus', 'rotY', 'rotZ']) cur[k] = damp(cur[k], target[k], 3.6);
      ptr.lx = damp(ptr.lx, ptr.x, 2.6); ptr.ly = damp(ptr.ly, ptr.y, 2.6);
      for (let i = 0; i < 5; i++) { lit[i] = damp(lit[i], target.zone < 0 || target.zone === i ? 1 : 0, 4); hot[i] = damp(hot[i], target.zone === i ? 1 : 0, 3); u.uZ.value[i] = lit[i]; u.uHot.value[i] = hot[i] * (0.85 + 0.15 * Math.sin(t * 2.4)); }
      if (target.zone >= 0) DIM.lerp(DIMS[target.zone], 1 - Math.exp(-3 * dt));
      pose(t);
      const vh = 2 * cam.position.z * Math.tan((cam.fov * D2R) / 2), s = (cur.size * vh) / TALL;
      rig.position.set(0, -(FLOOR + cur.focus * TALL), -AXIS);
      outer.scale.setScalar(s); u.uBump.value = s / 4.5;
      outer.rotation.set(0.04, cur.rotY + ptr.lx * 0.1, cur.rotZ, 'ZYX');
      outer.position.set((cur.x * vh * cam.aspect) / 2, (cur.y * vh) / 2, 0);
      renderer.render(scene, cam);
    },
  };
}
