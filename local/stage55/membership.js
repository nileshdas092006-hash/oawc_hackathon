import {holder} from '../private/credentials.js'
import {check,roles,hash} from './schema.js'
const bytes=x=>new TextEncoder().encode(JSON.stringify(x))
const sig={name:'ECDSA',hash:'SHA-256'},alg={name:'ECDSA',namedCurve:'P-256'}
const b64=x=>btoa(String.fromCharCode(...new Uint8Array(x)))
const did=j=>'did:jwk:'+b64(bytes({kty:'EC',crv:'P-256',x:j.x,y:j.y})).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
export const keys=()=>crypto.subtle.generateKey(alg,false,['sign','verify'])
const claims=(issuer,id,i,room,basis,t)=>bytes({
 '@context':['https://www.w3.org/ns/credentials/v2',{'@vocab':'https://example.org/dd/v1#'}],
 type:['VerifiableCredential','RoomMembership'],issuer:did(issuer),
 validFrom:new Date(t).toISOString(),validUntil:new Date(t+240000).toISOString(),
 credentialSubject:{id,role:roles[i],room,basis,scope:'fictional-roles-only'}
})
async function roster(list){
 check(list.length>=3&&list.length<=5)
 const people=await Promise.all(list.map(v=>holder(JSON.parse(v)[0][0])))
 check(new Set(people.map(x=>x.pin)).size===people.length)
 return people
}
export async function issue(pair,room,list,authorize){
 const basis=await hash(JSON.stringify(list)),people=await roster(list)
 const entries=await Promise.all(people.map(async(p,i)=>[roles[i],await hash(JSON.stringify(['dd55',room,basis,i,p.pin]))]))
 check(JSON.stringify(await authorize(entries))===JSON.stringify(entries))
 const issuer=await crypto.subtle.exportKey('jwk',pair.publicKey),issued=Date.now()
 const signatures=await Promise.all(people.map(async(p,i)=>b64(await crypto.subtle.sign(sig,pair.privateKey,claims(issuer,p.id,i,room,basis,issued)))))
 return {issued,signatures}
}
export async function verifyRoom(issuer,room,list,{issued,signatures},now=Date.now()){
 const people=await roster(list)
 check(Number.isSafeInteger(issued)&&issued<=now&&now<issued+240000&&signatures.length===list.length)
 const pub=await crypto.subtle.importKey('jwk',issuer,alg,false,['verify'])
 const basis=await hash(JSON.stringify(list))
 for(const [i,p] of people.entries()){
   const signed=claims(issuer,p.id,i,room,basis,issued)
   check(await crypto.subtle.verify(sig,pub,Uint8Array.from(atob(signatures[i]),c=>c.charCodeAt(0)),signed))
 }
 return issued+240000
}

export const renewal=(id,i,prior,scope)=>['desk55/renew/v1',id,i,prior,scope]
export async function verifyRenewal(room,issuer,requests,now=Date.now()){
 const {credential,id,list}=room
 check(!room.renewed&&Array.isArray(requests)&&requests.length===list.length)
 await verifyRoom(issuer,id,list,credential,now)
 const prior=await hash(JSON.stringify(credential))
 const scope=requests[0].scope
 check(typeof scope==='string'&&/^[a-f0-9]{64}$/.test(scope))
 for(const [i,r] of requests.entries()){
   check(r.scope===scope&&r.prior===prior&&typeof r.signature==='string'&&r.signature.length===88)
   const key=Uint8Array.from(atob(JSON.parse(list[i])[0][0]),c=>c.charCodeAt(0))
   const pub=await crypto.subtle.importKey('raw',key,alg,false,['verify'])
   check(await crypto.subtle.verify(sig,pub,Uint8Array.from(atob(r.signature),c=>c.charCodeAt(0)),bytes(renewal(id,i,prior,scope))))
 }
}

// Never admit a future credential. Allow a short clock difference at delivery
// by waiting for validFrom, then apply the ordinary checks at actual local time.
export async function verifyReceivedRoom(issuer,room,list,credential){
 const delta=credential.issued-Date.now()
 check(Number.isSafeInteger(credential.issued)&&delta<=2000)
 if(delta>0)await new Promise(resolve=>setTimeout(resolve,delta+5))
 const until=await verifyRoom(issuer,room,list,credential)
 check(Date.now()<until)
 return until
}
