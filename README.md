# Humans

## Antes de publicar
Edita `public/js/config.js`: WhatsApp, dirección, horario, foto, historia, reseñas y los datos del Aviso de Privacidad. Lo que dejes vacío no aparece.
Cuando esté completo pon `borrador: false` para quitar los huecos marcados.
Los textos están en `public/index.html`.

## Subir a bot-hosting
1. Crea un servidor de tipo **Node.js** en el panel.
2. Sube `index.js`, `package.json` y la carpeta `public` completa. No hay nada que instalar.
3. Comprueba que el archivo de arranque sea `index.js` y pulsa **Start**.
4. La web queda en la dirección y el puerto que muestra el panel. El puerto se lee de `SERVER_PORT`; si el panel no lo define, cambia el `8000` de `index.js` por el puerto asignado.

## Verla en tu ordenador
`node index.js` y abre http://localhost:8000

`tools/bake-spine.mjs` y `tools/bake-skeleton.mjs` solo sirven para regenerar los modelos 3D. No hace falta subirlos.

La figura 3D se elige en `public/js/config.js` con `figura: 'columna'` o `figura: 'esqueleto'`. Para comparar sin cambiar nada, abre la página con `?figura=esqueleto` al final. El esqueleto adapta BodyParts3D, © The Database Center for Life Science, CC BY 4.0: el crédito del pie es obligatorio y aparece solo.

## Vista previa
Cada push a `main` publica `public/` en GitHub Pages (ver `.github/workflows/pages.yml`). La vista previa no se indexa en buscadores.
