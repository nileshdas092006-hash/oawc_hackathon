const enc=new TextEncoder()
const labels=['bank-a','disclosure','fund-c']
export async function hash(value){
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(JSON.stringify(value)))),b=>b.toString(16).padStart(2,'0')).join('')
}
export function challenge(session,keys,policyHash,descriptor=null){
 if(descriptor)return ['device-challenge/v3','DD-001',session,policyHash,keys,descriptor]
 return ['device-challenge/v2','DD-001',session,policyHash,...keys]
}
export async function verifyDevice(root,payload,signature){
 const algo={name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'}
 const key=await crypto.subtle.importKey('jwk',root,algo,false,['verify'])
 const msg=enc.encode('DD-001/platform/v1/'+await hash(payload))
 if(!await crypto.subtle.verify(algo,key,Uint8Array.from(atob(signature),c=>c.charCodeAt(0)),msg))throw Error('Device signature rejected')
}
export async function verifyRoster(trust,pins,now=Date.now()){
 if(trust.enrollment===null){
   if('authorities' in trust)throw Error('Missing enrollment')
   return false
 }
 const {credentials,revoked}=trust.enrollment
 if(!Array.isArray(credentials)||new Set(credentials.map(c=>c.serial)).size!==3||credentials.length!==3||pins.length!==3||new Set(pins).size!==3||!Array.isArray(revoked))throw Error('Invalid membership')
 for(const [i,c] of credentials.entries()){
   if(c.role!==labels[i]||c.caseId!=='DD-001'||c.key!==pins[i]||!/^[a-f0-9]{64}$/.test(c.key)||
     !Number.isSafeInteger(c.start)||!Number.isSafeInteger(c.end)||c.end-c.start>7*86400000||c.start>now||now>=c.end||revoked.includes(c.serial))throw Error('Membership rejected')
   await verifyDevice(trust.root,['member/v1',c.caseId,c.role,c.key,c.start,c.end,c.serial],c.signature)
 }
 if('authorities' in trust)await verifyAuthorities(trust.authorities,credentials,now)
 return true
}

// An additional detached endorsement per role. The TPM enrollment remains mandatory.
export function endorsement(credential,issued,expires,status){
 return ['DD-001/org-endorsement/v1',credential.caseId,credential.role,credential.key,
   credential.serial,credential.start,credential.end,issued,expires,status]
}
export async function verifyAuthorities(authorities,credentials,now=Date.now()){
 if(!Array.isArray(authorities)||authorities.length!==3||credentials.length!==3)throw Error('Three authorities required')
 const seen=new Set()
 for(const [i,a] of authorities.entries()){
   const c=credentials[i]
   const {key,issued,expires,status,signature}=a
   if(c.caseId!=='DD-001'||c.role!==labels[i]||status!=='active'||typeof key!=='string'||
      !Number.isSafeInteger(issued)||!Number.isSafeInteger(expires)||issued>now||now>=expires||
      issued<c.start||expires>c.end||expires-issued>86400000)throw Error('Invalid organizational status')
   const raw=Uint8Array.from(atob(key),x=>x.charCodeAt(0))
   if(raw.length!==65||raw[0]!==4||key!==btoa(String.fromCharCode(...raw))||seen.has(key))throw Error('Invalid issuer pin')
   seen.add(key)
   const publicKey=await crypto.subtle.importKey('raw',raw,{name:'ECDSA',namedCurve:'P-256'},false,['verify'])
   const message=enc.encode(JSON.stringify(endorsement(c,issued,expires,status)))
   const ok=await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},publicKey,Uint8Array.from(atob(signature),x=>x.charCodeAt(0)),message)
   if(!ok)throw Error('Organization did not sign this credential')
 }
 return true
}
