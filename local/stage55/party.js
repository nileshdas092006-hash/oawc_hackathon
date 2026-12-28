import {compareWithPlayer} from './mascot/client.js'
const useMascot=typeof ARRAY_MASCOT!=='undefined'&&ARRAY_MASCOT
let playerKey,receivePlayer
import {catalog} from './catalog.js'
import {notice,payload,verifyRelease} from './publication.js'
import {witness,validateProof} from '../private/release-vm.js'
import releaseKey from '../private/public/release-vk.json'
let checkpoint='initial',patchQueues
let expiryTimer,acceptRenewal
let enrollment,agreement,dates,body,receipt
import {verifyReceivedRoom as verifyRoom,renewal} from './membership.js'
import {reserveCase} from './budget.js'
import {holder} from '../private/credentials.js'
import {combine,contribution} from '../private/book.js'
import {inputs,verify} from '../private/proofs.js'
import {parse,shapes,solve} from '../private/reason.js'
import {spendComparison} from '../private/query-budget.js'
import {circuit} from '../private/circuit.js'
import {secureMPC,BufferQueue} from 'emp-wasm'
import {init} from 'z3-solver/build/browser.js'
import ontology from '../private/ontology.ttl'
import vk from '../private/public/dual-vk.json'
import {valid,check,hash,hex,rules} from './schema.js'
importScripts('/z3-built.js','/snark.js','/wasm_exec.js')
const zk=self.snarkjs.groth16, subtle=crypto.subtle,enc=new TextEncoder(),decode=new TextDecoder('utf8',{fatal:true})
const json=JSON.stringify,bytes=v=>enc.encode(json(v)),digest=v=>hash(json(v))
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b)))
const raw=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
const sig={name:'ECDSA',hash:'SHA-256'}
const sign=async body=>b64(await subtle.sign(sig,signing.privateKey,bytes(body)))
let view=0,claimed=0
const send=(status,more={})=>postMessage({status,view:++view,...more})
let me,n,manifest,socket,signing,ephemeral,context,base,peers,policy,epoch=0,phase='start',failed=false,local,session,ballot
let seal,cutoff,expires=Infinity
const consumed=new Set()
let inbound=Promise.resolve(),compiled
const outbound=new Map()
function mark(label){
 if(DEBUG55)performance.mark(label)
}
function measure(label,start){
 if(DEBUG55)console.log('Timing '+label+' '+Math.round(performance.measure(label,start).duration))
}
// Keep individual verification for every proof. Limit concurrency on low-memory devices.
async function verifyBatch(packets,fn){
 const values=[]
 for(let i=0;i<packets.length;i+=2){
   const group=await Promise.all(packets.slice(i,i+2).map((p,j)=>fn(p,i+j)))
   values.push(...group)
 }
 return values
}
const tables=new Map(),resolvers=new Map()
function stop(err){
 if(DEBUG55&&!failed)console.error('Stopped at '+phase+' / '+checkpoint+' / '+(err?.name||err?.type||'unknown')+' / '+String(err?.stack||'').match(/party\.js:\d+:\d+/)?.[0])
 if(failed||phase==='Published')return
 failed=true
 socket?.close()
 send('Session stopped. Start a new room with fresh approvals.',{stopped:true})
 close()
}
function active(){check(!failed&&Date.now()<Math.min(expires,manifest.until)&&socket.readyState===1)}
function stage(next){phase=next;send(next)}
async function connect({m,slot,secret}){
 check(phase==='start');manifest=valid(m);n=m.n;me=slot;policy=rules(m.policy)
 check(Number.isInteger(me)&&me>=0&&me<n&&/^[a-f0-9]{64}$/.test(secret))
 stage('Waiting for participants')
 const directory=Array.from({length:n},(_,i)=>catalog(m.root,i))
 check(directory[me].origin===location.origin)
 base=await digest(['desk55/v2',m,directory])
 signing=await subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},false,['sign','verify'])
 ephemeral=await subtle.generateKey({name:'ECDH',namedCurve:'P-256'},false,['deriveBits'])
 const keys=await Promise.all([signing,ephemeral].map(async k=>b64(await subtle.exportKey('raw',k.publicKey))))
 const descriptor=await digest(directory[me])
 const hello=json([keys,await sign([base,me,keys,descriptor]),descriptor])
 socket=new WebSocket('wss://'+location.host+'/join');socket.binaryType='arraybuffer'
 socket.onopen=()=>socket.send(json({id:m.room,secret,hello}))
 socket.onclose=socket.onerror=stop
 socket.onmessage=e=>{inbound=inbound.then(()=>receive(e.data)).catch(stop)}
 setTimeout(stop,m.until-Date.now())
}
async function accept({list,credential,playerKeys}){
 check(!peers&&Array.isArray(list)&&list.length===n)
 enrollment={id:manifest.room,list,credential,claims:list}
 expires=await verifyRoom(manifest.issuer,manifest.room,list,credential)
 expiryTimer=setTimeout(stop,expires-Date.now())
 if(useMascot){
   check(Array.isArray(playerKeys)&&playerKeys.length===n&&new Set(playerKeys).size===n)
   playerKey=playerKeys[me]
   context=await digest(['array-mascot/v1',base,list,credential,playerKeys])
 }else{
   check(!playerKeys)
   context=await digest([base,list,credential])
 }
 peers=await Promise.all(list.map(async(v,i)=>{
   const [keys,proof,descriptor]=JSON.parse(v)
   check(descriptor===await digest(catalog(manifest.root,i)))
   const pub=await subtle.importKey('raw',raw(keys[0]),{name:'ECDSA',namedCurve:'P-256'},false,['verify'])
   check(await subtle.verify(sig,pub,raw(proof),bytes([base,i,keys,descriptor])))
   const identity=await holder(keys[0])
   if(i===me){
     check(keys[0]===b64(await subtle.exportKey('raw',signing.publicKey))&&keys[1]===b64(await subtle.exportKey('raw',ephemeral.publicKey)))
     return {identity,pub}
   }
   const remote=await subtle.importKey('raw',raw(keys[1]),{name:'ECDH',namedCurve:'P-256'},false,[])
   const shared=await subtle.deriveBits({name:'ECDH',public:remote},ephemeral.privateKey,256)
   const mat=await subtle.importKey('raw',shared,'HKDF',false,['deriveKey'])
   const key=await subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:enc.encode(context),info:bytes(['channel',Math.min(i,me),Math.max(i,me)])},mat,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
   return {identity,pub,key,tx:0,rx:0,a:new BufferQueue(),b:new BufferQueue()}
 }))
 check(new Set(peers.map(p=>p.identity.pin)).size===n)
 showPolicy()
}
function showPolicy(){
 phase='Review rules'
 send(phase,{expires,epoch,policy,code:context.slice(0,32),members:peers.map(p=>p.identity.pin.slice(0,16))})
}
function cipher(from,to,index){
 const iv=new Uint8Array(12);iv[0]=from;iv[1]=to
 new DataView(iv.buffer).setBigUint64(4,BigInt(index))
 return {name:'AES-GCM',iv,additionalData:enc.encode(context)}
}
function transmit(to,tag,payload){
 const data=new Uint8Array(payload.length+1);data[0]=tag;data.set(payload,1)
 const pending=(outbound.get(to)||Promise.resolve()).then(async()=>{
   active()
   const p=peers[to],sealed=await subtle.encrypt(cipher(me,to,p.tx++),p.key,data)
   const packet=new Uint8Array(sealed.byteLength+1);packet[0]=to;packet.set(new Uint8Array(sealed),1)
   active();socket.send(packet)
 }).catch(stop)
 outbound.set(to,pending)
}
async function receive(data){
 active()
 if(typeof data==='string'){
   const packet=JSON.parse(data)
   if(!peers)return accept(packet)
   if(useMascot&&packet.mascotResult){
     check(phase==='Computing private intersection'&&receivePlayer)
     receivePlayer(packet.mascotResult);receivePlayer=null
     return
   }
   check(acceptRenewal&&phase==='Renewing membership'&&packet.renewed.issued>enrollment.credential.issued)
   const next=await verifyRoom(manifest.issuer,manifest.room,enrollment.list,packet.renewed)
   active()
   clearTimeout(expiryTimer)
   enrollment.credential=packet.renewed
   expires=next
   expiryTimer=setTimeout(stop,expires-Date.now())
   send(phase,{renewed:expires})
   acceptRenewal();acceptRenewal=null
   return
 }
 const frame=new Uint8Array(data),from=frame[0],p=peers[from]
 check(p&&from!==me)
 const msg=new Uint8Array(await subtle.decrypt(cipher(from,me,p.rx++),p.key,frame.subarray(1)))
 if(msg[0]===1||msg[0]===2){check(session&&msg.length>1);p[msg[0]===1?'a':'b'].push(msg.slice(1));return}
 if(msg[0]===13||msg[0]===14){
   check(patchQueues&&msg.length>1&&phase==='Verifying private test evidence')
   patchQueues[from][msg[0]===13?'a':'b'].push(msg.slice(1));return
 }
 check(msg[0]===0)
 const [kind,body,signature]=JSON.parse(decode.decode(msg.subarray(1)))
 check(await subtle.verify(sig,p.pub,raw(signature),bytes([context,from,kind,body])))
 deliver(from,kind,body)
}
function deliver(from,kind,body){
 if(kind==='published'){check(from===0);if(me===0)return;resolvers.get(kind)?.(body)}
 if(kind==='amend'){
   check(phase==='Review rules'&&!tables.has('rules')&&body.epoch===epoch+1&&body.previous===json(policy)&&epoch<20)
   policy=rules(body.policy);epoch++;showPolicy();return
 }
 check(!consumed.has(kind)&&['rules','parts','vault','book','proof','basis','candidate','bfv0','bfv1','bfv2','bind0','bind1','bind2','decision','vote','receipt','refreshed','tests','ready','release','published'].includes(kind))
 if(!tables.has(kind))tables.set(kind,new Map())
 const map=tables.get(kind)
 check(!map.has(from))
 map.set(from,body)
 // Counts only, never which desk voted or how it voted.
 if(['rules','parts','vote','release'].includes(kind)&&map.has(me)&&map.size<n)
   postMessage({progress:map.size,total:n,view})
 if(map.size===n){
   const result=peers.map((_,i)=>map.get(i))
   resolvers.get(kind)(result)
   resolvers.delete(kind);consumed.add(kind);map.clear()
 }
}
async function broadcast(kind,body){
 active()
 const payload=bytes([kind,body,await sign([context,me,kind,body])])
 peers.forEach((_,i)=>{if(i!==me)transmit(i,0,payload)})
 deliver(me,kind,body)
}
async function gather(kind,body){
 const result=new Promise(resolve=>resolvers.set(kind,resolve))
 await broadcast(kind,body)
 return result
}
async function agree(kind,body){
 const list=await gather(kind,body)
 check(list.every(x=>json(x)===json(body)))
}
async function endorse(){
 check(phase==='Review rules')
 stage('Waiting for all rule signatures')
 const scope=await digest([context,epoch,policy])
 const part=contribution()
 const proofs=await gather('rules',{scope,commit:await hash(hex(part))})
 check(proofs.every(p=>p.scope===scope&&/^[a-f0-9]{64}$/.test(p.commit))&&new Set(proofs.map(p=>p.commit)).size===n)
 seal={scope,part,proofs}
 stage('Confirm key release')
}
async function unlock(){
 check(phase==='Confirm key release')
 const {scope,part,proofs}=seal
 stage('Waiting for all key contributions')
 const parts=(await gather('parts',b64(part))).map(raw)
 for(const [i,p] of parts.entries())check(await hash(hex(p))===proofs[i].commit)
 const material=combine(parts,n)
 const key=await subtle.importKey('raw',material,'AES-GCM',false,['encrypt','decrypt'])
 material.fill(0);parts.forEach(p=>p.fill(0));part.fill(0)
 const alg={name:'AES-GCM',iv:crypto.getRandomValues(new Uint8Array(12)),additionalData:bytes(scope)}
 // One common ciphertext. Every participant opens it and checks the signed rules.
 const vault=await gather('vault',me===0?{iv:b64(alg.iv),box:b64(await subtle.encrypt(alg,key,bytes(policy)))}:null)
 check(vault.slice(1).every(x=>x===null)&&raw(vault[0].iv).length===12)
 const opened=await subtle.decrypt({...alg,iv:raw(vault[0].iv)},key,raw(vault[0].box))
 const approved=rules(JSON.parse(decode.decode(opened)))
 check(json(approved)===json(policy))
 policy=Object.freeze(approved)
 seal=null
 session=(await digest([scope,proofs,vault[0]])).slice(0,32)
 await agree('book',session)
 stage('Private assessment')
}
async function prepare(text,limit){
 cutoff=limit
 check(phase==='Private assessment'&&typeof text==='string'&&text.length<=500)
 stage('Checking local rules')
 try{
   check(Number.isInteger(cutoff)&&cutoff>=1&&cutoff<=90)
   const rs=parse(text+'\nfrom day '+policy.start+'\nthrough day '+policy.end)
   await shapes(ontology,rs,'party'+me)
   const {Context}=await init({mainScriptUrlOrBlob:location.origin+'/z3-built.js',locateFile:f=>location.origin+'/'+f})
   local=await solve(new Context('case'),rs)
   phase='Confirm private input'
   send(phase,{summary:'Private confirmation from day '+cutoff+' · '+rs.map(r=>r.op+' '+r.day).join(' · '),count:local.reduce((a,b)=>a+b)})
 }catch{phase='Private assessment';send(phase,{invalid:true})}
}
async function compare(){
 check(phase==='Confirm private input')
 mark('consented')
 compiled=WebAssembly.compileStreaming(fetch('/threshold.wasm',{credentials:'omit',redirect:'error'})).catch(()=>null)
 stage('Renewing membership')
 const prior=await digest(enrollment.credential)
 const scope=await digest([context,session,policy,epoch])
 const signature=await sign(renewal(manifest.room,me,prior,scope))
 active()
 await new Promise(resolve=>{acceptRenewal=resolve;socket.send(json({scope,prior,signature}))})
 const renewed=await digest([session,enrollment.credential])
 await agree('refreshed',renewed)
 session=renewed.slice(0,32)
 measure('renewal','consented')
 mark('proofs')
 stage('Verifying calendar proofs')
 const w=inputs(local,session,me)
 const packet=await zk.fullProve(w,'/dual-calendar.wasm','/dual-calendar.zkey',undefined,undefined,{singleThread:true})
 const proofs=await gather('proof',packet)
 check((await verifyBatch(proofs,(p,i)=>verify(zk,vk,p,session,i))).every(Boolean))
 measure('calendarProofs','proofs')
 const basis=await digest([session,proofs.map(p=>p.publicSignals)])
 await agree('basis',basis)
 check(await reserveCase(manifest.caseId))
 check(await spendComparison(await digest([manifest.room,me])))
 mark('intersection')
 stage('Computing private intersection')
 const signals=proofs.map(p=>{const [hi,lo,_,sid,r]=p.publicSignals;return [hi,lo,sid,r]})
 const result=useMascot?await compareWithPlayer({
   room:manifest.room,slot:me,n,key:playerKey,session,basis,proofs,witness:w,sign,
   exchange:packet=>new Promise(resolve=>{
     active();check(!receivePlayer)
     receivePlayer=resolve
     socket.send(json({mascot:packet}))
   })
 }):await secureMPC({party:me,size:n,mode:'mpc',circuit:circuit(signals,true,null,null,0,n),
   inputBits:Uint8Array.from([...local,...w.blind]),inputBitsPerParty:Array(n).fill(282),
   io:{send:(i,ch,b)=>transmit(i,ch==='a'?1:2,b),recv:(i,ch,min,max)=>peers[i][ch].pop(min,max)}})
 active()
 if(useMascot&&DEBUG55)console.log("MASCOT verified result")
 check(result.length===8&&result.every(b=>b===0||b===1))
 if(result[0])return stage('Privacy hold')
 const day=result.slice(1).reduce((s,b,i)=>s+b*2**i,0)
 await agree('candidate',{basis,day})
 if(!day)return stage('No common day')
 check(day>=policy.start&&day<=policy.end&&local[day-1]===1)
 measure('calendarMpc','intersection')
 mark('bfv')
 stage('Threshold BFV confirmation')
 const seed=await digest([basis,day])
 let transcript=seed
 const go=new Go()
 const module=await compiled
 check(module)
 const instance=await WebAssembly.instantiate(module,go.importObject)
 compiled=null
 go.run(instance).catch(stop)
 let data=self.threshold(0,n,seed,Number(local[day-1]===1&&day>=cutoff))
 local.fill(0)
 for(let r=0;r<3;r++){
   check(data!=='failed')
   const messages=await gather('bfv'+r,data)
   transcript=await digest([transcript,r,await Promise.all(messages.map(hash))])
   await agree('bind'+r,transcript)
   data=self.threshold(r+1,messages)
 }
 check(data==='yes'||data==='no')
 await agree('decision',{basis,transcript,day,epoch,data})
 measure('bfv','bfv')
 if(data==='no')return stage('Private condition unmet')
 ballot={basis,transcript,day,epoch}
 phase='Date review'
 send(phase,{day})
}
async function vote(yes){
 check(phase==='Date review'&&typeof yes==='boolean')
 stage('Waiting for final votes')
 agreement={id:manifest.room,caseId:manifest.caseId,day:ballot.day,commitment:await digest([context,session,ballot]),expires}
 const votes=await gather('vote',{...ballot,yes,signature:yes?await sign(payload('date',me,agreement)):null})
 check(votes.every(v=>json(v)===json({...ballot,yes:v.yes,signature:v.signature})&&typeof v.yes==='boolean'))
 await agree('receipt',await digest(votes))
 active()
 if(!votes.every(v=>v.yes))return stage('Human review required')
 dates=votes.map(v=>v.signature)
 for(const [i,s] of dates.entries())check(await subtle.verify(sig,peers[i].pub,raw(s),bytes(payload('date',i,agreement))))
 phase='Date agreed · release locked'
 send(phase,{day:ballot.day})
}
async function testPatch(op){
 check(phase==='Date agreed · release locked'&&[0,1,2].includes(op))
 mark('patch')
 stage('Verifying private test evidence')
 patchQueues=Array.from({length:n},()=>({a:new BufferQueue(),b:new BufferQueue()}))
 checkpoint='prover'
 const scope=await digest([agreement,dates,'extended-regression/v1'])
 const {input,bits}=witness([op,0,0,0],scope,me)
 const proof=await zk.fullProve(input,'/release-calendar.wasm','/release-calendar.zkey',undefined,undefined,{singleThread:true})
 checkpoint='collect'
 const proofs=await gather('tests',proof)
 checkpoint='verify'
 const signals=await verifyBatch(proofs,(p,i)=>validateProof(zk,releaseKey,p,scope,i))
 measure('patchProofs','patch')
 mark('patchAggregation')
 const evidence=await digest([scope,proofs])
 checkpoint='aggregate'
 const result=await secureMPC({party:me,size:n,mode:'mpc',circuit:circuit(signals,false,{release:true,strict:true},null,0,n),
   inputBits:bits,inputBitsPerParty:Array(n).fill(282),
   io:{send:(i,ch,b)=>transmit(i,ch==='a'?13:14,b),recv:(i,ch,min,max)=>patchQueues[i][ch].pop(min,max)}})
 checkpoint='check result'
 bits.fill(0)
 check(result.length===2&&result[0]===0&&[0,1].includes(result[1]))
 checkpoint='agree'
 await agree('ready',{evidence,pass:result[1]})
 active()
 measure('patchMpc','patchAggregation')
 if(!result[1])return stage('Patch tests failed · release locked')
 body={agreement,evidence,advisory:notice(agreement.caseId,agreement.day)}
 if(Date.now()<Date.parse(body.advisory.notBefore))return stage('Embargo until '+body.advisory.notBefore)
 phase='Review public advisory'
 send(phase,{preview:json(body.advisory)})
}
async function authorize(yes){
 check(phase==='Review public advisory'&&typeof yes==='boolean'&&Date.now()>=Date.parse(body.advisory.notBefore))
 stage('Waiting for release signatures')
 check(await spendComparison(await digest(['publish',manifest.room,me])))
 const releases=await gather('release',yes?await sign(payload('publish',me,body)):null)
 if(releases.includes(null))return stage('Release declined · locked')
 receipt={body,dates,releases}
 await publish()
}
async function publish(){
 stage('Verifying publication')
 const digest=await verifyRelease(receipt,enrollment,manifest.issuer)
 active()
 if(me===0){
   try{
     const res=await fetch('/bulletins',{method:'POST',redirect:'error',credentials:'omit',headers:{'Content-Type':'application/json'},body:json(receipt),signal:AbortSignal.timeout(8000)})
     check(res.ok&&(await res.json()).digest===digest)
   }catch{return stage('Retry signed publication')}
   await broadcast('published',digest)
   await Promise.all(outbound.values())
 }else{
   const published=await new Promise(resolve=>{
     if(tables.get('published')?.has(0))resolve(tables.get('published').get(0))
     else resolvers.set('published',resolve)
   })
   check(published===digest)
 }
 const url='/bulletins/'+digest
 const res=await fetch(url,{credentials:'omit',redirect:'error'})
 check(res.ok&&json(await res.json())===json(body.advisory))
 phase='Published'
 send(phase,{url})
}
self.onmessage=async({data:d,ports})=>{
 try{
   if(d.action==='join')return await connect(d)
   active()
   if(d.action==='step'){ports[0].postMessage({step:phase,view});return}
   // Consume a review once, before any asynchronous signing or computation.
   if(d.view!==view||claimed===view)return
   claimed=view
   if(d.action==='amend'){
     check(phase==='Review rules'&&!tables.has('rules')&&epoch<20)
     return await broadcast('amend',{previous:json(policy),epoch:epoch+1,policy:rules(d.policy)})
   }
   if(d.action==='endorse')return await endorse()
   if(d.action==='unlock')return await unlock()
   if(d.action==='prepare')return await prepare(d.text,d.limit)
   if(d.action==='compare')return await compare()
   if(d.action==='test')return await testPatch(d.op)
   if(d.action==='release')return await authorize(d.yes)
   if(d.action==='retry'&&me===0&&phase==='Retry signed publication')return await publish()
   if(d.action==='vote')return await vote(d.yes)
   stop()
 }catch(e){stop(e)}
}
