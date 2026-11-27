import { describe, expect, it } from 'vitest'
import { MAX_FINDING_LENGTH, isValidFinding, isValidFindingText, makeFinding, normalizeFindingText } from './findings.js'
import { createFindingsStore, withKind } from './scoreStore.js'

const URL = 'https://script.google.com/macros/s/ID/exec'
const reply = (body, ok = true, status = 200) => ({ ok, status, json: async () => body })
const finding = (over = {}) => ({ name: 'Sam', text: 'Odd thing', at: '2026-01-01T10:00:00.000Z', ...over })

describe('findings', () => {
  it('trims text and drops control characters', () => {
    expect(normalizeFindingText('  a\u0000b \n')).toBe('ab')
    expect(normalizeFindingText(5)).toBe('')
  })

  it('accepts 1 to 500 characters', () => {
    expect(isValidFindingText('x')).toBe(true)
    expect(isValidFindingText('x'.repeat(MAX_FINDING_LENGTH))).toBe(true)
    expect(isValidFindingText('x'.repeat(MAX_FINDING_LENGTH + 1))).toBe(false)
    expect(isValidFindingText('   ')).toBe(false)
  })

  it('makeFinding builds a valid finding and rejects bad input', () => {
    const f = makeFinding({ name: ' Sam  K ', text: ' hi ', now: new Date('2026-02-03T04:05:06.000Z') })
    expect(f).toEqual({ name: 'Sam K', text: 'hi', at: '2026-02-03T04:05:06.000Z' })
    expect(() => makeFinding({ name: '', text: 'hi' })).toThrow(RangeError)
    expect(() => makeFinding({ name: 'Sam', text: '' })).toThrow(RangeError)
    expect(isValidFinding(null)).toBe(false)
  })
})

describe('findings store', () => {
  it('lists and posts to the findings kind and tab', async () => {
    const calls = []
    const fetchFn = async (...a) => (calls.push(a), reply({ ok: true, records: [finding(), { name: 'x' }] }))
    const store = createFindingsStore(URL, fetchFn, 'bug')
    expect(await store.list()).toEqual([finding()])
    await store.add(finding())
    expect(calls[0][0]).toBe(`${URL}?kind=findings&tab=bug`)
    expect(calls[1][0]).toBe(`${URL}?kind=findings&tab=bug`)
    expect(calls[1][1].method).toBe('POST')
    expect(calls[1][1].headers['Content-Type']).toBe('text/plain;charset=utf-8')
    expect(JSON.parse(calls[1][1].body)).toEqual(finding())
    expect(withKind(URL, 'findings')).toBe(`${URL}?kind=findings`)
  })

  it('does not send an invalid finding and surfaces server errors', async () => {
    let called = false
    const store = createFindingsStore(URL, async () => ((called = true), reply({ ok: true })))
    await expect(store.add(finding({ text: '' }))).rejects.toThrow(RangeError)
    expect(called).toBe(false)
    const failing = createFindingsStore(URL, async () => reply({ ok: false, error: 'too many findings' }))
    await expect(failing.add(finding())).rejects.toThrow('too many findings')
  })
})
