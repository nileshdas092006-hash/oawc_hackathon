// Canonical public evidence store + lightweight client-side citation & hallucination verifier.
// Every fact used by the public AI carries an immutable source_id and exact text.
// No private calendars, room state, keys, or signing data exist here.

export const SCHEDULE={target:45,ready:60}
export const GAP=Math.max(0,SCHEDULE.ready-SCHEDULE.target)

export const EVIDENCE_ITEMS=[
 {
  id:'DD-001.summary',
  label:'DD-001 · Log4Shell',
  text:'DD-001 is a fictional Log4Shell exercise based on CVE-2021-44228. The maintainer requests disclosure on day 45 and requires patch verification. Dates are relative to the exercise start.'
 },
 {
  id:'POLICY.bank_a',
  label:'Org Policy · Bank A',
  text:'Bank A requires security lead approval.'
 },
 {
  id:'POLICY.fund_c',
  label:'Org Policy · Fund C',
  text:'Fund C requires vendor testing through day 60.'
 },
 {
  id:'COMPARE.gap',
  label:'Schedule Comparison',
  text:`Day ${SCHEDULE.target} conflicts with Fund C vendor testing through day ${SCHEDULE.ready}, creating a ${GAP}-day gap before everyone is ready.`
 },
 {
  id:'DD-002.summary',
  label:'DD-002 · Library update',
  text:'DD-002 is a fictional library update exercise. Coordinate the bank maintenance window with the fund vendor check. A failed readiness check keeps publication locked even after a date vote.'
 },
 {
  id:'CUSTOM.rules',
  label:'Custom Case Rules',
  text:'Custom fictional case: enter a public ID of 3 to 32 uppercase letters, digits, or hyphens starting with a letter or digit. Choose 3 to 5 desks and a shared window of at least 5 days within days 1 to 90.'
 },
 {
  id:'WORKFLOW.steps',
  label:'8-Step Workflow',
  text:'1. Open the private room, choose a case, 3 to 5 desks, and a shared day window. 2. Create single-use invitations, open each desk once, and compare the room code and fingerprints independently. 3. Review the same rules and sign at every desk. 4. Each desk approves its key contribution. 5. Set and confirm a private schedule at each desk (never in public chat). 6. Run the secure comparison to find the first common date. 7. Each desk votes on the date and runs the sample readiness check (a failed check blocks publication). 8. Review and unanimously approve the public notice before opening the public JSON record.'
 },
 {
  id:'ARCH.boundary',
  label:'Trust Boundary',
  text:'Array separates two layers: a public Open Agentic Web layer for discovery and policy comparison, and an isolated private cryptographic room. The public AI has zero access to private schedules, room invitations, signing keys, voting, or publication APIs.'
 },
 {
  id:'ARCH.crypto',
  label:'Private Room Crypto',
  text:'The separate private room uses client-side Zero-Knowledge proofs (Groth16), threshold BFV homomorphic encryption, Z3 constraint checks, MASCOT MPC benchmarks, and AnonCreds. Human approvals require trusted browser events (isTrusted).'
 },
 {
  id:'RUNTIME.oawc',
  label:'Open Agentic Web',
  text:'Array conforms to the Open Agentic Web specification using declarative JSON agent networks, a browser-native Neuro SAN runtime, read-only website_* actions, and explicit user consent before cross-origin peer consultation.'
 },
 {
  id:'RUNTIME.providers',
  label:'AI Providers & Otari',
  text:'Visitors can run On-Device Gemini Nano (when available in Chrome), Guided Demo (zero key, scripted cross-origin walkthrough), or Bring Your Own Key (BYOK) via OpenRouter, Mozilla Otari (US and EU endpoints), or a custom HTTPS OpenAI-compatible provider. API keys stay in the browser and go only to the chosen provider.'
 }
]

export const EVIDENCE_MAP=Object.fromEntries(EVIDENCE_ITEMS.map(item=>[item.id,item]))

const norm=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()

// Verify structured citations & concrete numeric claims against the retrieved evidence pool.
export function verifyGroundedAnswer(answer,citations=[],allowedIds=null){
 const pool=allowedIds?EVIDENCE_ITEMS.filter(e=>allowedIds.has(e.id)):EVIDENCE_ITEMS
 const poolById=Object.fromEntries(pool.map(e=>[e.id,e]))
 const combinedText=norm(pool.map(e=>e.text).join(' '))
 const combinedNums=new Set((pool.map(e=>e.text).join(' ').match(/\b\d+\b/g)||[]))

 const validCitations=[]
 const droppedCitations=[]
 const warnings=[]

 for(const c of Array.isArray(citations)?citations:[]){
  const id=c?.source_id||c?.id
  const source=poolById[id]
  if(!source){
   droppedCitations.push({id:id||'unknown',reason:'Source not retrieved in this turn'})
   continue
  }
  const quote=typeof c.quote==='string'?c.quote.trim():''
  if(quote&&!norm(source.text).includes(norm(quote))){
   droppedCitations.push({id,reason:'Quoted phrase not found verbatim in source'})
   continue
  }
  validCitations.push({id,label:source.label,quote:quote||source.text.slice(0,140)})
 }

 // Catch fabricated numbers that never appear in any retrieved evidence (ignoring list indices 1-8 when explaining steps).
 const answerNums=(String(answer||'').match(/\b\d+\b/g)||[]).filter(n=>Number(n)>=10)
 const ungroundedNums=[...new Set(answerNums.filter(n=>!combinedNums.has(n)&&!combinedText.includes(n)))]
 if(ungroundedNums.length){
  warnings.push(`Unverified numeric value(s): ${ungroundedNums.join(', ')}`)
 }
 if(droppedCitations.length){
  warnings.push(`${droppedCitations.length} citation(s) could not be verified verbatim`)
 }

 const status=droppedCitations.length||ungroundedNums.length?'partial':(validCitations.length?'verified':'unverified')
 return {verified:status==='verified',status,validCitations,droppedCitations,warnings,ungroundedNums}
}

export function extractStructuredReply(raw){
 if(typeof raw!=='string')return null
 const trimmed=raw.trim()
 const jsonMatch=trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i)
 const candidate=jsonMatch?jsonMatch[1].trim():trimmed
 if(!candidate.startsWith('{')||!candidate.endsWith('}'))return null
 try{
  const obj=JSON.parse(candidate)
  if(typeof obj!=='object'||obj===null||typeof obj.answer!=='string')return null
  return {
   route:['relevant_public','sensitive_or_private','out_of_scope'].includes(obj.route)?obj.route:'relevant_public',
   answer:obj.answer.trim(),
   citations:Array.isArray(obj.citations)?obj.citations:[],
   abstained:Boolean(obj.abstained),
   suggested_followups:Array.isArray(obj.suggested_followups)?obj.suggested_followups.filter(x=>typeof x==='string').slice(0,3):[]
  }
 }catch{
  return null
 }
}
