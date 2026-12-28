// Inputs and proof bundles are padded and encrypted inside the desk worker.
export async function compareWithPlayer({room,slot,n,key,session,basis,proofs,witness,sign,exchange}){
 const subtle=crypto.subtle
 const bytes=v=>new TextEncoder().encode(JSON.stringify(v))
 const b64=x=>btoa(String.fromCharCode(...new Uint8Array(x)))
 const raw=x=>Uint8Array.from(atob(x),c=>c.charCodeAt(0))
 const label=bytes(['array-mascot/v1',room,n,slot])
 const pub=await subtle.importKey('spki',raw(key),{name:'RSA-OAEP',hash:'SHA-256'},false,['encrypt'])
 if(pub.algorithm.modulusLength!==3072)throw Error('Invalid player')
 const secret=crypto.getRandomValues(new Uint8Array(32))
 const response=crypto.getRandomValues(new Uint8Array(32))
 const wrapped=b64(await subtle.encrypt({name:'RSA-OAEP',label},pub,secret))
 const iv=b64(crypto.getRandomValues(new Uint8Array(12)))
 const aes=await subtle.importKey('raw',secret,'AES-GCM',false,['encrypt'])
 const open=await subtle.importKey('raw',response,'AES-GCM',false,['decrypt'])
 const pad=new Uint8Array(16384).fill(32)
 pad.set(bytes({days:witness.days,blind:witness.blind,session,basis,proofs,reply:b64(response)}))
 secret.fill(0);response.fill(0)
 const box=b64(await subtle.encrypt({name:'AES-GCM',iv:raw(iv),additionalData:label},aes,pad))
 pad.fill(0)
 const signature=await sign(['array-sealed/v1',room,slot,wrapped,iv,box])
 const message=await exchange({wrapped,box,iv,signature})
 const answer=new Uint8Array(await subtle.decrypt({name:'AES-GCM',iv:new Uint8Array(12),additionalData:bytes([room,slot,basis])},open,raw(message)))
 if(answer.length!==1||answer[0]>91)throw Error('Invalid result')
 const day=answer[0]
 return day===91?[1,0,0,0,0,0,0,0]:[0,...Array.from({length:7},(_,j)=>(day>>j)&1)]
}
