import {router,defaultModel} from './profiles.mjs'
export function compareWindows(target,days){
 if(!Array.isArray(days)||!days.length||![target,...days].every(x=>Number.isSafeInteger(x)&&x>=0))throw Error('Invalid day')
 const earliest=Math.max(...days)
 return {target,earliest,gap:Math.max(0,earliest-target)}
}
export const presets={openrouter:[router,defaultModel],otari:['https://api.otari.ai/api/v1','alibaba/qwen3.8-flash'],custom:['','']}
export function destination(provider,base,model){
 if(!Object.hasOwn(presets,provider)||!/^[\w][\w./:-]{0,119}$/.test(model))throw Error('Invalid model')
 const raw=provider==='custom'?base:presets[provider][0]
 const url=new URL(raw)
 if(raw.length>240||!/^https:\/\/[a-z0-9.-]+(:\d+)?(\/[a-z0-9._~-]+)*\/?$/i.test(raw)||!/[.][a-z]{2,}$/.test(url.hostname)||/(^|\.)(onrender\.com|local|internal|localhost)$/i.test(url.hostname)||/\.\./.test(raw))throw Error('Invalid provider')
 return {base:url.href.replace(/\/$/,''),model}
}
export const scope="I can answer questions about Array's public cases (DD-001 Log4Shell, DD-002 Library update, Custom fictional cases), disclosure policies, workflow steps, and security architecture."
export const blocked='Please remove private details, codes, links, credentials and contact information. Ask a general public question in 420 characters or fewer.'
// Only public questions. Reject opaque identifiers and pasted private material locally.
export function topic(text){
 if(typeof text!=='string'||!text.trim()||text.length>420)throw Error('Invalid question')
 const q=text.normalize('NFKC').trim()
 if(q.length>420||/[^\x20-\x7e\n\r\t’‘“”–—…·→]/u.test(q)||/[@#%\\]|:\/\/|www\.|[a-z0-9-]{2,}\.[a-z]{2,}\/|[a-z0-9_-]{24,}|[a-f0-9]{12,}|\d{7,}/i.test(q))throw Error('Private input')
 if(/(?:\bsk[-_]|otk_|gh[pousr]_|github_pat_|AIza|xox[baprs]-|AKIA|eyJ|bearer\s|secret|password|passphrase|private[-_ ]?(?:key|notes?|data)|api[-_ ]?key|access[-_ ]?token|token\s*[:=]|-----BEGIN|signing key|seed phrase)/i.test(q))throw Error('Credential')
 if(/\b(?:my|our|actual|internal|private|confidential|personal|nonpublic)\s+(?:desk['’]s\s+)?(?:notes?|limits?|calendar|availability|schedule|deadline|dates?|room|invitation|readiness|policy|window|details?)\b|\b(?:room|invite|invitation|join)[ -]?(?:code|id|link|token)?\s*(?:[:=]|\bis\b|[a-z]*\d)|\b(?:notes?|schedule|limits?|availability|calendar|deadline|code|token)\s*[:=]|\b(?:min|max|skip)\s+\d|\b(?:we|i)\s+(?:can|cannot|can['’]t|am|are|will)\s+(?:only\s+)?(?:meet|patch|deploy|available|ready|start|finish)\b/i.test(q))throw Error('Private details')
 // Greetings, capability questions and requests to continue a public task.
 if(/^(?:hi|hello|hey|help)[!?. ]*(?:(?:please )?(?:reply|introduce yourself|tell me what you can do)\b[^?]*)?$/i.test(q)||/\b(?:partner site|your tools?|this site|what can you do|finish the task|continue the task|help me get started)\b/i.test(q))return q
 if(!/\b(?:array|dd[ -]?00[12]|log4(?:j|shell)|cve-2021-44228|library update|custom|fictional|cases?|disclos(?:ure|e)|polic(?:y|ies)|workflow|steps?|architecture|security|privacy|secure|encrypted|encryption|zkp?|bfv|z3|anoncreds|mpc(?:vd)?|oawc|neuro san|agents?|patch(?:es|ing)?|maintainers?|vendor|fund [cd]|bank [ab]|day ?45|day ?60|readiness|approvals?|publication|advisory|invitations?|desks?|room code|signing|key contributions?|shared window|schedules?|deadlines?|public requirements|compa(?:re|rison)|conflicts?)\b/i.test(q))return null
 return q
}
export function intent(q){
 if(/\b(?:steps?|workflow|walkthrough|walk me through|how (?:do i|can i|to) (?:run|perform|start|use|test))\b/i.test(q))return 'steps'
 if(/dd[ -]?002|library update|custom|fictional case/i.test(q))return 'cases'
 if(/architect|privacy|security|oawc|neuro san|zk|bfv|encrypt|anoncreds|mpc/i.test(q))return 'architecture'
 if(/compar|conflict|meet|agree|fund c|bank a|polic|vendor|everyone|day ?60/i.test(q))return 'compare'
 return 'general'
}
export function plain(answer){
 return answer.replace(/\bwebsite_[\w-]+(?:\(\))?/gi,'public check').replace(/\b(?:get_public_case|get_array_guide|get_public_policy|compare_schedule)\b/gi,'public check').replace(/\*\*/g,'').replace(/^\s*[*#]+\s+/gm,'').trim()
}
