// Standalone, zero-dependency 3-tier pre-flight privacy & secret guard for Open Agentic Web sites.
// Tier 1: Deterministic regex + checksums (Luhn) — inline, synchronous (<5ms).
// Tier 2: Context-anchored keyword + Shannon entropy — inline, synchronous (<10ms).
// Tier 3: Lightweight unstructured PII advisory scanner — non-blocking, informational only.

export function shannonEntropy(str){
 if(!str||typeof str!=='string')return 0
 const freq=new Map()
 for(const ch of str)freq.set(ch,(freq.get(ch)||0)+1)
 let h=0
 for(const count of freq.values()){
  const p=count/str.length
  h-=p*Math.log2(p)
 }
 return h
}

export function passesLuhn(digits){
 if(!/^\d{13,19}$/.test(digits))return false
 let sum=0,alt=false
 for(let i=digits.length-1;i>=0;i--){
  let n=digits.charCodeAt(i)-48
  if(alt){n*=2;if(n>9)n-=9}
  sum+=n;alt=!alt
 }
 return sum%10===0
}

const TIER1_PATTERNS=[
 {id:'aws_key',label:'AWS access key',re:/\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/},
 {id:'provider_key',label:'API key or access token',re:/\b(?:sk-(?:or|ant|proj|svcacct|live|test)-[A-Za-z0-9_-]{8,}|sk-[A-Za-z0-9]{20,}|otk_(?:v1_(?:eu|us)_)?[A-Za-z0-9_-]{8,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|AIza[0-9A-Za-z_-]{20,}|xox[baprs]-[A-Za-z0-9-]{10,})\b/},
 {id:'jwt',label:'Bearer / JWT token',re:/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{6,}\b/},
 {id:'pem_key',label:'Private key block',re:/-----BEGIN\s+(?:[A-Z0-9 ]+\s+)?PRIVATE KEY-----/i},
 {id:'email',label:'Email address',re:/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/},
 {id:'url_secret',label:'URL or invite link',re:/https?:\/\/[^\s]+|www\.[^\s]+/i},
 {id:'bearer_hdr',label:'Authorization header',re:/\bbearer\s+[A-Za-z0-9._~+/-]{10,}/i}
]

// Context-anchored keywords: only trigger when a label/assignment sits near a high-entropy or code-like value.
const CONTEXT_ANCHOR_RE=/\b(?:api[_ -]?key|secret|password|passphrase|token|room[_ -]?code|invite(?:[_ -]?code)?|invitation|private[_ -]?key|seed[_ -]?phrase|signing[_ -]?key|auth[_ -]?key)\s*(?:[:=]\s*|is\s+|\s+)([^\s,;]{6,80})/gi

const TIER3_PII_ADVISORIES=[
 {id:'phone_like',label:'Possible phone number',re:/(?<!\d)(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{3}\)|\d{3})[\s.-]?\d{3}[\s.-]?\d{4}(?!\d)/},
 {id:'ssn_like',label:'Possible government ID pattern',re:/\b\d{3}-\d{2}-\d{4}\b/},
 {id:'private_schedule_hint',label:'Possible private schedule value',re:/\b(?:my|our)\s+(?:desk(?:'s)?\s+)?(?:actual|internal|private|real)\s+(?:schedule|availability|calendar|deadline|window)\b/i}
]

export function inspectInput(rawText){
 const start=typeof performance!=='undefined'?performance.now():Date.now()
 const elapsed=()=>Math.max(0,Math.round(((typeof performance!=='undefined'?performance.now():Date.now())-start)*10)/10)

 if(typeof rawText!=='string'||!rawText.trim()){
  return {allowed:false,tier:'validation',code:'empty',reason:'Please enter a question.',advisories:[],ms:elapsed()}
 }
 const text=rawText.normalize('NFKC').trim()
 if(text.length>600){
  return {allowed:false,tier:'validation',code:'length',reason:'Please keep public questions under 600 characters.',advisories:[],ms:elapsed()}
 }

 // Tier 1: Deterministic high-precision regex + Luhn checksum (<5ms)
 for(const rule of TIER1_PATTERNS){
  if(rule.re.test(text)){
   return {allowed:false,tier:'tier1_regex',code:rule.id,reason:`Looks like a ${rule.label.toLowerCase()}. Please remove it before sending — this public chat never needs keys, emails, or invite links.`,advisories:[],ms:elapsed()}
  }
 }
 // Credit-card checksum scan (reduces false positives vs raw digit regex)
 const cardCandidates=text.match(/\b(?:\d[ -]?){13,19}\b/g)||[]
 for(const cand of cardCandidates){
  const digits=cand.replace(/\D/g,'')
  if(digits.length>=13&&digits.length<=19&&passesLuhn(digits)){
   return {allowed:false,tier:'tier1_checksum',code:'card_number',reason:'Looks like a payment card number (Luhn match). Please remove it before sending.',advisories:[],ms:elapsed()}
  }
 }

 // Tier 2: Context-anchored keyword + Shannon entropy (<10ms)
 // Only triggers when a secret-like label sits within ~20 chars of a high-entropy / code-like value.
 CONTEXT_ANCHOR_RE.lastIndex=0
 let m
 while((m=CONTEXT_ANCHOR_RE.exec(text))!==null){
  const val=m[1].replace(/[.,!?)"'`]+$/,'')
  const entropy=shannonEntropy(val)
  const hasDigit=/\d/.test(val)
  const hasUpper=/[A-Z]/.test(val)
  const hasLower=/[a-z]/.test(val)
  const hasSym=/[_/.+\-]/.test(val)
  const classes=[hasDigit,hasUpper,hasLower,hasSym].filter(Boolean).length
  const isNormalWord=/^(?:rules?|policy|policies|work|works|needed|required|check|checks|step|steps|format|public|private|local|here|there|shared|browser|key|keys|valid|invalid|optional|missing|empty|wrong|safe|unsafe|about|what|when|where|how|why|which|your|their|this|that|does|should|can|will|would|could|have|has|from|with|into|onto|never|only|each|both|some|many|more|most|less|just|also|very|even|used|uses|using|mean|means|like|help|show|find|read|give|list|open|link|links|room|desk|desks|case|cases|day|days|date|dates|time|times)$/i.test(val)
  if(isNormalWord)continue
  const isAssigned=/[:=]/.test(m[0])
  if((isAssigned&&(entropy>=2.5||hasDigit)&&val.length>=6)||(entropy>=3.25&&classes>=2&&val.length>=8)){
   return {allowed:false,tier:'tier2_entropy',code:'context_secret',reason:'This looks like a credential, room code, or token next to a sensitive label. Keep secrets and invitations strictly out of the public chat.',advisories:[],ms:elapsed()}
  }
 }

 // Tier 3: Non-blocking unstructured PII / private-context advisory (does not reject the prompt)
 const advisories=[]
 for(const rule of TIER3_PII_ADVISORIES){
  if(rule.re.test(text))advisories.push({id:rule.id,label:rule.label})
 }

 return {allowed:true,tier:'clean',text,advisories,ms:elapsed()}
}

// Drop-in fetch wrapper for any Open Agentic Web (OAWC) site using BYOK / Otari / OpenRouter.
// Inspects JSON chat completion message payloads before network egress and blocks secret leaks locally.
export function createGuardedFetch(options={}){
 const baseFetch=options.fetch||globalThis.fetch?.bind(globalThis)
 const onBlock=typeof options.onBlock==='function'?options.onBlock:null
 const blockedKey=typeof options.apiKey==='string'?options.apiKey:''
 return async function guardedFetch(url,init={}){
  if((init.method||'GET').toUpperCase()==='POST'&&typeof init.body==='string'){
   if(blockedKey&&blockedKey.length>10&&init.body.includes(blockedKey)){
    const verdict={allowed:false,tier:'tier1_key_echo',code:'byok_key_in_body',reason:'Blocked visitor API key from being echoed inside the LLM request body.',advisories:[],ms:0}
    if(onBlock)onBlock(verdict,url)
    throw new Error(verdict.reason)
   }
   try{
    const parsed=JSON.parse(init.body)
    const msgs=Array.isArray(parsed?.messages)?parsed.messages:[]
    for(const m of msgs){
     if(m?.role==='user'&&typeof m.content==='string'){
      const verdict=inspectInput(m.content)
      if(!verdict.allowed){
       if(onBlock)onBlock(verdict,url)
       throw new Error(verdict.reason)
      }
     }
    }
   }catch(err){
    if(err?.message&&err.message.includes('Blocked')||err?.message?.includes('remove it')||err?.message?.includes('credential'))throw err
   }
  }
  return baseFetch(url,init)
 }
}
