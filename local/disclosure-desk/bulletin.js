import {checkSignature,hash} from './rules-engine.js'
const check=v=>{if(!v)throw Error('Invalid release')}
const hex=v=>typeof v==='string'&&/^[0-9a-f]{64}$/.test(v)
export function advisory(kind){
 check(['warning','full'].includes(kind))
 return {exercise:'DD-001 · Fictional exercise',reference:'CVE-2021-44228',component:'Apache Log4j Core',severity:'Critical',kind,
 guidance:kind==='warning'?'Preliminary warning. Review exposure and follow upstream mitigations. Patch readiness remains unconfirmed.':'Review affected installations. Apply the appropriate supported update and verify remediation.',
 source:'https://logging.apache.org/log4j/2.x/security.html'}
}
export async function verifyVote(domain,body,b,pins){
 check(Number.isInteger(b.role)&&b.role>=0&&b.role<3&&b.vote==='approve')
 await checkSignature(pins,b,new TextEncoder().encode(JSON.stringify([domain,body,b.role])))
}
export async function verifyReceipt(receipt,now=Date.now(),expectedPins){
 const {body,signatures}=receipt
 const {room,commitment,advisory:notice,notBefore,expires}=body
 check(hex(room)&&hex(commitment)&&Number.isSafeInteger(notBefore)&&Number.isSafeInteger(expires)&&notBefore<=now&&expires>notBefore)
 check(JSON.stringify(receipt)===JSON.stringify({body:{room,commitment,advisory:advisory(notice.kind),notBefore,expires},signatures}))
 check(Array.isArray(signatures)&&signatures.length===3)
 const pins=await Promise.all(signatures.map(async(b,i)=>{
   check(b.role===i)
   return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',Uint8Array.from(atob(b.key),x=>x.charCodeAt(0)))),x=>x.toString(16).padStart(2,'0')).join('')
 }))
 check(new Set(pins).size===3)
 if(expectedPins!==undefined)check(Array.isArray(expectedPins)&&expectedPins.length===3&&pins.every((pin,i)=>pin===expectedPins[i]))
 for(const b of signatures)await verifyVote('publish/v1',body,b,pins)
 return {digest:await hash(receipt),pins}
}
