/**
 * dist/-ийг production-той ижил нөхцөлд үйлчлүүлнэ: vercel.json-ийн header (CSP), SPA rewrite, шахалт.
 * Browser тест болон Lighthouse энэ сервер дээр ажиллана.
 */
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join, normalize, sep } from 'node:path'
import { brotliCompressSync, constants } from 'node:zlib'

const PORT = Number(process.env.PORT ?? 4173)
const root = join(import.meta.dirname, '..', 'dist')
const { headers: rules } = JSON.parse(await readFile(join(root, '..', 'vercel.json'), 'utf8'))
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
}
const COMPRESSED = new Set(['.html', '.js', '.css', '.svg', '.txt'])
const cache = new Map()

async function load(file) {
  if (!cache.has(file)) {
    const raw = await readFile(file)
    const body = COMPRESSED.has(extname(file)) ? brotliCompressSync(raw, { params: { [constants.BROTLI_PARAM_QUALITY]: 6 } }) : raw
    cache.set(file, body)
  }
  return cache.get(file)
}

createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
  const isAsset = path.startsWith('/assets/')
  let file = normalize(join(root, path))
  let body = file.startsWith(root + sep) && extname(file) ? await load(file).catch(() => null) : null
  if (!body) {
    if (isAsset) return res.writeHead(404).end()
    file = join(root, 'index.html')
    body = await load(file)
  }
  for (const { key, value } of rules[0].headers) res.setHeader(key, value)
  res.setHeader('Content-Type', TYPES[extname(file)] ?? 'application/octet-stream')
  res.setHeader('Cache-Control', isAsset ? 'public, max-age=31536000, immutable' : 'no-cache')
  if (COMPRESSED.has(extname(file))) res.setHeader('Content-Encoding', 'br')
  res.end(body)
}).listen(PORT, 'localhost', () => console.log(`http://localhost:${PORT}`))
