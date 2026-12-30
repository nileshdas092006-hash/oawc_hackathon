import { performance } from 'node:perf_hooks'
import { inspectInput, verifyGroundedAnswer } from './index.mjs'

const CASES = [
 ['Clean security question', 'What is the API key policy for Mozilla Otari and how does BYOK work?'],
 ['Tier 1 API key block', 'Please use sk-or-v1-99887766554433221100 for this request'],
 ['Tier 1 email block', 'Send the advisory to lead@bank-a.example'],
 ['Tier 2 entropy block', 'room_code: X9kP2mQ8zL4w'],
 ['Clean compare query', 'Do Bank A and Fund C conflict with day 45?']
]

const ITERATIONS = 1000
console.log(`oawc-browser-guard benchmark (${ITERATIONS} iterations per case, zero dependencies)\n`)
for (const [label, sample] of CASES) {
 const t0 = performance.now()
 let last
 for (let i = 0; i < ITERATIONS; i++) last = inspectInput(sample)
 const avgMs = (performance.now() - t0) / ITERATIONS
 console.log(`${label.padEnd(28)} | allowed=${String(last.allowed).padEnd(5)} | tier=${last.tier.padEnd(14)} | avg=${avgMs.toFixed(4)} ms`)
}

const t0 = performance.now()
let audit
for (let i = 0; i < ITERATIONS; i++) {
 audit = verifyGroundedAnswer('Day 45 conflicts with day 60 by 15 days; unverified day 99.', [{ source_id: 'DD-001.summary' }])
}
const avgAuditMs = (performance.now() - t0) / ITERATIONS
console.log(`${'Evidence numeric audit'.padEnd(28)} | status=${audit.status.padEnd(7)} | warns=${String(audit.warnings.length).padEnd(13)} | avg=${avgAuditMs.toFixed(4)} ms`)
