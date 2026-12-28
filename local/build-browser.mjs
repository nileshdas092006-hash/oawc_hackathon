import fs from 'node:fs'
import {build} from 'esbuild'
const dest='../',read=f=>fs.readFileSync(f,'utf8').replaceAll('\r','')
const catalog=read('../web/catalog.js')
const root=JSON.parse(catalog.split('\n')[0].split('=')[1])[0]
let party=read('stage55/party.js').replace("'wss://'+location.host+'/join'","'"+root.replace('https','wss')+"/join'").replace("fetch('/bulletins',","fetch('"+root+"/bulletins',").replace("const url='/bulletins/'","const url='"+root+"/bulletins/'")
party=party.replace("['rules','parts','vote','release']","['intent','rules','parts','vote','release']")
party=read('work/direct-worker.txt')+'\n'+party
 .replace(" await agree('book',session)"," await agree('book',session)\n if(manifest.direct===true)await startLinks()")
 .replace("!consumed.has(kind)&&['rules','parts'","!consumed.has(kind)&&['directStart','directReady','rules','parts'")
 .replace("active();socket.send(packet)",`active()
   if(direct){
    sentBytes+=packet.byteLength
    check(sentBytes<=536870912&&sentBytes+receivedBytes<=1073741824&&packet.byteLength<=10485760)
    wires.get(to).postMessage(packet.buffer,[packet.buffer])
   }else socket.send(packet)`)
 .replace(" if(msg[0]===1||",` if(msg[0]===15){
   check(manifest.direct===true&&!direct&&session&&msg.length<=15001&&!seenSignal.has(from))
   const desc=JSON.parse(decode.decode(msg.subarray(1)))
   check(desc.type===(from<me?'offer':'answer')&&typeof desc.sdp==='string')
   seenSignal.add(from)
   postMessage({local:true,i:from,desc})
   return
 }
 if(msg[0]===1||`)
 .replace("   if(d.action==='step')",`   if(d.action==='signal'||d.action==='linked')return localControl(d,ports)
   if(d.action==='step')`)

const bundle={bundle:true,legalComments:'external',minify:true}

party=party.replace("'directStart','directReady'","'intent','intentReceipt','reconfirmed','directStart','directReady'")
.replace(" const signature=await sign(renewal(manifest.room,me,prior,scope))"," const signature=await sign(renewal(manifest.room,me,prior,await digest(['array/access/v2',1,scope])))")
.replace(" agreement={id:manifest.room",`
 const choices=await gather('intent',{ballot,yes})
 check(choices.every(v=>typeof v.yes==='boolean'&&json(v)===json({ballot,yes:v.yes})))
 await agree('intentReceipt',await digest(choices))
 active()
 if(!choices.every(v=>v.yes))return stage('Human review required')
 check(yes)
 stage('Renewing membership')
 const prior=await digest(enrollment.credential)
 const scope=await digest([context,session,ballot,choices,'release-check'])
 const signature=await sign(renewal(manifest.room,me,prior,await digest(['array/access/v2',2,scope])))
 active()
 await new Promise(resolve=>{acceptRenewal=resolve;socket.send(json({scope,prior,signature}))})
 await agree('reconfirmed',await digest([session,enrollment.credential,scope]))
 active()
 stage('Waiting for final votes')
 agreement={id:manifest.room`)
if(!party.includes("await gather('intent'")||!party.includes("'array/access/v2',1"))throw Error('Missing renewal')


party=party.replace("mark('patch')","if(direct&&n===5&&me===0){check(readinessBase===null);readinessBase=receivedBytes};mark('patch')")
party=read('work/long-review.txt')+'\n'+party
 .replace("'array/access/v2',2,scope","'array/access/v2',n>=4?3:2,scope")
 .replace("'intent','intentReceipt'","'checkpoint2','checkpoint4','dateExtension','dateExtended','intent','intentReceipt'")
 .replace("acceptRenewal&&phase==='Renewing membership'","acceptRenewal&&['Renewing membership','Computing private intersection','Verifying private test evidence'].includes(phase)")
 .replace("if(d.action==='step')","if(d.action==='extend'){if(d.view!==view||claimed===view)return;claimed=view;check(checkpointClick);checkpointClick();return}if(d.action==='step')")
 .replace("const signals=proofs.map","const endWindow=longCheck(2,basis);const signals=proofs.map")
 .replace("check(result.length===8","await endWindow();check(result.length===8")
 .replace("checkpoint='aggregate'","const endWindow=longCheck(4,evidence);checkpoint='aggregate'")
 .replace("checkpoint='check result'","await endWindow();checkpoint='check result'")
if(party.split("await endWindow()").length!==3)throw Error('No checkpoints')
for(const marker of ['await startLinks()', 'const endWindow=longCheck(2,basis)', 'readinessBase===null', 'checkpointClick();return', 'await endWindow()', "await agree('reconfirmed'", 'directStart','array/access/v2'])if(!party.includes(marker))throw Error(marker)
await build({...bundle,stdin:{contents:party,resolveDir:'stage55'},platform:'browser',format:'iife',outfile:dest+'assets/party.js',loader:{'.ttl':'text'},define:{ARRAY_MASCOT:'false',global:'globalThis',DEBUG55:'false'},external:['node:*','fs','path'],plugins:[{name:'pins',setup(b){b.onLoad({filter:/catalog\.js$/},()=>({contents:catalog,resolveDir:'stage55'}))}}]})
