import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {bits} from '../private/binding.js'
import {inputs} from '../private/proofs.js'
import {circuit} from '../private/circuit.js'
import {combine,contribution} from '../private/book.js'
import {valid,nonce,rules} from './schema.js'

test('Closed roster bounds, case id, time and policy limits',()=>{
 const m={room:nonce(),caseId:'DD-001',n:3,until:Date.now()+900000,policy:{start:1,end:90}}
 for(const n of [3,4,5])assert.equal(valid({...m,n}).n,n)
 for(const n of [0,2,6,'3',4.1])assert.throws(()=>valid({...m,n}))
 for(const x of [{caseId:'wrong case'},{caseId:'<script>'},{until:Date.now()-1},{room:'bad'}])assert.throws(()=>valid({...m,...x}))
 for(const p of [{start:1,end:4},{start:0,end:90},{start:7,end:91},{start:'1',end:55}])assert.throws(()=>rules(p))
})
for(const n of [3,4,5]){
 test(n+' contributions required and no implicit legacy downgrade',()=>{
   const shares=Array.from({length:n},contribution)
   assert.equal(combine(shares,n).length,32)
   for(let i=0;i<n;i++){
     const missing=shares.slice();delete missing[i]
     assert.throws(()=>combine(missing,n))
   }
   if(n!==3)assert.throws(()=>combine(shares))
   assert.throws(()=>circuit([],true,null,null,0,n))
 })
 test(n+' private inputs bind distinct slots, mask edits and reject narrow pair intersections',()=>{
   function evaluate(narrow){
     const people=Array.from({length:n},(_,i)=>inputs(Array.from({length:90},(_,j)=>Number(narrow?(i===0?j<10:i===1?j>=8:true):j>=i+12)),'13'.repeat(16),i))
     const signals=people.map(w=>{
       const b=[...w.days,...w.blind,...bits(w.session,128),...bits(w.role,6)]
       const data=Buffer.from(b.join('').match(/.{8}/g).map(v=>parseInt(v,2)))
       return [...createHash('sha256').update(data).digest('hex').match(/.{32}/g).map(s=>BigInt('0x'+s).toString()),w.session,String(w.role)]
     })
     const gates=circuit(signals,true,null,null,0,n).split('\n').slice(3)
     const w=new Uint8Array(282*n+gates.length)
     w.set(people.flatMap(x=>[...x.days,...x.blind]))
     const exec=()=>{
       let idx=n*282
       for(const line of gates){
         const [,,a,b,c,op]=line.split(' ')
         w[idx++]=c==='INV'?1^w[a]:op==='AND'?w[a]&w[b]:w[a]^w[b]
       }
       return [...w.slice(-8)]
     }
     const clear=exec()
     if(narrow)assert.deepEqual(clear,[1,0,0,0,0,0,0,0])
     else {
       assert.equal(clear[0],0)
       assert.equal(clear.slice(1).reduce((v,b,i)=>v+(b<<i),0),n+12)
       w[282*n-1]^=1
       assert.deepEqual(exec(),[1,0,0,0,0,0,0,0])
     }
   }
   evaluate(false);evaluate(true)
 })
}

import {issue,keys,verifyRoom,verifyReceivedRoom} from './membership.js'
test('Membership binds the ordered keys, room, temporary issuer and lifetime',async()=>{
 const authority=await keys()
 const pub=await crypto.subtle.exportKey('jwk',authority.publicKey)
 const wrong=await crypto.subtle.exportKey('jwk',(await keys()).publicKey)
 const all=await Promise.all(Array.from({length:5},async()=>{
   const p=await keys()
   const subject=Buffer.from(await crypto.subtle.exportKey('raw',p.publicKey)).toString('base64')
   return JSON.stringify([[subject]])
 }))
 for(const n of [3,4,5]){
   const list=all.slice(0,n),room=nonce()
   const credential=await issue(authority,room,list,async a=>a)
   await verifyRoom(pub,room,list,credential)
   await assert.rejects(verifyRoom(pub,room,list,credential,credential.issued-1))
   await assert.rejects(verifyReceivedRoom(pub,room,list,{...credential,issued:Date.now()+60000}))
   const clock=Date.now
   try{
     const first=clock()
     Date.now=()=>credential.issued-40+(clock()-first)
     assert.equal(await verifyReceivedRoom(pub,room,list,credential),credential.issued+240000)
     assert(Date.now()>=credential.issued)
     await assert.rejects(verifyReceivedRoom(wrong,room,list,credential))
   }finally{Date.now=clock}
   await assert.rejects(verifyRoom(wrong,room,list,credential))
   await assert.rejects(verifyRoom(pub,nonce(),list,credential))
   await assert.rejects(verifyRoom(pub,room,list.slice().reverse(),credential))
   await assert.rejects(verifyRoom(pub,room,list,credential,credential.issued+240000))
   await assert.rejects(issue(authority,room,list,async a=>a.slice(1)))
   await assert.rejects(issue(authority,room,list.map(()=>list[0]),async a=>a))
 }
})

import {notice,payload,verifyRelease} from './publication.js'
for(const n of [3,4,5])test(n+' release binds every date and advisory signature to the live roster',async t=>{
 t.mock.timers.enable({apis:['Date'],now:Date.parse('2026-12-14T00:00:00Z')})
 const issuer=await keys(),pub=await crypto.subtle.exportKey('jwk',issuer.publicKey)
 const pairs=await Promise.all(Array.from({length:n},keys))
 const list=await Promise.all(pairs.map(async p=>JSON.stringify([[Buffer.from(await crypto.subtle.exportKey('raw',p.publicKey)).toString('base64')]])))
 const id=nonce(),credential=await issue(issuer,id,list,async a=>a),room={id,list,credential,claims:list}
 const agreement={id,caseId:'DD-001',day:1,commitment:nonce(),expires:credential.issued+240000}
 const body={agreement,evidence:nonce(),advisory:notice('DD-001',1)}
 const sign=(type,obj)=>Promise.all(pairs.map(async(p,i)=>Buffer.from(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},p.privateKey,Buffer.from(JSON.stringify(payload(type,i,obj))))).toString('base64')))
 const receipt={body,dates:await sign('date',agreement),releases:await sign('publish',body)}
 assert.match(await verifyRelease(receipt,room,pub),/^[0-9a-f]{64}$/)
 await assert.rejects(verifyRelease(receipt,room,pub,agreement.expires))
 await assert.rejects(verifyRelease(receipt,{...room,id:nonce()},pub))
 for(const change of [r=>r.dates.pop(),r=>r.releases.pop(),r=>r.releases.reverse(),r=>r.releases[0]=r.dates[0],r=>r.body.advisory.notes='private',r=>r.body.evidence=nonce(),r=>r.body.agreement.commitment=nonce()]){
   const copy=structuredClone(receipt);change(copy)
   await assert.rejects(verifyRelease(copy,room,pub))
 }
 const tomorrow={...agreement,day:2}
 const embargo={...body,agreement:tomorrow,advisory:notice(tomorrow.caseId,2)}
 const early={body:embargo,dates:await sign('date',tomorrow),releases:await sign('publish',embargo)}
 await assert.rejects(verifyRelease(early,room,pub))
})

import {witness} from '../private/release-vm.js'
for(const n of [3,4,5])test(n+' extended patch evidence includes the last desk and binds the private test bits',()=>{
 const scope=nonce()
 const people=Array.from({length:n},(_,i)=>witness([i===n-1?2:1,0,0,0],scope,i))
 const signals=people.map(({bits:row,input})=>{
   const data=[...row,...bits(input.session,128),...bits(input.role,6)]
   const digest=createHash('sha256').update(Buffer.from(data.join('').match(/.{8}/g).map(v=>parseInt(v,2)))).digest('hex')
   return [...digest.match(/.{32}/g).map(s=>BigInt('0x'+s).toString()),input.session,String(input.role)]
 })
 const lines=circuit(signals,false,{release:true,strict:true},null,0,n).split('\n')
 assert.equal(lines[1],282*n+' 0 2')
 function aggregate(flip){
   const wires=new Uint8Array(Number(lines[0].split(' ')[1]))
   people.forEach(({bits},i)=>wires.set(bits,282*i))
   if(flip)wires[(n-1)*282+1]^=1
   let out=n*282
   for(let i=3;i<lines.length;i++){
     const [,,a,b,c,op]=lines[i].split(' ')
     wires[out++]=c==='INV'?1^wires[a]:op==='AND'?wires[a]&wires[b]:wires[a]^wires[b]
   }
   return [...wires.slice(-2)]
 }
 assert.deepEqual(aggregate(false),[0,0])
 assert.deepEqual(aggregate(true),[1,0])
})

import {renewal,verifyRenewal} from './membership.js'
import {hash} from './schema.js'
import {catalog} from './catalog.js'
import {registerActions} from './site-actions.js'
test('The runtime has one local read with no arbitrary fields or approval capabilities',()=>{
 const actions=[]
 registerActions({register:d=>actions.push(d)})
 assert.deepEqual(actions.map(x=>[x.name,x.effect,x.availability]),[['get_room_step','read','local-only']])
 assert.equal(actions[0].inputSchema.additionalProperties,false)
 const directory=[0,1,2,3,4].map(i=>catalog('https://127.0.0.1:8556',i))
 assert.equal(new Set(directory.map(x=>x.origin)).size,5)
 assert(directory.every(d=>d.manifest.actions.agentTools.join()==='get_room_step'&&!d.manifest.allowed_peers.length))
})
for(const n of [3,4,5])test(n+' renewal requires live, ordered consent from every enrolled key, once',async()=>{
 const authority=await keys(),pub=await crypto.subtle.exportKey('jwk',authority.publicKey)
 const pairs=await Promise.all(Array.from({length:n},keys))
 const list=await Promise.all(pairs.map(async p=>JSON.stringify([[Buffer.from(await crypto.subtle.exportKey('raw',p.publicKey)).toString('base64')]])))
 const id=nonce(),credential=await issue(authority,id,list,async a=>a),room={id,list,credential}
 const scope=nonce(),prior=await hash(JSON.stringify(credential))
 const signed=await Promise.all(pairs.map(async(p,i)=>({scope,prior,signature:Buffer.from(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},p.privateKey,Buffer.from(JSON.stringify(renewal(id,i,prior,scope))))).toString('base64')})))
 await verifyRenewal(room,pub,signed)
 await assert.rejects(verifyRenewal(room,pub,signed.slice(1)))
 await assert.rejects(verifyRenewal(room,pub,signed.toReversed()))
 await assert.rejects(verifyRenewal({...room,renewed:true},pub,signed))
 await assert.rejects(verifyRenewal(room,pub,signed,credential.issued+240000))
 signed[0].scope=nonce()
 await assert.rejects(verifyRenewal(room,pub,signed))
})

import {assets,checkAssets} from './integrity.mjs'
test('Pinned runtime detects modified, missing and extra assets',()=>{
 const inventory=assets()
 assert(checkAssets(inventory)>0)
 assert.throws(()=>checkAssets({...inventory,'work/stage55/threshold.wasm':'changed'}))
 assert.throws(()=>checkAssets({...inventory,unknown:'extra'}))
 delete inventory['private/public/release-calendar.zkey']
 assert.throws(()=>checkAssets(inventory))
})
