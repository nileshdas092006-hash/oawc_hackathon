import test from 'node:test'
import assert from 'node:assert/strict'
import { inspectInput, verifyGroundedAnswer } from './index.mjs'

test('allows clean normal English including security terminology', () => {
  const r = inspectInput('What is the API key policy for Mozilla Otari?')
  assert.equal(r.allowed, true)
})

test('blocks provider API keys in Tier 1', () => {
  const r = inspectInput('Please use sk-or-v1-1234567890abcdef1234567890 for DD-001')
  assert.equal(r.allowed, false)
  assert.equal(r.tier, 'tier1_regex')
})

test('blocks emails and URLs in Tier 1', () => {
  assert.equal(inspectInput('Send to lead@bank-a.example').allowed, false)
  assert.equal(inspectInput('Open https://example.org/#invite').allowed, false)
})

test('blocks high-entropy labeled secrets in Tier 2', () => {
  const r = inspectInput('room_code: X9kP2mQ8zL4w9B2v')
  assert.equal(r.allowed, false)
})

test('verifies grounded answers and flags unverified numeric claims', () => {
  const ok = verifyGroundedAnswer('DD-001 targets day 45 while Fund C finishes testing on day 60.', [
    { source_id: 'DD-001.summary' },
    { source_id: 'POLICY.fund_c' }
  ])
  assert.equal(ok.status, 'verified')

  const bad = verifyGroundedAnswer('Fund C finishes testing on day 99.', [
    { source_id: 'POLICY.fund_c' }
  ])
  assert.equal(bad.status, 'partial')
})
