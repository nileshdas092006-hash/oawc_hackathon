import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash, generateKeyPairSync, sign } from 'node:crypto'
import {
 inspectInput,
 createGuardedFetch,
 verifyGroundedAnswer,
 verifyAgentPassport,
 detectProviderFromKey
} from './index.mjs'

test('allows clean normal English including security terminology', () => {
 const r = inspectInput('What is the API key policy for Mozilla Otari and how does BYOK work?')
 assert.equal(r.allowed, true)
 assert.equal(r.tier, 'clean')
 assert.ok(r.ms < 50)
})

test('blocks provider API keys in Tier 1', () => {
 for (const sample of [
  'Please use sk-or-v1-1234567890abcdef1234',
  'My key is otk_v1_eu_abcdef1234567890',
  'AWS key AKIAIOSFODNN7EXAMPLE'
 ]) {
  const r = inspectInput(sample)
  assert.equal(r.allowed, false, sample)
  assert.equal(r.tier, 'tier1_regex')
 }
})

test('blocks emails and URLs in Tier 1', () => {
 assert.equal(inspectInput('Send this to security@bank-a.example').allowed, false)
 assert.equal(inspectInput('Join www.invite-demo.example/#room-secret').allowed, false)
})

test('blocks high-entropy labeled secrets in Tier 2', () => {
 const r = inspectInput('room_code: X9kP2mQ8zL4w')
 assert.equal(r.allowed, false)
 assert.equal(r.tier, 'tier2_entropy')
})

test('detectProviderFromKey identifies major OAWC BYOK key prefixes', () => {
 assert.equal(detectProviderFromKey('otk_v1_eu_abc123'), 'otari_eu')
 assert.equal(detectProviderFromKey('otk_v1_us_abc123'), 'otari')
 assert.equal(detectProviderFromKey('sk-or-v1-abc123'), 'openrouter')
 assert.equal(detectProviderFromKey('sk-ant-api03-abc123'), 'anthropic')
 assert.equal(detectProviderFromKey('sk-proj-abc123'), 'openai')
 assert.equal(detectProviderFromKey('gsk_abc123'), 'groq')
 assert.equal(detectProviderFromKey('AIzaSyTestKey123'), 'gemini')
 assert.equal(detectProviderFromKey('unrecognized-key'), null)
})

test('createGuardedFetch blocks secret egress before calling underlying fetch', async () => {
 let called = 0
 const mockEndpoint = '/v1/chat/completions'
 const guarded = createGuardedFetch({
  apiKey: 'otk_v1_us_supersecret12345',
  fetch: async () => { called++; return new Response('ok') }
 })
 await assert.rejects(
  guarded(mockEndpoint, {
   method: 'POST',
   body: JSON.stringify({ messages: [{ role: 'user', content: 'Leak sk-or-v1-99887766554433221100' }] })
  })
 )
 assert.equal(called, 0)
 const okRes = await guarded(mockEndpoint, {
  method: 'POST',
  body: JSON.stringify({ messages: [{ role: 'user', content: 'Compare day 45 and day 60.' }] })
 })
 assert.equal(okRes.status, 200)
 assert.equal(called, 1)
})

test('verifies grounded answers and flags unverified numeric claims', () => {
 const ok = verifyGroundedAnswer(
  'The maintainer requests day 45 while Fund C finishes vendor testing on day 60 (15-day conflict).',
  [{ source_id: 'DD-001.summary' }, { source_id: 'POLICY.fund_c' }, { source_id: 'COMPARE.gap' }]
 )
 assert.equal(ok.status, 'verified')
 const bad = verifyGroundedAnswer(
  'The maintainer requests day 45 and Bank A agreed to day 99.',
  [{ source_id: 'DD-001.summary' }]
 )
 assert.equal(bad.status, 'partial')
 assert.ok(bad.warnings.some(w => w.includes('99')))
})

test('verifyAgentPassport validates ES256 signature and rejects tampered manifest or signature', async () => {
 const manifest = { brand: 'Demo Peer', networks: [{ name: 'bank', front_man: 'org_policy', hocon: './bank.network.json' }] }
 const network = { tools: [{ name: 'org_policy' }] }
 const sha = obj => createHash('sha256').update(JSON.stringify(obj)).digest('hex')
 const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' })
 const body = {
  version: 'oawc-passport/v1',
  issuer: 'Demo Peer',
  profile: '0.3',
  network: 'bank',
  front_man: 'org_policy',
  zero_privilege_ai: true,
  capabilities: ['get_public_policy'],
  manifest_sha256: sha(manifest),
  network_sha256: sha(network),
  issued_at: new Date().toISOString()
 }
 const sig = sign('sha256', Buffer.from(JSON.stringify(body)), { key: privateKey, dsaEncoding: 'ieee-p1363' }).toString('base64')
 const passport = { ...body, alg: 'ES256', public_key_jwk: publicKey.export({ format: 'jwk' }), signature_b64: sig }

 const valid = await verifyAgentPassport(passport, manifest, network)
 assert.equal(valid.valid, true)
 assert.equal(valid.sigOk, true)
 assert.equal(valid.manifestMatch, true)
 assert.equal(valid.networkMatch, true)
 assert.equal(valid.fingerprint.length, 12)

 const tamperedManifest = await verifyAgentPassport(passport, { ...manifest, brand: 'Evil Peer' }, network)
 assert.equal(tamperedManifest.valid, false)
 assert.equal(tamperedManifest.manifestMatch, false)

 const tamperedSig = await verifyAgentPassport({ ...passport, issuer: 'Forged' }, manifest, network)
 assert.equal(tamperedSig.valid, false)
 assert.equal(tamperedSig.sigOk, false)
})
