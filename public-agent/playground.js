import { inspectInput } from './guard.mjs'
import { verifyGroundedAnswer } from './evidence.mjs'
import { verifyAgentPassport } from './passport.mjs'
import { peer } from './profiles.mjs'

const el = id => document.getElementById(id)
const stamp = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })

function runGuard(){
 const text = el('pgInput')?.value || ''
 const verdict = inspectInput(text)
 const badge = el('pgGuardBadge')
 if(badge){
  badge.textContent = (verdict.allowed
   ? (verdict.advisories.length ? 'Advisory · ' + verdict.ms + 'ms' : 'Clean · ' + verdict.ms + 'ms (0 network)')
   : 'Blocked (' + verdict.tier + ') · ' + verdict.ms + 'ms') + ' · ' + stamp()
  badge.className = 'pill-badge' + (!verdict.allowed ? ' bad' : verdict.advisories.length ? ' warn' : '')
 }
 el('pgGuardOut').textContent = JSON.stringify({ ...verdict, checked_at: new Date().toISOString() }, null, 2)
}

function runEvidence(){
 const t0 = performance.now()
 const reply = el('pgReply')?.value || ''
 const audit = verifyGroundedAnswer(reply, [{ source_id: 'DD-001.summary' }, { source_id: 'POLICY.fund_c' }])
 const ms = Math.max(0.1, Math.round((performance.now() - t0) * 10) / 10)
 const badge = el('pgEvBadge')
 if(badge){
  badge.textContent = (audit.status === 'verified'
   ? 'Verified · 0 hallucinated numbers'
   : 'Flagged · ' + audit.warnings.length + ' warning(s)') + ' · ' + ms + 'ms · ' + stamp()
  badge.className = 'pill-badge' + (audit.status === 'verified' ? '' : ' warn')
 }
 el('pgEvOut').textContent = JSON.stringify({ ...audit, ms, checked_at: new Date().toISOString() }, null, 2)
}

async function verifyOrigin(label, origin){
 const mRes = await fetch(new URL('/agent-manifest.json', origin), { credentials: 'omit', cache: 'no-store' })
 if(!mRes.ok) throw Error(label + ' manifest HTTP ' + mRes.status)
 const manifest = await mRes.json()
 const netUrl = manifest.networks?.[0]?.hocon
 const [pRes, nRes] = await Promise.all([
  fetch(new URL('/.well-known/agent-passport.json', origin), { credentials: 'omit', cache: 'no-store' }),
  fetch(new URL(netUrl, origin), { credentials: 'omit', cache: 'no-store' })
 ])
 if(!pRes.ok) throw Error(label + ' passport HTTP ' + pRes.status)
 if(!nRes.ok) throw Error(label + ' network HTTP ' + nRes.status)
 const [passport, network] = await Promise.all([pRes.json(), nRes.json()])
 const verdict = await verifyAgentPassport(passport, manifest, network)
 return { site: label, origin, ...verdict }
}

async function runPassport(){
 const badge = el('pgPassBadge'), out = el('pgPassOut')
 badge.textContent = 'Verifying ES256 signatures…'; badge.className = 'pill-badge warn'
 const targets = [['Local Origin', location.origin]]
 if(peer && peer !== location.origin) targets.push(['Peer (Org Policy)', peer])
 const results = []
 for(const [label, origin] of targets){
  try{ results.push(await verifyOrigin(label, origin)) }
  catch(err){ results.push({ site: label, origin, valid: false, reason: err?.message || 'Fetch error' }) }
 }
 const allValid = results.length > 0 && results.every(r => r.valid)
 badge.textContent = (allValid ? 'All Passports ES256 Verified' : 'Partial / Local Check Complete') + ' · ' + stamp()
 badge.className = 'pill-badge' + (allValid ? '' : ' warn')
 out.textContent = JSON.stringify(results, null, 2)
}

for(const btn of document.querySelectorAll('[data-sample]')){
 btn.onclick = () => { el('pgInput').value = btn.dataset.sample; runGuard() }
}
for(const btn of document.querySelectorAll('[data-reply]')){
 btn.onclick = () => { el('pgReply').value = btn.dataset.reply; runEvidence() }
}
el('pgRunGuard').onclick = runGuard
el('pgRunEvidence').onclick = runEvidence
el('pgRunPassport').onclick = runPassport
el('pgCopy').onclick = async () => {
 try{
  await navigator.clipboard.writeText(el('pgSnippet').textContent)
  el('pgCopy').textContent = 'Copied ✓'
  setTimeout(() => { el('pgCopy').textContent = 'Copy snippet' }, 1800)
 }catch{ el('pgCopy').textContent = 'Select & copy manually' }
}
runGuard()
runEvidence()
