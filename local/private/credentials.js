import {hash} from './trust.js'
export const roles=['bank-a','disclosure','fund-c']
const alg={name:'ECDSA',namedCurve:'P-256'}
const enc=new TextEncoder()
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
const encode=x=>b64(enc.encode(JSON.stringify(x)))
const bytes=x=>Uint8Array.from(atob(x.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))
const did=j=>'did:jwk:'+encode({kty:'EC',crv:'P-256',x:j.x,y:j.y})
const signAlgo={name:'ECDSA',hash:'SHA-256'}
const iso=t=>new Date(t).toISOString()
const header=j=>encode({alg:'ES256',typ:'vc+jwt',kid:did(j)+'#0'})
export const binding=(session,role,key)=>hash(['DD-001/AnonCreds/v1',session,role,key])
export async function holder(raw){
 const b=bytes(raw)
 if(b.length!==65||b[0]!==4)throw Error('Invalid holder key')
 const key=await crypto.subtle.importKey('raw',b,alg,true,['verify'])
 const id=did(await crypto.subtle.exportKey('jwk',key))
 const pin=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),n=>n.toString(16).padStart(2,'0')).join('')
 return {id,pin}
}
function claims(issuer,id,subject,role,session,from){
 return {'@context':['https://www.w3.org/ns/credentials/v2',{'@vocab':'https://example.org/dd/v1#'}],
   id,type:['VerifiableCredential','DemoDeskCredential'],issuer:did(issuer),validFrom:iso(from),validUntil:iso(from+240000),
   credentialSubject:{id:subject,caseId:'DD-001',role,session,scope:'fictional-roles-only'}}
}
export async function verifyMembers(bundle,session,expected,now=Date.now(),revoked=[]){
 const {issuer,tokens,subjects}=bundle
 const pub=await crypto.subtle.importKey('jwk',issuer,alg,false,['verify'])
 if(tokens.length!==3||subjects.length!==3||new Set(expected).size!==3||expected.length!==3)throw Error('Roster size')
 for(const [i,role] of roles.entries()){
   const parts=tokens[i].split('.')
   const [h,p,s]=parts
   if(parts.length!==3||h!==header(issuer)||!s||b64(bytes(s))!==s||
     !await crypto.subtle.verify(signAlgo,pub,bytes(s),enc.encode(h+'.'+p)))throw Error('Issuer signature')
   const {id,pin}=await holder(subjects[i])
   const vc=JSON.parse(new TextDecoder().decode(bytes(p)))
   const start=Date.parse(vc.validFrom)
   if(pin!==expected[i]||!/^urn:uuid:[a-f0-9-]{36}$/.test(vc.id)||revoked.includes(vc.id)||now<start||now>=start+240000||
      p!==encode(claims(issuer,vc.id,id,role,session,start)))throw Error('Credential rejected')
 }
}
export async function issueMembers(subjects,session,authorize){
 const holders=await Promise.all(subjects.map(holder))
 const pins=holders.map(x=>x.pin)
 if(new Set(pins).size!==3)throw Error('Duplicate member')
 const entries=await Promise.all(roles.map(async(r,i)=>[r,await binding(session,r,pins[i])]))
 if(JSON.stringify(await authorize(entries))!==JSON.stringify(entries))throw Error('Membership gate failed')
 const pair=await crypto.subtle.generateKey(alg,true,['sign','verify'])
 const issuer=await crypto.subtle.exportKey('jwk',pair.publicKey)
 const tokens=await Promise.all(roles.map(async(r,i)=>{
   const payload=claims(issuer,'urn:uuid:'+crypto.randomUUID(),holders[i].id,r,session,Date.now())
   const body=header(issuer)+'.'+encode(payload)
   return body+'.'+b64(await crypto.subtle.sign(signAlgo,pair.privateKey,enc.encode(body)))
 }))
 return {subjects,issuer,tokens}
}

