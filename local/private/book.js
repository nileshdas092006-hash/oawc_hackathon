// All key contributions are scoped to one epoch. Only the local wrapped contribution persists.
import {hash,checkSignature} from './rules-engine.js'
const enc=new TextEncoder()
const bytes=v=>enc.encode(JSON.stringify(v))
const str=a=>btoa(Array.from(new Uint8Array(a),x=>String.fromCharCode(x)).join(''))
const bin=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0))
const check=b=>{if(!b)throw Error('Rulebook locked')}
const random=n=>crypto.getRandomValues(new Uint8Array(n))
export function contribution(){return random(32)}
export function combine(shares,count=3){
 check(Number.isInteger(count)&&count>=3&&count<=5&&shares.length===count&&Array.from(shares).every(s=>s instanceof Uint8Array&&s.length===32))
 return Uint8Array.from(shares[0],(_,i)=>shares.reduce((v,s)=>v^s[i],0))
}
export async function header(c){
 return {epoch:c.epoch,pins:c.pins,engine:c.engine,policyHash:await hash(c)}
}
export const shareHash=part=>hash(['vault-share/v1',str(part)])
export const releaseBytes=(meta,role,code,commitment)=>bytes(['rulebook-release/v1',meta,role,code,commitment])
export async function verifyRelease(meta,role,code,entry){
 check(entry.role===role&&entry.vote==='approve'&&/^[a-f0-9]{64}$/.test(entry.commitment))
 const {commitment,...sig}=entry
 await checkSignature(meta.pins,sig,releaseBytes(meta,role,code,commitment))
}
export async function release(meta,role,code,id,part){
 const commitment=await shareHash(part)
 return {kind:'book',epoch:meta.epoch,part:str(part),proof:{role,key:id.key,vote:'approve',commitment,signature:await id.release(meta,role,code,commitment)}}
}
export async function collect(parts,meta,role,code,packet){
 check(packet.epoch===meta.epoch&&!parts[role]&&packet.part?.length===44)
 const part=bin(packet.part)
 check(part.length===32&&await shareHash(part)===packet.proof.commitment)
 await verifyRelease(meta,role,code,packet.proof)
 parts[role]=part
}
export async function sealDraft(draft,scope){return lock(await deviceKey(true),bytes(draft),['release',scope])}
export async function readDraft(box,scope){return JSON.parse(new TextDecoder().decode(await open(await deviceKey(false),box,['release',scope])))}
async function deviceKey(create){
 const db=await new Promise((resolve,reject)=>{
   const req=indexedDB.open('DD-001-book-wrap',1)
   req.onupgradeneeded=()=>req.result.createObjectStore('local')
   req.onsuccess=()=>resolve(req.result)
   req.onerror=()=>reject(req.error)
 })
 try{
   const candidate=create&&await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt'])
   return await new Promise((resolve,reject)=>{
     const tx=db.transaction('local','readwrite'),table=tx.objectStore('local'),q=table.get('wrap')
     q.onsuccess=()=>{if(!q.result&&candidate)table.add(candidate,'wrap')}
     tx.oncomplete=()=>q.result||candidate?resolve(q.result||candidate):reject(Error('Missing local key'))
     tx.onabort=()=>reject(tx.error)
   })
 }finally{db.close()}
}
async function lock(key,data,aad){
 const iv=random(12)
 return {iv:str(iv),body:str(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:bytes(aad)},key,data))}
}
const open=(key,box,aad)=>crypto.subtle.decrypt({name:'AES-GCM',iv:bin(box.iv),additionalData:bytes(aad)},key,bin(box.body))
async function keyFor(parts,usage){
 const material=combine(parts)
 try{return await crypto.subtle.importKey('raw',material,'AES-GCM',false,[usage])}
 finally{material.fill(0)}
}
export async function encryptBook(chain,meta,parts){
 const plaintext=bytes(chain)
 try{return await lock(await keyFor(parts,'encrypt'),plaintext,meta)}
 finally{plaintext.fill(0)}
}
export async function decryptBook(record,parts){
 const plaintext=new Uint8Array(await open(await keyFor(parts,'decrypt'),record.box,record.meta))
 try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(plaintext))}
 finally{plaintext.fill(0)}
}
export async function protect(chain,parts,role,proofs){
 const last=chain.at(-1).change,meta=await header(last)
 const wrapped=await lock(await deviceKey(true),parts[role],[meta,role])
 const box=await encryptBook(chain,meta,parts)
 return {meta,code:last.code,proofs,wrapped,box}
}
export async function localPart(record,role){
 const part=new Uint8Array(await open(await deviceKey(false),record.wrapped,[record.meta,role]))
 check(await shareHash(part)===record.proofs[role].commitment)
 return part
}