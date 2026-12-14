// Convert the production bundle into a self-contained local HTML file.
import { readFileSync, writeFileSync } from 'node:fs'
import { build } from 'esbuild'
const read = (path) => readFileSync(path, 'utf8')
let html = read('dist/index.html')
const css = read('dist/' + html.match(/rel="stylesheet" crossorigin href="([^"]+)"/)[1])
const main = 'dist/' + html.match(/<script type="module" crossorigin src="([^"]+)"/)[1]
const result = await build({
  entryPoints: [main],
  format: 'esm',
  target: 'es2022',
  write: false,
  bundle: true,
  minify: true,
  legalComments: 'inline',
})
const data = (path, type) => 'data:' + type + ';base64,' + readFileSync(path).toString('base64')
const sheet = css.replace(/url\(([^)]+)\)/g, (_, path) =>
  path.endsWith('.png')
    ? 'none'
    : 'url(' + data('dist/assets/' + path, path.endsWith('.woff') ? 'font/woff' : 'font/woff2') + ')',
)
html = html.replace(/<link[^>]*>|<script[^>]*><\/script>/g, '')
const js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')
const content =
  '<!--' +
  read('dist/notices.txt').replaceAll('--', '—') +
  '--><link rel="icon" href="' +
  data('dist/mark.svg', 'image/svg+xml') +
  '"><style>' +
  sheet +
  '</style>'
html = html.replace('</head>', () => content + '</head>')
const payload =
  '<script>window.velocityCoast="' +
  data('dist/coast.png', 'image/png') +
  '";document.getElementById("root").style.backgroundImage="url("+window.velocityCoast+")";</script><script type="module">' +
  js +
  '</script>'
html = html.replace('</body>', () => payload + '</body>')
writeFileSync(process.argv[2] || 'VELOCITY.html', html)
