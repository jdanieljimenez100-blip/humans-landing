// Rellena el aviso con los datos de config.js. Lo que falte se queda marcado entre corchetes
const C = window.INGRID || {};
let faltan = 0;
document.querySelectorAll('[data-c]').forEach((el) => {
  const v = C[el.dataset.c];
  if (v) el.textContent = v; else { el.className = 'legal__gap'; faltan++; }
});
document.getElementById('borrador').hidden = !(faltan || C.borrador);
