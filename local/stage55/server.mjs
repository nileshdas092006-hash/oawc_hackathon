import {checkAssets} from './integrity.mjs'
import {catalog} from './catalog.js'
import {readdirSync} from 'node:fs'
import {verifyRelease} from './publication.js'
import {issue,keys,verifyRenewal} from './membership.js'
import {authorizeRoom} from '../private/admission.mjs'
import {createServer} from 'node:https'
import {readFileSync,existsSync,mkdirSync} from 'node:fs'
import {X509Certificate,createHash} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import {WebSocketServer} from 'ws'
import {build} from 'esbuild'
import {execFileSync} from 'node:child_process'
import {isIP} from 'node:net'

const out='work/stage55/'
mkdirSync(out,{recursive:true})
if(!existsSync(out+'threshold.wasm'))throw Error('Run the Stage 5.5 build first')
checkAssets()
const useMascot=process.argv.includes('--mascot')
const backend=useMascot?await import('./mascot/pool.mjs'):null
const makePool=backend?.pool
if(backend){
 const shutdown=async()=>{await backend.drain();process.exit(0)}
 process.once('SIGINT',shutdown)
 process.once('SIGTERM',shutdown)
 if(process.send)process.once('disconnect',shutdown)
}
const bundle=out+(useMascot?'mascot-party.js':'party.js')
await build({entryPoints:['stage55/party.js'],bundle:true,platform:'browser',format:'iife',outfile:bundle,loader:{'.ttl':'text'},define:{ARRAY_MASCOT:JSON.stringify(useMascot),global:'globalThis',DEBUG55:JSON.stringify(process.env.DD55_TEST==='1')},external:['node:*','fs','path'],minify:true})
const host=process.env.DESK_HOST||'127.0.0.1',port=Number(process.env.DESK_PORT||8555)
if(isIP(host)!==4||host==='0.0.0.0')throw Error('Specify a local IPv4 address')
if(useMascot&&host!=='127.0.0.1')throw Error('MASCOT demo requires loopback')
const origin='https://'+host+':'+port
let tls
if(process.env.DESK_CERT&&process.env.DESK_KEY)tls={cert:readFileSync(process.env.DESK_CERT),key:readFileSync(process.env.DESK_KEY)}
else {
 if(host!=='127.0.0.1')throw Error('A trusted TLS certificate for the chosen address is required')
 const pem=execFileSync(process.platform==='win32'?'C:/Program Files/Git/usr/bin/openssl.exe':'openssl',['req','-newkey','rsa:2048','-nodes','-x509','-days','1','-subj','/CN=localhost','-addext','subjectAltName=IP:127.0.0.1','-keyout','-','-out','-'],{stdio:['ignore','pipe','ignore']})
 tls={cert:pem,key:pem}
}
if(process.env.DD55_TEST==='1'||process.env.DD55_PRINT_PIN==='1')console.log('PIN '+createHash('sha256').update(new X509Certificate(tls.cert).publicKey.export({type:'spki',format:'der'})).digest('base64'))
const files=new Map([['/','stage55/index.html'],['/ui.js','stage55/ui.js'],['/style.css','stage55/style.css'],['/schema.js','stage55/schema.js']])
for(const f of ['party.js','wasm_exec.js','threshold.wasm'])files.set('/'+f,out+f)
for(const f of ['release-calendar.wasm','release-calendar.zkey','dual-calendar.wasm','dual-calendar.zkey','z3-built.wasm','z3-built.js','snark.js'])files.set('/'+f,'private/public/'+f)
for(const f of ['catalog.js','site-actions.js','agent.js','guide.html','guide.js','public.html','public.js','common.js','flow.js','alma.jpg'])files.set('/'+f,'stage55/'+f)
for(const dir of ['','generated/'])for(const f of readdirSync('disclosure-desk/runtime/'+dir)){
 if(/^[a-z0-9.-]+\.m?js$/.test(f))files.set('/runtime/'+dir+f,'disclosure-desk/runtime/'+dir+f)
}
if(useMascot)files.set('/party.js',bundle)
const rooms=new Map(),issuer=await keys()
const issuerKey=await crypto.subtle.exportKey('jwk',issuer.publicKey)
const hash=b=>createHash('sha256').update(b).digest('hex')
const ledger=new DatabaseSync(out+'rooms.sqlite')
ledger.exec('PRAGMA synchronous=FULL; CREATE TABLE IF NOT EXISTS used(id TEXT PRIMARY KEY, t INTEGER)')
ledger.exec('CREATE TABLE IF NOT EXISTS publications(id TEXT PRIMARY KEY,digest TEXT UNIQUE,notice TEXT,receipt TEXT)')
function serve(slot){
const localPort=port+slot+1,localOrigin='https://'+host+':'+localPort
const publicSources=slot===-1?Array.from({length:5},(_,i)=>{
 const p=catalog(origin,i)
 return p.origin+'/agent-manifest.json '+p.origin+'/'+p.manifest.networks[0].name+'.network.json'
}).join(' '):''
const documents=new Map([['/links.json',{}]])
if(slot>=0){
 const {manifest,network}=catalog(origin,slot)
 documents.set('/agent-manifest.json',manifest)
 documents.set('/'+manifest.networks[0].name+'.network.json',network)
}
const server=createServer(tls,(req,res)=>{
 const end=(status,data='')=>{res.writeHead(status);res.end(data)}
 res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self' wss://"+host+":"+localPort+" "+publicSources+"; worker-src 'self' blob:; style-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'")
 for(const [k,v] of Object.entries({'Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp','Cross-Origin-Resource-Policy':'same-origin','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Cache-Control':'no-store'}))res.setHeader(k,v)
 if(req.headers.host!==host+':'+localPort)return end(403)
 if(req.method==='GET'&&/^\/bulletins\/[a-f0-9]{64}$/.test(req.url)){
   const row=ledger.prepare('SELECT notice FROM publications WHERE digest=?').get(req.url.slice(11))
   res.setHeader('Content-Type','application/json')
   return row?end(200,row.notice):end(404)
 }
 if(slot===0&&req.method==='POST'&&req.url==='/bulletins'&&req.headers.origin===localOrigin&&req.headers['content-type']==='application/json'){
   let body=''
   req.on('data',s=>{body+=s;if(body.length>8192)req.destroy()})
   req.on('end',async()=>{
     try{
       const receipt=JSON.parse(body),id=receipt.body.agreement.id,r=rooms.get(id)
       if(r?.players&&!r.computed)throw Error()
       const digest=await verifyRelease(receipt,r,issuerKey)
       if(rooms.get(id)!==r||Date.now()>=r.expires||r.slots.size!==r.claims.length||[...r.slots.values()].some(s=>s.readyState!==1))throw Error()
       ledger.prepare('INSERT OR IGNORE INTO publications VALUES(?,?,?,?)').run(id,digest,JSON.stringify(receipt.body.advisory),body)
       if(ledger.prepare('SELECT digest FROM publications WHERE id=?').get(id)?.digest!==digest)throw Error()
       end(200,JSON.stringify({digest}))
     }catch{end(403)}
   })
   return
 }
 if(slot===-1&&req.method==='POST'&&req.url==='/rooms'&&req.headers.origin===origin&&req.headers['content-type']==='application/json'){
   let body=''
   req.on('data',s=>{body+=s;if(body.length>1024)req.destroy()})
   req.on('end',()=>{
     try{
       const {id,claims}=JSON.parse(body)
       if(rooms.size>=16||!Array.isArray(claims)||claims.length<3||claims.length>5||new Set(claims).size!==claims.length||![id,...claims].every(x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x)))return end(400)
       ledger.prepare('INSERT INTO used VALUES(?,?)').run(id,Date.now())
       const room={id,claims,slots:new Map()}
       rooms.set(id,room)
       room.timer=setTimeout(()=>stop(room),900000)
       end(201,JSON.stringify(issuerKey))
     }catch{end(409)}
   })
   return
 }
 if(req.method==='GET'&&req.url==='/favicon.ico')return end(204)
 if(req.method==='GET'&&documents.has(req.url)){
   if(slot>=0&&req.url!=='/links.json'&&req.headers.origin===origin){
     res.setHeader('Access-Control-Allow-Origin',origin)
     res.setHeader('Vary','Origin')
   }
   res.setHeader('Content-Type','application/json')
   return end(200,JSON.stringify(documents.get(req.url)))
 }
 if(slot===-1&&req.url==='/?launcher')req.url='/'
 if(req.method!=='GET'||!files.has(req.url))return end(404)
 const file=slot===-1&&req.url==='/ui.js'?'stage55/organizer.js':files.get(req.url)
 res.setHeader('Content-Type',({jpg:'image/jpeg',mjs:'text/javascript',js:'text/javascript',html:'text/html',css:'text/css',wasm:'application/wasm'})[file.split('.').pop()]||'application/octet-stream')
 if(file==='stage55/index.html'&&typeof useMascot!=='undefined'&&useMascot){
   const note='<p class="note">MASCOT · Local Docker players on one trusted computer. Use fictional calendars only. Each player receives its own schedule and verifies every proof. The shared host controls all players.</p>'
   return end(200,readFileSync(file,'utf8').replace('<button id="compare"',note+'<button id="compare"').replace('<button class="primary" hidden id="make"',note+'<button class="primary" hidden id="make"'))
 }
 end(200,readFileSync(file))
})
function stop(room){
 if(!rooms.delete(room.id))return
 clearTimeout(room.timer)
 room.players?.close()
 for(const s of room.slots.values())s.terminate()
}
const wss=new WebSocketServer({noServer:true,maxPayload:10*1024*1024,perMessageDeflate:false})
server.on('upgrade',(req,socket,head)=>{
 if(slot<0||req.url!=='/join'||req.headers.origin!==localOrigin||req.headers.host!==host+':'+localPort)return socket.destroy()
 wss.handleUpgrade(req,socket,head,ws=>wss.emit('connection',ws))
})
wss.on('connection',ws=>{
 let room,bytes=0
 const timer=setTimeout(()=>ws.terminate(),10000)
 let lastPong=Date.now()
 const heartbeat=setInterval(()=>{
   if(Date.now()-lastPong>60000)return ws.terminate()
   if(ws.readyState===1)ws.ping()
 },15000)
 ws.on('pong',()=>{lastPong=Date.now()})
 ws.once('close',()=>clearInterval(heartbeat))
 ws.on('error',()=>ws.terminate())
 ws.on('close',()=>{clearTimeout(timer);if(room)stop(room)})
 ws.on('message',async(data,binary)=>{
   try{
     if(!room){
       if(binary||data.length>1500)throw Error()
       const {id,secret,hello}=JSON.parse(data)
       const r=rooms.get(id)
       if(!r||typeof secret!=='string'||typeof hello!=='string')throw Error()
       if(r.claims.indexOf(hash(secret))!==slot||r.slots.has(slot))throw Error()
       clearTimeout(timer);room=r;ws.hello=hello;r.slots.set(slot,ws)
       if(r.slots.size===r.claims.length){
         const list=r.claims.map((_,i)=>r.slots.get(i).hello)
         if(typeof makePool==='function')r.players=makePool(r)
         const playerKeys=await r.players?.ready
         if(rooms.get(id)!==r)return
         const credential=await issue(issuer,id,list,authorizeRoom)
         if(rooms.get(id)!==r)return
         r.credential=credential;r.list=list;r.expires=credential.issued+240000
         clearTimeout(r.timer)
         r.timer=setTimeout(()=>stop(r),240000)
         for(const s of r.slots.values())s.send(JSON.stringify({list,credential,playerKeys}))
       }
       return
     }
     if(!binary&&room.players&&room.renewed){
       if(data.length>24000)throw Error()
       await room.players.submit(slot,JSON.parse(data).mascot)
       return
     }
     if(!binary){
       if(!room.expires||room.renewing||room.renewed||data.length>1024||Date.now()>=room.expires||ws.renew)throw Error()
       ws.renew=JSON.parse(data)
       if(!ws.renew)throw Error()
       const requests=room.list.map((_,i)=>room.slots.get(i).renew)
       if(requests.every(Boolean)){
         room.renewing=true
         await verifyRenewal(room,issuerKey,requests)
         const credential=await issue(issuer,room.id,room.list,authorizeRoom)
         if(rooms.get(room.id)!==room||Date.now()>=room.expires||credential.issued<=room.credential.issued)throw Error()
         room.renewed=true
         room.credential=credential
         room.expires=credential.issued+240000
         clearTimeout(room.timer)
         room.timer=setTimeout(()=>stop(room),room.expires-Date.now())
         for(const s of room.slots.values())s.send(JSON.stringify({renewed:credential}))
       }
       return
     }
     bytes+=data.length
     if(!room.expires||Date.now()>=room.expires||!binary||bytes>512*1024*1024||room.slots.size!==room.claims.length||data.length<30||data[0]===slot)throw Error()
     const dest=room.slots.get(data[0])
     if(!dest||dest.readyState!==1||dest.bufferedAmount>96*1024*1024)throw Error()
     data[0]=slot;dest.send(data)
   }catch{if(process.env.DD55_TEST)console.log('rejected frame',data.length,bytes);ws.terminate()}
 })
})
return new Promise(resolve=>server.listen(localPort,host,resolve))
}
await Promise.all([-1,0,1,2,3,4].map(serve))
console.log('Stage 5.5 · '+origin)
