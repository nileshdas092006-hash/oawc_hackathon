import template from './consortium-policy.json' with {type:'json'}
export const policy=Object.freeze(template)
export const names=['Bank A','Disclosure','Fund C']
export const utc=day=>new Date(Date.parse(policy.dayOne)+(day-1)*86400000).toISOString()
export function decide(rows,rules=policy){
 const affected=rows.filter(r=>r?.exposure_status==='AFFECTED')
 const day=Math.max(rules.minDay,...affected.map(r=>r.expected_readiness_day||0))
 const cap=rules.exploited?rules.emergency:rules.deadline
 if(day>cap)return ['HUMAN_REVIEW_REQUIRED','Readiness exceeds Day '+cap]
 if(rows.length!==2||rows.some(r=>!r||r.exposure_status==='STILL_CHECKING')||
    affected.some(r=>!Number.isSafeInteger(r.expected_readiness_day)||r.expected_readiness_day<1))
   return ['PENDING','Waiting for approved assessments']
 if(affected.length!==2)return ['HUMAN_REVIEW_REQUIRED','Review the affected roster before comparison']
 if(affected.some(r=>r.expected_readiness_day>90-5+1))return ['HUMAN_REVIEW_REQUIRED','Fewer than five available days']
 return ['READY_FOR_COMPARISON','Earliest possible Day '+day+' · private comparison required']
}
const bytes=x=>new TextEncoder().encode(x)
const hex=x=>Array.from(new Uint8Array(x),n=>n.toString(16).padStart(2,'0')).join('')
export async function hash(x){return hex(await crypto.subtle.digest('SHA-256',bytes(JSON.stringify(x))))}
export function proposal(day,code,pins){
 if(!Number.isInteger(day)||day<1||day>policy.deadline||typeof code!=='string'||!/^[a-f0-9]{4}( [a-f0-9]{4}){7}$/.test(code)||
    !Array.isArray(pins)||pins.length!==3||new Set(pins).size!==3||pins.some(p=>typeof p!=='string'||!/^[a-f0-9]{64}$/.test(p)))throw Error('Invalid proposal')
 return {day,code,pins:[...pins]}
}
export function payload(plan,role,vote){
 if(!Number.isInteger(role)||!names[role]||!['approve','reject'].includes(vote))throw Error('Invalid vote')
 const {day,code,pins}=proposal(plan.day,plan.code,plan.pins)
 if(plan.terms)return bytes(JSON.stringify(['disclosure-date/v2',day,utc(day),code,pins,plan.terms,role,vote]))
 return bytes(JSON.stringify(['disclosure-date/v1',{id:policy.id,version:1,deadline:90,quorum:3,dayOne:policy.dayOne},day,utc(day),code,pins,role,vote]))
}
function decode(str,length){
 if(typeof str!=='string'||str.length!==88)throw Error()
 const data=atob(str)
 if(data.length!==length||btoa(data)!==str)throw Error()
 return Uint8Array.from(data,c=>c.charCodeAt(0))
}
export async function verify(plan,ballot){
 return checkSignature(plan.pins,ballot,payload(plan,ballot.role,ballot.vote))
}
export async function checkSignature(pins,ballot,message){
 if(Object.keys(ballot).sort().join()!=='key,role,signature,vote')throw Error()
 const {role,key,signature,vote}=ballot
 const raw=decode(key,65)
 if(hex(await crypto.subtle.digest('SHA-256',raw))!==pins[role])throw Error('Unrecognized signer')
 const pub=await crypto.subtle.importKey('raw',raw,{name:'ECDSA',namedCurve:'P-256'},false,['verify'])
 if(!await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},pub,decode(signature,64),message))throw Error('Invalid signature')
}
export function tally(votes){
 if(votes.some(v=>v.vote==='reject'))return 'HUMAN_REVIEW_REQUIRED'
 return votes.length===names.length&&new Set(votes.map(v=>v.role)).size===3?'DATE_LOCKED':'DATE_PROPOSED'
}
