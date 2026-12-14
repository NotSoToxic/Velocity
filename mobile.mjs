import { networkInterfaces } from 'node:os'
import { createServer } from 'node:http'
import { readFileSync, readdirSync } from 'node:fs'
import { extname } from 'node:path'
import { BlockList } from 'node:net'
const port = Number(process.env.PORT || 4174)
const local = Object.values(networkInterfaces())
  .flat()
  .filter(
    (n) =>
      n.family === 'IPv4' && !n.internal && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(n.address),
  )
const address = local.find((n) => n.address === process.env.HOST) ?? local[0]
if (!address) throw Error('Connect this computer to Wi-Fi and start the game again.')
const allowed = new BlockList()
allowed.addSubnet(address.address, Number(address.cidr.split('/')[1]), 'ipv4')
const types = {
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.html': 'text/html; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain',
}
const assets = new Map()
for (const file of readdirSync('dist', { recursive: true })) {
  const type = types[extname(file)]
  if (type) assets.set('/' + file.replaceAll('\\', '/'), [type, readFileSync('dist/' + file)])
}
assets.set('/', assets.get('/index.html'))
createServer((req, res) => {
  const found = assets.get(req.url.split('?')[0])
  if (!allowed.check(req.socket.remoteAddress) || !found || !['GET', 'HEAD'].includes(req.method)) {
    res.writeHead(404)
    return res.end()
  }
  res.writeHead(200, {
    'Content-Type': found[0],
    'Content-Length': found[1].length,
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff',
  })
  res.end(req.method === 'HEAD' ? undefined : found[1])
}).listen(port, address.address, () =>
  console.log(
    'VELOCITY on this Wi-Fi — http://' +
      address.address +
      ':' +
      port +
      '/\nKeep this terminal open while playing. Press Ctrl+C to stop.',
  ),
)
