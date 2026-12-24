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

`tools/bake-spine.mjs` solo sirve para regenerar el modelo 3D. No hace falta subirlo.

## Vista previa
Cada push a `main` publica `public/` en GitHub Pages (ver `.github/workflows/pages.yml`). La vista previa no se indexa en buscadores.
