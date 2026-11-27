// Local findings tool. Polls the Sheet's findings tab, sorts each new finding into
// obvious / curious / intuitive with your own `claude -p`, and serves a live page on localhost.
//
//   node findings-live/run.mjs                 uses VITE_SCOREBOARD_URL from .env.local, tab "bug"
//   node findings-live/run.mjs --source URL    list URL, e.g. http://127.0.0.1:8787/exec?kind=findings&tab=bug
//   options: --port 5180  --interval 15  --model <name>  --fake (no Claude; for testing the page)
//   Freeze (button or F key on the page) stops reading the Sheet so the results stay put while you present.
//
// Nothing here is deployed. Findings stay on this machine in findings-live/findings.json.

import { spawn } from 'node:child_process'
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildPrompt, coverage, findingId, parseClassification } from './lib.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(here, '..')
const args = process.argv.slice(2)
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`)
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback
}
const port = Number(opt('port', 5180))
const intervalMs = Number(opt('interval', 15)) * 1000
const model = opt('model', '')
const fake = args.includes('--fake')
const stateFile = path.join(here, 'findings.json')
const MAX_TRIES = 3

function defaultSource() {
  const envFile = path.join(root, '.env.local')
  if (!existsSync(envFile)) return ''
  const line = readFileSync(envFile, 'utf8').split('\n').find((l) => l.startsWith('VITE_SCOREBOARD_URL='))
  const base = line ? line.slice('VITE_SCOREBOARD_URL='.length).trim() : ''
  return base ? `${base}${base.includes('?') ? '&' : '?'}kind=findings&tab=bug` : ''
}
const source = opt('source', defaultSource())
if (!source) {
  console.error('No source. Put VITE_SCOREBOARD_URL in .env.local or pass --source <list url>.')
  process.exit(1)
}

// The planted bugs, read from BUGS.md (the same file the answer key lives in).
function readBugs() {
  const file = path.join(root, 'BUGS.md')
  if (!existsSync(file)) return []
  return readFileSync(file, 'utf8')
    .split('\n')
    .map((line) => line.match(/^\|\s*`bug-(\d\d)`\s*\|(.*)\|\s*$/))
    .filter(Boolean)
    .map((m) => {
      const cells = m[2].split('|').map((c) => c.trim())
      return { id: m[1], category: cells[0].toLowerCase(), symptom: cells[3] ?? '' }
    })
}
const bugs = readBugs()
const keyText = bugs.map((b) => `- bug ${b.id} (${b.category}): ${b.symptom}`).join('\n')

let state = { findings: [] }
if (existsSync(stateFile)) {
  try {
    state = JSON.parse(readFileSync(stateFile, 'utf8'))
  } catch {
    console.warn('findings.json was unreadable; starting empty')
  }
}
state.frozen = state.frozen === true // frozen: stop reading the Sheet, keep what is on screen
const save = () => {
  writeFileSync(`${stateFile}.tmp`, JSON.stringify(state, null, 2))
  renameSync(`${stateFile}.tmp`, stateFile)
}

function askClaude(prompt) {
  return new Promise((resolve, reject) => {
    // No tools, no saved session, neutral folder: the finding is untrusted text.
    const cliArgs = ['-p', '--tools', '', '--no-session-persistence', '--output-format', 'text']
    if (model) cliArgs.push('--model', model)
    const child = spawn('claude', cliArgs, { cwd: os.tmpdir(), stdio: ['pipe', 'pipe', 'pipe'] })
    let out = ''
    let err = ''
    const timer = setTimeout(() => child.kill('SIGKILL'), 90_000)
    child.stdout.on('data', (d) => (out += d))
    child.stderr.on('data', (d) => (err += d))
    child.on('error', (e) => (clearTimeout(timer), reject(e)))
    child.on('close', (code) => {
      clearTimeout(timer)
      code === 0 ? resolve(out) : reject(new Error(`claude exited ${code}: ${err.slice(0, 200)}`))
    })
    child.stdin.end(prompt)
  })
}

// Stand-in used with --fake so the page can be tried without calling Claude.
function fakeClassify(text) {
  const t = text.toLowerCase()
  if (/scoreboard|rank|order/.test(t)) return { category: 'obvious', bug: '01', partial: [], reason: 'fake: scoreboard' }
  if (/hard|fruit|meat/.test(t)) return { category: 'curious', bug: '05', partial: [], reason: 'fake: hard rig' }
  if (/attempt/.test(t)) return { category: 'intuitive', bug: null, partial: ['02', '08', '09'], reason: 'fake: attempts' }
  return { category: 'intuitive', bug: null, partial: [], reason: 'fake: default' }
}

let working = false
async function classifyPending() {
  if (working) return
  working = true
  try {
    for (const f of state.findings) {
      if (f.status !== 'pending') continue
      try {
        const result = fake ? fakeClassify(f.text) : parseClassification(await askClaude(buildPrompt(keyText, f)))
        if (!result) throw new Error('reply was not a valid classification')
        Object.assign(f, { ...result, status: 'done' })
        console.log(`classified ${f.id} -> ${f.category}${f.bug ? ` (bug ${f.bug})` : f.partial?.length ? ` (partial: ${f.partial.join(', ')})` : ''}`)
      } catch (e) {
        f.tries = (f.tries ?? 0) + 1
        if (f.tries >= MAX_TRIES) f.status = 'failed'
        console.warn(`classify ${f.id} failed (${f.tries}/${MAX_TRIES}): ${e.message}`)
      }
      save()
    }
  } finally {
    working = false
  }
}

let lastPoll = { at: null, error: null }
let polling = false
async function poll() {
  if (state.frozen) {
    classifyPending() // still finish anything already collected
    return
  }
  if (polling) return // a check is already in progress
  polling = true
  try {
    const res = await fetch(source)
    const data = await res.json()
    if (!res.ok || !data || data.ok !== true || !Array.isArray(data.records)) throw new Error('bad reply from source')
    const seen = new Set(state.findings.map((f) => f.id))
    let added = 0
    for (const r of data.records) {
      if (typeof r?.text !== 'string' || typeof r?.name !== 'string' || typeof r?.at !== 'string') continue
      const id = findingId(r)
      if (seen.has(id)) continue
      seen.add(id)
      state.findings.push({ id, at: r.at, name: r.name, text: r.text, status: 'pending', category: null, bug: null, partial: [], reason: '', tries: 0, hidden: false })
      added++
    }
    if (added) {
      console.log(`+${added} new finding(s)`)
      save()
    }
    lastPoll = { at: new Date().toISOString(), error: null }
  } catch (e) {
    lastPoll = { at: lastPoll.at, error: e.message }
    console.warn('poll failed:', e.message)
  } finally {
    polling = false
  }
  classifyPending()
}

const json = (res, code, body) => res.writeHead(code, { 'Content-Type': 'application/json' }).end(JSON.stringify(body))
const readBody = (req) =>
  new Promise((resolve) => {
    let b = ''
    req.on('data', (c) => (b += c))
    req.on('end', () => resolve(b))
  })

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost')
    if (req.method === 'GET' && url.pathname === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(readFileSync(path.join(here, 'index.html')))
    } else if (req.method === 'GET' && url.pathname === '/api/findings') {
      json(res, 200, { frozen: state.frozen, findings: state.findings, coverage: coverage(state.findings.filter((f) => !f.hidden)), bugs, lastPoll, classifier: fake ? 'fake' : 'claude' })
    } else if (req.method === 'POST' && url.pathname === '/api/reclassify') {
      for (const f of state.findings) Object.assign(f, { status: 'pending', category: null, bug: null, partial: [], reason: '', tries: 0 })
      save()
      classifyPending()
      json(res, 200, { ok: true })
    } else if (req.method === 'POST' && url.pathname === '/api/hide') {
      let body = {}
      try {
        body = JSON.parse(await readBody(req))
      } catch {
        /* ignore */
      }
      const f = state.findings.find((x) => x.id === body.id)
      if (f) {
        f.hidden = body.hidden !== false
        save()
      }
      json(res, 200, { ok: Boolean(f) })
    } else if (req.method === 'POST' && url.pathname === '/api/poll') {
      // "Poll now": check the Sheet immediately. Not while frozen, so a frozen page cannot change.
      if (state.frozen) return json(res, 200, { ok: false, frozen: true })
      await poll()
      json(res, 200, { ok: true, lastPoll })
    } else if (req.method === 'POST' && url.pathname === '/api/freeze') {
      let body = {}
      try {
        body = JSON.parse(await readBody(req))
      } catch {
        /* ignore */
      }
      state.frozen = body.frozen === true
      save()
      console.log(state.frozen ? 'FROZEN: no longer reading the Sheet' : 'resumed: reading the Sheet again')
      if (!state.frozen) poll()
      json(res, 200, { ok: true, frozen: state.frozen })
    } else if (req.method === 'POST' && url.pathname === '/api/retry') {
      for (const f of state.findings) if (f.status === 'failed') Object.assign(f, { status: 'pending', tries: 0 })
      save()
      classifyPending()
      json(res, 200, { ok: true })
    } else {
      json(res, 404, { ok: false })
    }
  })
  .listen(port, '127.0.0.1', () => {
    console.log(`Findings page: http://localhost:${port}/   (source: ${source}, classifier: ${fake ? 'fake' : 'claude -p'})`)
    poll()
    setInterval(poll, intervalMs)
  })
