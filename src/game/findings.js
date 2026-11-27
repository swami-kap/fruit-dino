// Pure logic for findings: what a player writes down while bug hunting. No React, no storage.

import { isValidName, normalizeName } from './scores.js'

export const MAX_FINDING_LENGTH = 500

// Trim and drop control characters (keeps normal newlines and tabs).
export function normalizeFindingText(raw) {
  // eslint-disable-next-line no-control-regex
  return typeof raw === 'string' ? raw.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim() : ''
}

export function isValidFindingText(raw) {
  const text = normalizeFindingText(raw)
  return text.length >= 1 && text.length <= MAX_FINDING_LENGTH
}

export function isValidFinding(f) {
  return (
    typeof f === 'object' &&
    f !== null &&
    isValidName(f.name) &&
    isValidFindingText(f.text) &&
    typeof f.at === 'string' &&
    f.at.length > 0
  )
}

export function makeFinding({ name, text, now = new Date() }) {
  const finding = { name: normalizeName(name), text: normalizeFindingText(text), at: now.toISOString() }
  if (!isValidFinding(finding)) throw new RangeError('invalid finding')
  return finding
}
