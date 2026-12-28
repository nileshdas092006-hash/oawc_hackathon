export const roles=['Disclosure','Bank A','Fund C','Bank B','Fund D']
export function check(v){if(!v)throw Error('Invalid or stale session data')}
export function rules(x){
 check(Number.isInteger(x?.start)&&Number.isInteger(x?.end)&&x.start>=1&&x.end<=90&&x.end-x.start>=4)
 return {start:x.start,end:x.end}
}
export function valid(m){
 check(m&&typeof m.caseId==='string'&&/^[A-Z0-9][A-Z0-9-]{2,31}$/.test(m.caseId)&&Number.isInteger(m.n)&&m.n>=3&&m.n<=5&&/^[0-9a-f]{64}$/.test(m.room))
 check(Number.isSafeInteger(m.until)&&m.until>Date.now()&&m.until<=Date.now()+960000)
 rules(m.policy)
 return m
}
export const hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('')
export const nonce=()=>hex(crypto.getRandomValues(new Uint8Array(32)))
export const hash=async v=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v)))
