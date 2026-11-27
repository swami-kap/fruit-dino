// A stand-in for the Apps Script web app, for testing the game and findings tool without Google.
// Keeps everything in memory. Usage: node findings-live/mock-endpoint.mjs [port]
import http from 'node:http'

const port = Number(process.argv[2] ?? 8787)
const store = { scores: {}, findings: {} }

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Content-Type': 'application/json',
}

http
  .createServer((req, res) => {
    const url = new URL(req.url, `http://localhost:${port}`)
    const tab = url.searchParams.get('tab') ?? ''
    const kind = url.searchParams.get('kind') === 'findings' ? 'findings' : 'scores'
    const rows = (store[kind][tab] ??= [])
    if (req.method === 'GET') {
      res.writeHead(200, cors).end(JSON.stringify({ ok: true, records: rows }))
      return
    }
    let body = ''
    req.on('data', (c) => (body += c))
    req.on('end', () => {
      try {
        rows.push(JSON.parse(body))
        console.log(`+ ${kind}/${tab || 'default'}:`, body.slice(0, 120))
        res.writeHead(200, cors).end(JSON.stringify({ ok: true }))
      } catch {
        res.writeHead(200, cors).end(JSON.stringify({ ok: false, error: 'body is not valid JSON' }))
      }
    })
  })
  .listen(port, '127.0.0.1', () => console.log(`mock endpoint on http://127.0.0.1:${port}/exec`))
