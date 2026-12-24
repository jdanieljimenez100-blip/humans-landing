const { gsap, ScrollTrigger, Lenis } = window;
const C = window.INGRID || {};
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const narrow = matchMedia('(max-width: 820px), (max-aspect-ratio: 1/1)');
gsap.registerPlugin(ScrollTrigger);

/* ---------- Datos de Humans ---------- */
const safeUrl = (u) => (/^https?:\/\//i.test(u || '') ? u : '');
const digits = String(C.whatsapp || '').replace(/\D/g, '');
const rows = [
  ['Teléfono', C.telefono, C.telefono && 'tel:' + C.telefono.replace(/[^\d+]/g, '')],
  ['Correo', C.email, C.email && 'mailto:' + C.email],
  ['Atención', C.modalidad],
  ['Zonas', C.zona],
  ['Dirección', C.direccion, safeUrl(C.mapa)],
  ['Horario', C.horario],
  ['Instagram', safeUrl(C.instagram) && '@' + C.instagram.replace(/\/+$/, '').split('/').pop().split('?')[0], safeUrl(C.instagram)],
  ['Cédula profesional', C.colegiada],
];
for (const [k, v, href] of rows) {
  if (!v) continue;
  const d = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd');
  dt.textContent = k;
  if (href) { const a = document.createElement('a'); a.href = href; a.textContent = v; if (/^http/.test(href)) { a.target = '_blank'; a.rel = 'noopener'; } dd.append(a); } else dd.textContent = v;
  d.append(dt, dd); $('#datos').append(d);
}
if (!$('#datos').children.length) $('#datos').remove();
$('#year').textContent = new Date().getFullYear();
if (C.foto) { const f = $('#foto'); f.src = C.foto; f.hidden = false; }
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
for (const t of C.historia || []) $('#historia').append(el('p', '', t));
// Resenas: solo las que haya en config.js
for (const r of C.resenas || []) {
  const li = el('li'), q = el('blockquote', '', `\u201C${r.texto}\u201D`), p = el('p', '', r.nombre);
  if (r.detalle) p.append(el('span', '', r.detalle));
  li.append(q, p); $('#resenas-lista').append(li);
}
$('#resenas-lista').hidden = !(C.resenas || []).length;
if (digits) { const a = $('#resena-link'); a.href = `https://wa.me/${digits}?text=${encodeURIComponent('Hola Ingrid, quiero dejar una rese\u00f1a de mi sesi\u00f3n en Humans:\n\nPueden publicarla con este nombre: ')}`; a.target = '_blank'; a.rel = 'noopener'; }
// En borrador se ven los huecos que faltan por llenar
if (C.borrador) {
  if (!C.foto) $('.about__who').prepend(el('p', 'gap gap--foto', 'Aqu\u00ed va la foto de Ingrid'));
  if (!(C.historia || []).length) $('#historia').append(el('p', 'gap', 'Aqu\u00ed va tu historia: c\u00f3mo empezaste, desde cu\u00e1ndo, qu\u00e9 cursos tienes y qu\u00e9 hace distinta tu forma de trabajar.'));
  if (!(C.resenas || []).length) $('.reviews__ask').before(el('p', 'gap', 'Aqu\u00ed van las rese\u00f1as reales: de tres a seis, cortas, con nombre y permiso de cada persona.'));
}

/* ---------- Desplazamiento ---------- */
let lenis = null;
if (!reduce) {
  lenis = new Lenis({ lerp: 0.11, anchors: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
const goTo = (y) => (lenis ? lenis.scrollTo(y, { duration: 1.1 }) : scrollTo(0, y));

// La barra se retira al bajar y vuelve al subir
const nav = $('.nav');
ScrollTrigger.create({ start: 0, end: 'max', onUpdate: (s) => { nav.classList.toggle('is-away', s.direction === 1 && s.scroll() > 200); } });
ScrollTrigger.create({ trigger: '#zonas', start: 'top 72', end: 'max', toggleClass: { targets: nav, className: 'is-solid' } });

/* ---------- Atmosfera: el color de la pagina sigue a la seccion ---------- */
const root = document.documentElement;
const moods = [['#zonas', 'zonas'], ['#especialidades', 'especialidades'], ['#sesion', 'sesion'], ['.about', 'sobre'], ['#resenas', 'resenas'], ['#preguntas', 'preguntas'], ['#cita', 'cita']]
  .map(([trigger, mood]) => [mood, ScrollTrigger.create({ trigger, start: 'top 58%', end: 'max', onToggle: () => setMood() })]);
// Manda la ultima seccion alcanzada, tambien si se salta de golpe a un ancla o al pie
const BAR = { inicio: '#262b94', zonas: '#0a0d44', especialidades: '#e4dfff', sesion: '#2f3bd6', sobre: '#ff6678', resenas: '#2a1263', preguntas: '#e4dfff', cita: '#262b94' };
function setMood() {
  const m = (moods.findLast(([, t]) => t.scroll() >= t.start) || ['inicio'])[0];
  root.dataset.mood = m; $('meta[name=theme-color]').content = BAR[m]; // tambien la barra del telefono
}

/* ---------- Titulares que se estiran, como el cuerpo ---------- */
if (!reduce) {
  gsap.fromTo('[data-stretch=intro]', { '--w': 75 }, { '--w': 118, duration: 2.1, ease: 'expo.out', delay: 0.15 });
  $$('[data-stretch=""]').forEach((h) => gsap.fromTo(h, { '--w': 75 }, { '--w': 118, ease: 'none', scrollTrigger: { trigger: h, start: 'top 95%', end: 'top 35%', scrub: 0.6 } }));
}

/* ---------- Zonas ---------- */
const zones = $$('.zone'), zoneBox = $('#zonas');
let zone = 0;
let spine = null, booking = false, enter = 0, gone = 0, back = 0, bookP = 0, footP = 0, live = true; // estado de la columna 3D
function setZone(i) {
  if (i === zone) return;
  zone = i; root.dataset.zone = i;
  zones.forEach((z, k) => { z.classList.toggle('is-on', k === i); $('button', z).setAttribute('aria-expanded', k === i); });
  rail();
  aim();
}
const zoneST = ScrollTrigger.create({ trigger: zoneBox, start: 'top top', end: 'bottom bottom', onUpdate: (s) => setZone(Math.min(3, Math.floor(s.progress * 4))) });
const goZone = (i) => goTo(zoneST.start + (zoneST.end - zoneST.start) * ((i + 0.5) / 4));
zones.forEach((z, i) => $('button', z).addEventListener('click', () => goZone(i)));

// En telefono los nombres forman un riel: cada uno sabe donde va segun el activo
function rail() {
  const heads = zones.map((z) => $('h3', z));
  if (!narrow.matches) return heads.forEach((h) => h.style.removeProperty('--x'));
  if (rail.w !== innerWidth) {
    const size = (w) => heads.map((h) => { const b = $('button', h); b.style.transition = 'none'; b.style.fontVariationSettings = `'wdth' ${w}`; const v = b.offsetWidth; b.style.fontVariationSettings = ''; void b.offsetWidth; b.style.transition = ''; return v; });
    rail.on = size(118); rail.off = size(75); rail.w = innerWidth;
  }
  const gap = 18;
  heads.forEach((h, k) => {
    let x = 0;
    for (let j = zone; j < k; j++) x += (j === zone ? rail.on[j] : rail.off[j]) + gap;
    for (let j = k; j < zone; j++) x -= rail.off[j] + gap + (j === k ? 10 : 0);
    h.style.setProperty('--x', x + 'px');
  });
}
// Deslizar de lado gira la columna con el dedo y, si el gesto es claro, pasa a la zona vecina
let drag = null;
const stick = $('.zones__stick');
stick.addEventListener('pointerdown', (e) => { if (narrow.matches && e.isPrimary) drag = { x: e.clientX, last: e.clientX }; });
stick.addEventListener('pointermove', (e) => { if (!drag || !spine) return; spine.cur.rotY += (e.clientX - drag.last) * 0.012; drag.last = e.clientX; });
stick.addEventListener('pointerup', (e) => { if (!drag) return; const d = e.clientX - drag.x; drag = null; if (Math.abs(d) > 56) goZone(Math.max(0, Math.min(3, zone - Math.sign(d)))); });
stick.addEventListener('pointercancel', () => { drag = null; });

/* ---------- Menu y boton fijo del telefono ---------- */
const menu = $('#menu'), dock = $('#dock');
$('#menu-abrir').addEventListener('click', () => { menu.showModal(); if (lenis) lenis.stop(); });
$('#menu-cerrar').addEventListener('click', () => menu.close());
menu.addEventListener('close', () => { if (lenis) lenis.start(); });
$$('a', menu).forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); menu.close(); if (lenis) { lenis.start(); lenis.scrollTo(a.hash, { duration: 1.1 }); } else $(a.hash).scrollIntoView(); }));
const setDock = (up) => { dock.classList.toggle('is-up', up); dock.inert = !up; };
ScrollTrigger.create({ trigger: '.hero__cta', start: 'bottom 64px', endTrigger: '#cita', end: 'top 75%', onToggle: (s) => setDock(s.isActive) });
$('a', dock).addEventListener('click', () => {
  if (root.dataset.mood !== 'zonas') return;
  const r = $(`input[name=zona][value="${$('button', zones[zone]).textContent}"]`); if (r) r.checked = true;
});

/* ---------- Vendajes ---------- */
if (!reduce) $$('.tape').forEach((t) => gsap.fromTo(t, { '--p': 0 }, { '--p': 1, ease: 'none', scrollTrigger: { trigger: t, start: 'top 96%', end: 'top 48%', scrub: 0.5 } }));

/* ---------- Goniometro ---------- */
const NS = 'http://www.w3.org/2000/svg', MAX = 135;
for (let a = 0; a <= 180; a += 5) {
  const r = (a * Math.PI) / 180, c = Math.cos(r), s = -Math.sin(r), major = a % 30 === 0;
  const l = document.createElementNS(NS, 'line');
  [['x1', c * (major ? 395 : 412)], ['y1', s * (major ? 395 : 412)], ['x2', c * 428], ['y2', s * 428]].forEach(([k, v]) => l.setAttribute(k, v));
  $('#gonio-ticks').append(l);
  if (major) { const t = document.createElementNS(NS, 'text'); t.setAttribute('x', c * 466); t.setAttribute('y', s * 466); t.textContent = a; $('#gonio-ticks').append(t); }
}
const setAngle = (a) => {
  const r = (a * Math.PI) / 180;
  $('#gonio-arm').setAttribute('transform', `rotate(${-a})`);
  $('#gonio-fill').setAttribute('d', `M0 0H335A335 335 0 0 0 ${335 * Math.cos(r)} ${-335 * Math.sin(r)}Z`);
  $('#gonio-deg').textContent = Math.round(a) + '°';
};
const g = { a: 0 };
setAngle(reduce ? MAX : 0);
if (!reduce) gsap.to(g, { a: MAX, ease: 'none', onUpdate: () => setAngle(g.a), scrollTrigger: { trigger: '.steps', start: 'top 45%', end: 'bottom 85%', scrub: 0.7 } });
$$('.steps li').forEach((li, i, all) => { const at = () => (narrow.matches ? 'top 66%' : 'top 58%'); ScrollTrigger.create({ trigger: li, start: at, endTrigger: all[i + 1] || '.session', end: all[i + 1] ? at : 'bottom top', toggleClass: { targets: li, className: 'is-on' } }); });

/* ---------- Frase que se ilumina al leer ---------- */
if (!reduce) {
  const say = $('#say');
  const words = say.textContent.trim().split(/\s+/);
  say.textContent = '';
  words.forEach((w, i) => { const s = document.createElement('span'); s.textContent = w; say.append(s, i < words.length - 1 ? ' ' : ''); });
  gsap.fromTo(say.children, { opacity: 0.2 }, { opacity: 1, stagger: 0.1, ease: 'none', scrollTrigger: { trigger: say, start: 'top 80%', end: 'bottom 52%', scrub: 0.4 } });
}
$$('details').forEach((d) => d.addEventListener('toggle', () => ScrollTrigger.refresh()));

/* ---------- Escala de emociones ---------- */
const mood = { n: null, a: 0 }, faces = $$('input[name=emocion]'), range = $('#mood-range');
const CUTS = [0, 1, 2, 3, 4, 6, 8, 10], OF = [0, 0, 1, 2, 3, 4, 5, 5, 6, 6, 6]; // tramos del arco y emocion de cada numero
{
  const at = (v, r) => { const t = Math.PI * (1 - v / 10); return `${r * Math.cos(t)} ${-r * Math.sin(t)}`; };
  CUTS.slice(0, 7).forEach((v, i) => { const p = document.createElementNS(NS, 'path'), b = CUTS[i + 1]; p.setAttribute('d', `M${at(v + 0.04, 405)}A405 405 0 0 1 ${at(b - 0.04, 405)}`); p.style.stroke = `var(--e${i})`; $('#mood-arc').append(p); });
  for (let v = 0; v <= 10; v += 2) { const t = document.createElementNS(NS, 'text'), [x, y] = at(v, 480).split(' '); t.setAttribute('x', x); t.setAttribute('y', y); t.textContent = v; $('#mood-arc').append(t); }
}
const arm = () => $('#mood-arm').setAttribute('transform', `rotate(${mood.a - 180})`);
function setFeel(n) {
  mood.n = n;
  const face = n === null ? null : faces[OF[n]];
  faces.forEach((f) => { f.checked = f === face; });
  range.value = n || 0; range.setAttribute('aria-valuetext', face ? `${n} de 10, ${face.value}` : 'Sin elegir');
  $('#mood-read b').textContent = face ? `${n}/10` : '0 a 10'; $('#mood-read span').textContent = face ? face.value : 'Sin elegir';
  $('#mood-clear').hidden = !face;
  gsap.to(mood, { a: (n || 0) * 18, duration: reduce ? 0 : 0.8, ease: 'back.out(1.5)', overwrite: true, onUpdate: arm });
}
arm();
faces.forEach((f) => f.addEventListener('change', () => setFeel(+f.dataset.n)));
range.addEventListener('input', () => setFeel(+range.value));
$('#mood-clear').addEventListener('click', () => { setFeel(null); range.focus({ preventScroll: true }); });

/* ---------- Cita por WhatsApp ---------- */
$$('[data-zona]').forEach((a) => a.addEventListener('click', () => { const r = $(`input[name=zona][value="${a.dataset.zona}"]`); if (r) r.checked = true; }));
$$('[data-servicio]').forEach((a) => a.addEventListener('click', () => { $('#servicio').value = a.dataset.servicio; }));
const form = $('#form'), name = $('#nombre'), nameErr = $('#nombre-e'), note = $('#note');
const checkName = () => { const ok = !!name.value.trim(); nameErr.hidden = ok; name.setAttribute('aria-invalid', !ok); return ok; };
name.addEventListener('input', () => { if (!nameErr.hidden) checkName(); });
const ok = $('#acepto'), okErr = $('#acepto-e');
const checkOk = () => { okErr.hidden = ok.checked; ok.setAttribute('aria-invalid', !ok.checked); return ok.checked; };
ok.addEventListener('change', checkOk);
form.addEventListener('submit', (ev) => {
  ev.preventDefault();
  const named = checkName(), agreed = checkOk();
  if (!named) return name.focus();
  if (!agreed) return ok.focus();
  if (!digits) { note.classList.add('is-err'); note.textContent = 'Todavía no hay un número de WhatsApp configurado. Añádelo en public/js/config.js.'; return; }
  const d = new FormData(form), text = [`Hola Ingrid, soy ${d.get('nombre').trim()} y quiero agendar una sesión.`];
  if (d.get('servicio')) text.push(`Servicio: ${d.get('servicio')}.`);
  if (d.get('lugar')) text.push(`Lugar: ${d.get('lugar').toLowerCase()}.`);
  if (d.get('zona')) text.push(`Zona en la que quiero enfocarme: ${d.get('zona')}.`);
  if (mood.n !== null) text.push(`Hoy me siento: ${faces[OF[mood.n]].value} (${mood.n}/10).`);
  if (d.get('detalle').trim()) text.push(d.get('detalle').trim());
  text.push('Le\u00ed y acepto el Aviso de Privacidad.');
  window.open(`https://wa.me/${digits}?text=${encodeURIComponent(text.join('\n'))}`, '_blank', 'noopener');
  note.classList.remove('is-err'); note.textContent = 'Hemos abierto WhatsApp con tu mensaje. Envíalo desde allí para agendar tu sesión.';
});

/* ---------- Figura 3D: columna o esqueleto completo ---------- */
const BODY = (new URLSearchParams(location.search).get('figura') || C.figura) === 'esqueleto';
const VIEWS = BODY ? {
  wide: {
    hero: { x: 0.5, y: -0.06, size: 2.15, focus: 0.79, rotY: -0.5, rotZ: 0, zone: -1 },
    zones: [
      { x: 0.42, y: 0, size: 5.2, focus: 0.885, rotY: 2.5, rotZ: 0, zone: 0 },
      { x: 0.42, y: 0, size: 2.9, focus: 0.765, rotY: 3.6, rotZ: 0, zone: 1 },
      { x: 0.5, y: 0, size: 3.8, focus: 0.625, rotY: 2.5, rotZ: 0, zone: 2 },
      { x: 0.5, y: 0.04, size: 2.8, focus: 0.55, rotY: 3.7, rotZ: 0, zone: 3 },
    ],
    book: { x: 0.5, y: 0, size: 0.88, focus: 0.5, rotY: -0.6, rotZ: 0, zone: -1 },
  },
  tall: {
    hero: { x: 0.18, y: 0.3, size: 1.75, focus: 0.86, rotY: -0.5, rotZ: 0, zone: -1 },
    zones: [
      { x: 0.06, y: 0.28, size: 3.1, focus: 0.885, rotY: 2.5, rotZ: 0, zone: 0 },
      { x: 0.04, y: 0.28, size: 1.75, focus: 0.765, rotY: 3.6, rotZ: 0, zone: 1 },
      { x: 0.06, y: 0.28, size: 2.6, focus: 0.625, rotY: 2.5, rotZ: 0, zone: 2 },
      { x: 0.04, y: 0.28, size: 2.2, focus: 0.55, rotY: 3.7, rotZ: 0, zone: 3 },
    ],
    book: { x: 0, y: 0.5, size: 1.12, focus: 0.86, rotY: -0.5, rotZ: 0, zone: -1 },
  },
} : {
  wide: {
    hero: { x: 0.52, y: 0.02, size: 1.2, focus: 0.5, rotY: 1.95, rotZ: 0.02, tension: 1.5, zone: -1 },
    zones: [
      { x: 0.36, y: 0.02, size: 3.0, focus: 0.87, rotY: 2.5, rotZ: 0.1, tension: 0.7, zone: 0 },
      { x: 0.4, y: 0, size: 2.05, focus: 0.5, rotY: 3.6, rotZ: -0.06, tension: 0.5, zone: 1 },
      { x: 0.42, y: 0, size: 2.7, focus: 0.13, rotY: 2.2, rotZ: 0.05, tension: 0.35, zone: 2 },
      { x: 0.4, y: 0.16, size: 2.6, focus: 0, rotY: 3.75, rotZ: 0, tension: 0.2, zone: 3 },
    ],
    book: { x: 0.52, y: -0.02, size: 1.1, focus: 0.5, rotY: 1.7, rotZ: 0, tension: 0, zone: -1 },
  },
  tall: {
    hero: { x: 0.12, y: 0.32, size: 1.75, focus: 0.5, rotY: 2.2, rotZ: -0.5, tension: 1, zone: -1 },
    zones: [
      { x: 0.08, y: 0.26, size: 2.3, focus: 0.87, rotY: 2.5, rotZ: 0.1, tension: 0.7, zone: 0 },
      { x: 0.1, y: 0.26, size: 1.75, focus: 0.5, rotY: 3.6, rotZ: -0.06, tension: 0.5, zone: 1 },
      { x: 0.12, y: 0.26, size: 1.95, focus: 0.13, rotY: 2.2, rotZ: 0.05, tension: 0.35, zone: 2 },
      { x: 0.05, y: 0.36, size: 1.9, focus: 0, rotY: 3.5, rotZ: 0, tension: 0.2, zone: 3 },
    ],
    book: { x: 0, y: 0.56, size: 1.05, focus: 0.5, rotY: 2.6, rotZ: -1.4, tension: 0.6, zone: -1 },
  },
};
const fade = (o) => { $('#spine').style.opacity = o >= 1 ? '' : o; };
// En pantallas verticales la columna viaja pegada a su seccion, para no cruzarse nunca con el texto
let onZone = false, heroTop = 60, listTop = 62;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
// Cuanto se ha ido la seccion por arriba (+) o cuanto le falta por entrar (-), en pantallas
// En el telefono el lienzo mide mas que la ventana visible (barra del navegador): todo se pasa a la medida del lienzo
let canvasH = innerHeight;
const ratio = () => innerHeight / canvasH;
const shift = () => (onZone ? gone - (1 - enter) : enter) * ratio();
const bookTop = () => $('#cita h2').getBoundingClientRect().top / canvasH; // titulo de la cita, en lienzos
function aimTall(V, T) {
  const z = enter > 0.5, change = z !== onZone;
  onZone = z;
  Object.assign(T, z ? V.zones[zone] : V.hero);
  const off = shift();
  T.y += off * 2;
  if (change) spine.snap(); else if (off) spine.cur.y = T.y;
  mask(); fade(gone >= 1 ? 0 : clamp01(Math.abs(enter - 0.5) * 8));
}
function measure() {
  const h = canvasH = $('#spine') ? $('#spine').clientHeight : innerHeight;
  heroTop = ($('.hero h1').offsetTop / h) * 100 + 3;
  listTop = ($('.zones__list').offsetTop / h) * 100 + 3;
  rail();
}
function aim() {
  if (!spine) return;
  const V = narrow.matches ? VIEWS.tall : VIEWS.wide, T = spine.target;
  mask();
  if (booking) {
    const over = narrow.matches ? bookP * Math.max(0, $('#cita').offsetHeight / innerHeight - 1) - (1 - back) : 0;
    const push = (over + (footP * $('.foot').offsetHeight) / innerHeight) * (narrow.matches ? ratio() : 1);
    Object.assign(T, V.book); T.rotY += (bookP + footP) * 0.7;
    if (push) T.y += push * 2;
    if (BODY && narrow.matches) { T.y = 1.27 - 2 * bookTop(); Object.assign(spine.cur, { x: T.x, size: T.size, focus: T.focus }); } // busto pegado al titulo
    if (push || narrow.matches) spine.cur.y = T.y;
    fade(!narrow.matches ? 1 : BODY ? clamp01((back - 0.35) * 4) : +(back > 0)); return; // entre medias no hay columna
  }
  if (narrow.matches) return aimTall(V, T);
  fade(1);
  const h = BODY && innerHeight < 480 ? { ...V.hero, y: -0.24 } : V.hero, z = V.zones[zone], k = enter * enter * (3 - 2 * enter);
  for (const p of ['x', 'y', 'size', 'focus', 'rotY', 'rotZ', ...(BODY ? [] : ['tension'])]) T[p] = h[p] + (z[p] - h[p]) * k;
  T.zone = enter > 0.6 ? z.zone : -1;
}
ScrollTrigger.create({ trigger: zoneBox, start: 'top bottom', end: 'top top', onUpdate: (s) => { enter = s.progress; aim(); } });
// La columna se desvanece al llegar las especialidades y reaparece en la cita. En medio no se dibuja
function mask() {
  let v = 'none';
  if (narrow.matches) {
    if (gone < 1) { const m = -shift() * 100, [a, b, c] = onZone ? [11, 20, listTop] : [5, 15, heroTop]; v = `linear-gradient(transparent ${a + m}%, #000 ${b + m}%, #000 ${c + m - 20}%, transparent ${c + m}%)`; }
    else if (BODY && booking) { const c = bookTop() * 100 + 1; v = `linear-gradient(#000 ${c - 16}%, transparent ${c}%)`; } // nunca detras del formulario
  } else if (gone >= 1) { const t = (1 - back) * 118 - 18; v = back >= 1 ? 'none' : `linear-gradient(transparent ${t}%, #000 ${t + 18}%)`; }
  else {
    const t = Math.min((1 - gone) * 100, 200);
    if (t < 200 && (gone > 0 || t < 100)) v = `linear-gradient(#000 ${t - 18}%, transparent ${t}%)`;
  }
  const st = $('#spine') && $('#spine').style;
  if (st && st.maskImage !== v) { st.webkitMaskImage = v; st.maskImage = v; }
}
ScrollTrigger.create({ trigger: '#especialidades', start: 'top bottom', end: 'top top', onUpdate: (s) => { gone = s.progress; aim(); } });
ScrollTrigger.create({ trigger: '#cita', start: 'top bottom', end: 'top top', onUpdate: (s) => { back = s.progress; aim(); } });
ScrollTrigger.create({
  trigger: '#especialidades', start: 'top top', endTrigger: '#cita', end: 'top bottom',
  onToggle: (s) => { live = !s.isActive; }, onLeave: () => { live = true; }, onLeaveBack: () => { live = true; booking = false; aim(); if (spine) spine.snap(); },
  onEnter: () => { booking = true; aim(); if (spine) spine.snap(); },
});
// El pie empuja la columna hacia arriba
ScrollTrigger.create({ trigger: '.foot', start: 'top bottom', end: 'bottom bottom', onUpdate: (s) => { footP = s.progress; aim(); } });
ScrollTrigger.create({ trigger: '#cita', start: 'top top', end: 'bottom bottom', onUpdate: (s) => { bookP = s.progress; aim(); } });
ScrollTrigger.addEventListener('refresh', () => { measure(); aim(); });
narrow.addEventListener('change', () => { rail.w = 0; measure(); aim(); if (spine) spine.snap(); });

(async () => {
  try {
    const canvas = $('#spine');
    const { createFigure } = await import(BODY ? './skeleton.js' : './spine.js');
    spine = await createFigure(canvas);
    if (BODY) $('#credito').hidden = false;
    booking = scrollY > $('#especialidades').offsetTop;
    onZone = enter > 0.5; measure(); aim(); spine.snap();
    if (!reduce && !booking) { spine.cur.gap = 0.05; spine.cur.tension = 2.1; spine.cur.rotY -= 1.1; }
    const touch = !matchMedia('(hover: hover)').matches;
    const frame = (t, ms) => { if (touch && !reduce) spine.ptr.x = Math.sin(t * 0.55) * 0.55; if (live && !document.hidden) spine.draw(reduce ? 0 : t, reduce ? 10 : Math.min(ms, 60) / 1000); };
    frame(0, 16);
    canvas.classList.add('is-ready');
    setTimeout(() => { canvas.style.transition = 'opacity .15s'; }, 1300);
    gsap.ticker.add(frame);
    if (!reduce && matchMedia('(hover: hover)').matches) addEventListener('pointermove', (e) => { spine.ptr.x = (e.clientX / innerWidth) * 2 - 1; spine.ptr.y = (e.clientY / innerHeight) * 2 - 1; }, { passive: true });
  } catch (err) { console.warn('La columna 3D no se pudo cargar:', err); $('#spine').remove(); }
})();
document.fonts.ready.then(() => { rail.w = 0; ScrollTrigger.refresh(); });
