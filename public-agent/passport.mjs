// Zero-dependency WebCrypto ECDSA P-256 (ES256) Agent Passport verifier & key-prefix helper.
// Works in modern browsers and Node 20+ via globalThis.crypto.subtle.

const enc = s => new TextEncoder().encode(s)
const toHex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('')

function b64ToBytes(b64){
 if(typeof b64!=='string'||!b64.length)throw Error('Invalid base64')
 if(typeof atob==='function'){
  const bin=atob(b64),out=new Uint8Array(bin.length)
  for(let i=0;i<bin.length;i++)out[i]=bin.charCodeAt(i)
  return out
 }
 return new Uint8Array(Buffer.from(b64,'base64'))
}

export async function sha256Hex(input){
 const text=typeof input==='string'?input:JSON.stringify(input)
 return toHex(await globalThis.crypto.subtle.digest('SHA-256',enc(text)))
}

export async function passportFingerprint(jwk){
 if(!jwk||typeof jwk.x!=='string'||typeof jwk.y!=='string')return ''
 return (await sha256Hex(jwk.x+':'+jwk.y)).slice(0,12)
}

export async function verifyAgentPassport(passport,manifestObj=null,networkObj=null){
 try{
  if(!passport||typeof passport!=='object'||Array.isArray(passport)){
   return {valid:false,sigOk:false,manifestMatch:null,networkMatch:null,fingerprint:'',reason:'Passport is not a JSON object'}
  }
  if(passport.version!=='oawc-passport/v1'||passport.alg!=='ES256'){
   return {valid:false,sigOk:false,manifestMatch:null,networkMatch:null,fingerprint:'',reason:'Unsupported passport version or algorithm'}
  }
  const jwk=passport.public_key_jwk
  if(!jwk||jwk.kty!=='EC'||jwk.crv!=='P-256'||typeof jwk.x!=='string'||typeof jwk.y!=='string'){
   return {valid:false,sigOk:false,manifestMatch:null,networkMatch:null,fingerprint:'',reason:'Invalid ECDSA P-256 public key JWK'}
  }
  const body={...passport}
  delete body.alg
  delete body.public_key_jwk
  delete body.signature_b64
  const key=await globalThis.crypto.subtle.importKey('jwk',jwk,{name:'ECDSA',namedCurve:'P-256'},false,['verify'])
  const sigBytes=b64ToBytes(passport.signature_b64)
  const sigOk=await globalThis.crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,sigBytes,enc(JSON.stringify(body)))
  const fingerprint=await passportFingerprint(jwk)
  const manifestMatch=manifestObj!==null?(await sha256Hex(manifestObj))===passport.manifest_sha256:null
  const networkMatch=networkObj!==null?(await sha256Hex(networkObj))===passport.network_sha256:null
  const valid=Boolean(sigOk&&manifestMatch!==false&&networkMatch!==false)
  const reason=!sigOk?'ES256 signature mismatch':manifestMatch===false?'agent-manifest.json SHA-256 mismatch':networkMatch===false?'network JSON SHA-256 mismatch':'Verified'
  return {valid,sigOk,manifestMatch,networkMatch,fingerprint,issuer:passport.issuer||'',network:passport.network||'',issued_at:passport.issued_at||'',reason}
 }catch(err){
  return {valid:false,sigOk:false,manifestMatch:null,networkMatch:null,fingerprint:'',reason:err?.message||'Verification error'}
 }
}

export function detectProviderFromKey(rawKey){
 const key=String(rawKey||'').trim()
 if(!key)return null
 if(key.startsWith('otk_v1_eu_'))return 'otari_eu'
 if(key.startsWith('otk_'))return 'otari'
 if(key.startsWith('sk-or-'))return 'openrouter'
 if(key.startsWith('sk-ant-'))return 'anthropic'
 if(/^sk-(?:proj|svcacct)-/.test(key))return 'openai'
 if(key.startsWith('gsk_'))return 'groq'
 if(key.startsWith('AIza'))return 'gemini'
 return null
}
