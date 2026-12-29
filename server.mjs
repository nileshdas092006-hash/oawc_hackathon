import {authorizeRoom} from './issuer.mjs'
import {origins,catalog} from './web/catalog.js'
import {issue,keys,verifyRenewal,verifyRelease} from './verification.mjs'
import {createServer} from 'node:http'
import {readFileSync,readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {WebSocketServer} from 'ws'
import postgres from 'postgres'
const [origin,...desks]=origins
const db=process.env.DATABASE_URL
if(!db)throw Error('Missing database')
const sql=postgres(db,{max:4,connect_timeout:10,prepare:false})
await sql.unsafe('CREATE TABLE IF NOT EXISTS used(id TEXT PRIMARY KEY,t BIGINT NOT NULL)')
await sql.unsafe('CREATE TABLE IF NOT EXISTS publications(id TEXT PRIMARY KEY,digest TEXT UNIQUE NOT NULL,notice TEXT NOT NULL,receipt TEXT NOT NULL)')
const files=new Map([['/','web/index.html'],['/ui.js','organizer.js']])
for(const f of ['style.css','schema.js','site-actions.js','agent.js','catalog.js','guide.html','guide.js','public.html','public.js','common.js','alma.jpg'])files.set('/'+f,'web/'+f)
for(const dir of ['','generated/'])for(const f of readdirSync('web/runtime/'+dir))if(f.endsWith('.js')||f.endsWith('.mjs'))files.set('/runtime/'+dir+f,'web/runtime/'+dir+f)
const rooms=new Map(),issuer=await keys()
const issuerKey=await crypto.subtle.exportKey('jwk',issuer.publicKey)
const hash=b=>createHash('sha256').update(b).digest('hex')
const publicSources=Array.from({length:5},(_,i)=>{
 const p=catalog(origin,i)
 return p.origin+'/agent-manifest.json '+p.origin+'/'+p.manifest.networks[0].name+'.network.json'
}).join(' ')
const documents=new Map([['/links.json',{}]])
{
 const {manifest,network}=catalog(origin,-1)
 documents.set('/agent-manifest.json',manifest)
 documents.set('/'+manifest.networks[0].name+'.network.json',network)
}
const server=createServer((req,res)=>{
 async function handle(){
 const end=(status,data='')=>{res.writeHead(status);res.end(data)}
 res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self' "+publicSources+"; worker-src 'self' blob:; style-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'")
 for(const [k,v] of Object.entries({'Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp','Cross-Origin-Resource-Policy':'same-origin','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Cache-Control':'no-store'}))res.setHeader(k,v)
 if(req.url==='/healthz'&&req.method==='GET'){await sql.unsafe('SELECT 1');return end(200,'ready')}
 if(req.headers.host!==new URL(origin).host)return end(403)
 const peer=desks.indexOf(req.headers.origin)
 if((peer>=0&&req.method==='GET'&&req.url.startsWith('/bulletins/'))||(peer===0&&req.url==='/bulletins')){
  res.setHeader('Access-Control-Allow-Origin',desks[peer])
  res.setHeader('Vary','Origin')
  if(req.method==='OPTIONS'){
   res.setHeader('Access-Control-Allow-Methods','POST')
   res.setHeader('Access-Control-Allow-Headers','Content-Type')
   return end(204)
  }
 }
 if(req.method==='GET'&&/^\/bulletins\/[a-f0-9]{64}$/.test(req.url)){
   const [row]=await sql.unsafe('SELECT notice FROM publications WHERE digest=$1',[req.url.slice(11)])
   res.setHeader('Content-Type','application/json')
   return row?end(200,row.notice):end(404)
 }
 if(peer===0&&req.method==='POST'&&req.url==='/bulletins'&&req.headers['content-type']==='application/json'){
   let body=''
   req.on('data',s=>{body+=s;if(body.length>8192)req.destroy()})
   req.on('end',async()=>{
     try{
       const receipt=JSON.parse(body),id=receipt.body.agreement.id,r=rooms.get(id)
       const digest=await verifyRelease(receipt,r,issuerKey)
       if(rooms.get(id)!==r||Date.now()>=r.expires||r.slots.size!==r.claims.length||[...r.slots.values()].some(s=>s.readyState!==1))throw Error()
       await sql.begin(async tx=>{
        await tx.unsafe('INSERT INTO publications VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING',[id,digest,JSON.stringify(receipt.body.advisory),body])
        const [saved]=await tx.unsafe('SELECT digest FROM publications WHERE id=$1',[id])
        if(saved?.digest!==digest||rooms.get(id)!==r||Date.now()>=r.expires||[...r.slots.values()].some(s=>s.readyState!==1))throw Error()
       })
       end(200,JSON.stringify({digest}))
     }catch{end(403)}
   })
   return
 }
 if(req.method==='POST'&&req.url==='/rooms'&&req.headers.origin===origin&&req.headers['content-type']==='application/json'){
   let body=''
   req.on('data',s=>{body+=s;if(body.length>1024)req.destroy()})
   req.on('end',async()=>{
     try{
       const {id,claims}=JSON.parse(body)
       if(rooms.size>=16||!Array.isArray(claims)||claims.length<3||claims.length>5||new Set(claims).size!==claims.length||![id,...claims].every(x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x)))return end(400)
       await sql.unsafe('INSERT INTO used VALUES($1,$2)',[id,Date.now()]);if(rooms.size>=16)return end(429)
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
   res.setHeader('Access-Control-Allow-Origin','*')
   res.setHeader('Cross-Origin-Resource-Policy','cross-origin')
   res.setHeader('Content-Type','application/json')
   return end(200,JSON.stringify(documents.get(req.url)))
 }
 if(req.method!=='GET'||!files.has(req.url))return end(404)
 const file=files.get(req.url)
 res.setHeader('Content-Type',({jpg:'image/jpeg',mjs:'text/javascript',js:'text/javascript',html:'text/html',css:'text/css',wasm:'application/wasm'})[file.split('.').pop()]||'application/octet-stream')
 end(200,readFileSync(file))
 }
 handle().catch(()=>{res.writeHead(503);res.end()})
})
function stop(room){
 if(!rooms.delete(room.id))return
 clearTimeout(room.timer)
 for(const s of room.slots.values())s.terminate()
}
const wss=new WebSocketServer({noServer:true,maxPayload:10*1024*1024,perMessageDeflate:false})
server.on('upgrade',(req,socket,head)=>{
 const slot=desks.indexOf(req.headers.origin)
 if(slot<0||req.url!=='/join'||req.headers.host!==new URL(origin).host||wss.clients.size>=80)return socket.destroy()
 wss.handleUpgrade(req,socket,head,ws=>wss.emit('connection',ws,slot))
})
wss.on('connection',(ws,slot)=>{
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
         const credential=await issue(issuer,id,list,authorizeRoom)
         if(rooms.get(id)!==r)return
         r.credential=credential;r.list=list;r.expires=credential.issued+240000
         clearTimeout(r.timer)
         r.timer=setTimeout(()=>stop(r),240000)
         for(const s of r.slots.values())s.send(JSON.stringify({list,credential}))
       }
       return
     }
     if(!binary){
       if(!room.expires||room.renewing||room.renewed||data.length>1024||Date.now()>=room.expires||ws.renew)throw Error()
       ws.renew=JSON.parse(data)
       if(!ws.renew)throw Error()
       const requests=room.list.map((_,i)=>room.slots.get(i).renew)
       if(requests.every(Boolean)){
         room.renewing=true
         
         const round=(room.accessRound||0)+1
         const bound=requests.map(r=>{
           if(typeof r.scope!=='string'||!/^[0-9a-f]{64}$/.test(r.scope))throw Error()
           return {...r,scope:hash(JSON.stringify(['array/access/v2',round,r.scope]))}
         })
         await verifyRenewal(room,issuerKey,bound)
         const credential=await issue(issuer,room.id,room.list,authorizeRoom)
         if(rooms.get(room.id)!==room||Date.now()>=room.expires||credential.issued<=room.credential.issued)throw Error()
         room.accessRound=round
         room.renewed=round===(room.list.length>=4?4:2)
         for(const s of room.slots.values())delete s.renew
         room.renewing=false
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
server.listen(Number(process.env.PORT||10000),'0.0.0.0',()=>console.log('Array ready'))
