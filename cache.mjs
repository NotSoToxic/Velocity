import { readdirSync, writeFileSync, readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
const files = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile() && f.name !== 'sw.js')
  .map((f) => './' + f.parentPath.replace(/^dist\/?/, '') + (f.parentPath === 'dist' ? '' : '/') + f.name)
const hash = createHash('sha256')
files.forEach((f) => hash.update(readFileSync('dist/' + f)))
const cache = 'velocity-v1-' + hash.digest('hex').slice(0, 12)
writeFileSync(
  'dist/sw.js',
  `const id=${JSON.stringify(cache)};
self.addEventListener('install',e=>e.waitUntil(caches.open(id).then(c=>c.addAll(${JSON.stringify(['./', ...files])})).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ids=>Promise.all(ids.filter(k=>k.startsWith('velocity-v1-')&&k!==id).map(k=>caches.delete(k)))).then(()=>clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method==='GET'&&new URL(e.request.url).origin===self.location.origin)e.respondWith(caches.open(id).then(c=>c.match(e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)));});`,
)
