import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
const cli=promisify(execFile)
const docker=async(...args)=>(await cli('docker',args,{timeout:200000,windowsHide:true})).stdout
import fs from 'node:fs'
const source=fs.readFileSync(new URL('./calendar.mpc',import.meta.url),'utf8')
import {createHash} from 'node:crypto'
import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
const file=s=>fileURLToPath(new URL(s,import.meta.url))
const json=s=>JSON.parse(fs.readFileSync(file(s)))
const sha=d=>createHash('sha256').update(d).digest('hex')
const key='private/public/dual-vk.json'
assert.equal(sha(fs.readFileSync(file('../../'+key))),json('../../stage55/assets.sha256.json')[key])
const pin=sha(fs.readFileSync(file('../../'+key)))
const prime='21888242871839275222246405745257275088548364400416034343698204186575808495617'
async function pipe(name,target,data){
 const proc=spawn('docker',['exec','-i',name,'python3','-c','import sys,pathlib;pathlib.Path(sys.argv[1]).write_bytes(sys.stdin.buffer.read())',target],{stdio:['pipe','ignore','inherit'],windowsHide:true})
 const done=new Promise((ok,no)=>{proc.on('error',no);proc.stdin.on('error',no);proc.on('close',code=>code?no(Error('input failed')):ok())})
 proc.stdin.end(data)
 await done
}

const image=json('../../private/live-image.json').image
assert(/^sha256:[a-f0-9]{64}$/.test(image))
const pins=json('./pins.json')
for(const [path,digest] of Object.entries(pins))assert.equal(sha(fs.readFileSync(file(path))),digest)
let busy=false
let shutdown
export async function drain(){await shutdown?.()}
export function pool(room){
 assert(!busy)
 const n=room.claims.length
 assert([3,4,5].includes(n))
 busy=true
 let closed=false,closing,started=false
 const net='array-mpc-'+randomUUID()
const names=Array.from({length:n},(_,i)=>i).map(r=>net+'-'+r)
const created=[]
const exec=(i,...args)=>docker('exec',names[i],...args)
const all=fn=>Promise.all(names.map((_,i)=>fn(i)))
const ensure=()=>assert(!closed)
async function init(){
await docker('network','create','--internal',net)
 for(const name of names){
   ensure()
   const id=(await docker('run','-d','--rm','--pull','never','--name',name,'--network',net,'--read-only','--tmpfs','/opt/mp/Programs:uid=1000,gid=1000,mode=0700,noexec,nosuid,nodev','--memory',n===5?'1152m':'768m',
     '--tmpfs','/opt/mp/Player-Data:uid=1000,gid=1000,mode=0700,noexec,nosuid,nodev',
     '--tmpfs','/tmp:mode=1777,noexec,nosuid,nodev','--cap-drop','ALL','--security-opt','no-new-privileges',
     '--pids-limit','128',image,'sleep','720')).trim()
   created.push(id);ensure()
 }
 const certs=await all(async i=>{
   await exec(i,'openssl','req','-newkey','rsa:2048','-nodes','-x509','-days','1','-subj','/CN=P'+i,
     '-keyout','Player-Data/P'+i+'.key','-out','Player-Data/P'+i+'.pem')
   return exec(i,'cat','Player-Data/P'+i+'.pem')
 })
 await all(async i=>{
   await exec(i,'python3','-c',`import sys,json,pathlib
p=pathlib.Path('Player-Data')
for j,cert in enumerate(json.loads(sys.argv[1])):
 (p/f'P{j}.pem').write_text(cert)
assert list(p.glob('*.key'))==[p/f'P{sys.argv[2]}.key']`,JSON.stringify(certs),String(i))
   await exec(i,'openssl','rehash','Player-Data')
 })
 await all(async i=>{
   await exec(i,'mkdir','-p','Programs/Source','Programs/Bytecode','Programs/Schedules','Programs/Public-Input')
   await pipe(names[i],'Programs/Source/bound.mpc',source)
   await pipe(names[i],'Programs/Source/poseidon.json',fs.readFileSync(file('../../private/mascot/poseidon.json')))
   await pipe(names[i],'/tmp/player.cjs',fs.readFileSync(file('./player.cjs')))
   await pipe(names[i],'/tmp/proofs.mjs',fs.readFileSync(file('../../private/proofs.js')))
   await exec(i,'./compile.py','-P',prime,'bound',String(n))
 })

 ensure()
 return all(i=>exec(i,'node','/tmp/player.cjs','setup',String(i),String(n)))
}
const ready=init()
async function cleanup(){
 await ready.catch(()=>{})
 await Promise.allSettled(created.map(id=>docker('rm','-f',id)))
 await docker('network','rm',net).catch(()=>{})
 busy=false
 shutdown=undefined
}
function close(){
 closed=true
 return closing??=cleanup()
}
async function submit(slot,packet){
 ensure()
 assert(room.renewed&&room.expires>Date.now()&&room.slots.size===n&&!started)
 const sender=room.slots.get(slot)
 assert(sender&&!sender.sealed)
 const {wrapped,box,iv,signature}=packet
 const valid=(value,len)=>typeof value==='string'&&value.length===len&&/^[a-zA-Z0-9+/]+={0,2}$/.test(value)
 assert(valid(wrapped,512)&&valid(iv,16)&&valid(box,21868)&&valid(signature,88))
 const pub=await crypto.subtle.importKey('raw',Buffer.from(JSON.parse(room.list[slot])[0][0],'base64'),{name:'ECDSA',namedCurve:'P-256'},false,['verify'])
 const input=Buffer.from(JSON.stringify(['array-sealed/v1',room.id,slot,wrapped,iv,box]))
 assert(await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},pub,Buffer.from(signature,'base64'),input))
 ensure()
 assert(!sender.sealed&&!started)
 sender.sealed=JSON.stringify({wrapped,box,iv})
 if(![...room.slots.values()].every(s=>s.sealed))return
 started=true
 try{
  const replies=await all(async i=>{
    await pipe(names[i],'/tmp/request',room.slots.get(i).sealed)
    ensure()
    return exec(i,'node','/tmp/player.cjs','run',String(i),String(n),room.id,names[0],pin)
  })
  ensure()
  assert(Date.now()<room.expires&&replies.every(x=>valid(x,24)))
  room.computed=true
  for(let i=0;i<n;i++)room.slots.get(i).send(JSON.stringify({mascotResult:replies[i]}))
 }finally{await close()}
}
shutdown=close
return {ready,close,submit}
}
