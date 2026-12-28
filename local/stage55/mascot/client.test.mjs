import test from 'node:test'
import assert from 'node:assert/strict'
import {compareWithPlayer} from './client.js'
const {subtle}=crypto
const pair=await subtle.generateKey({name:'RSA-OAEP',hash:'SHA-256',modulusLength:3072,publicExponent:new Uint8Array([1,0,1])},false,['encrypt','decrypt'])
const key=Buffer.from(await subtle.exportKey('spki',pair.publicKey)).toString('base64')
const bytes=x=>Buffer.from(JSON.stringify(x))
const raw=x=>Buffer.from(x,'base64')
const room='a'.repeat(64),basis='b'.repeat(64),slot=0,n=3
const marker='private-test-value'
const args={room,slot,n,key,basis,session:'c'.repeat(32),proofs:[marker],witness:{days:Array(90).fill(1),blind:Array(192).fill(0)},sign:async v=>{
 assert.deepEqual(v.slice(0,3),['array-sealed/v1',room,slot])
 return 'test'
}}
let saved
async function reply(packet,code=21,context=basis){
 assert(!JSON.stringify(packet).includes(marker))
 assert.deepEqual(Object.keys(packet),['wrapped','box','iv','signature'])
 assert.equal(raw(packet.box).length,16400)
 const label=bytes(['array-mascot/v1',room,n,slot])
 const secret=await subtle.decrypt({name:'RSA-OAEP',label},pair.privateKey,raw(packet.wrapped))
 const aes=await subtle.importKey('raw',secret,'AES-GCM',false,['decrypt'])
 const data=JSON.parse(Buffer.from(await subtle.decrypt({name:'AES-GCM',iv:raw(packet.iv),additionalData:label},aes,raw(packet.box))).toString())
 assert.equal(data.proofs[0],marker)
 const k=await subtle.importKey('raw',raw(data.reply),'AES-GCM',false,['encrypt'])
 const out=await subtle.encrypt({name:'AES-GCM',iv:new Uint8Array(12),additionalData:bytes([room,slot,context])},k,Uint8Array.of(code))
 return Buffer.from(out).toString('base64')
}
test('only a fresh authenticated result for the same proof set opens',async()=>{
 const bits=await compareWithPlayer({...args,exchange:async p=>(saved=await reply(p))})
 assert.deepEqual(bits,[0,1,0,1,0,1,0,0])
 await assert.rejects(compareWithPlayer({...args,exchange:async()=>saved}))
 await assert.rejects(compareWithPlayer({...args,exchange:p=>reply(p,3,'other')}))
 await assert.rejects(compareWithPlayer({...args,exchange:p=>reply(p,92)}))
})
test('bad ciphertext and interrupted player never return a day',async()=>{
 await assert.rejects(compareWithPlayer({...args,exchange:async()=>{throw Error('offline')}}),/offline/)
 await assert.rejects(compareWithPlayer({...args,exchange:async()=>btoa('invalid')}))
})
test('a privacy hold releases no date',async()=>{
 assert.deepEqual(await compareWithPlayer({...args,exchange:p=>reply(p,91)}),[1,0,0,0,0,0,0,0])
})
