// One AnonCreds issuer per running service. No credentials or private keys are cached on disk.
// Create a new offer, holder process, blinding secrets and proof for every desk every time.
import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
let processRef
const requests=new Map()
let sequence=0
function start(){
 const child=spawn('python3',['-u','private/anon.py','--issuer'],{
  env:{PATH:process.env.PATH,PYTHONNOUSERSITE:'1'},stdio:['pipe','pipe','ignore']
 })
 processRef=child
 function stop(){
  if(processRef!==child)return
  processRef=undefined
  child.kill()
  for(const {timer,reject} of requests.values()){clearTimeout(timer);reject(Error('Issuer unavailable'))}
  requests.clear()
 }
 child.once('error',stop)
 child.once('exit',stop)
 child.stdin.on('error',stop)
 createInterface({input:child.stdout}).on('line',line=>{
  if(processRef!==child)return
  try{
   const {id,result}=JSON.parse(line)
   const pending=requests.get(id)
   if(!pending)return stop()
   clearTimeout(pending.timer)
   requests.delete(id)
   if(result)pending.resolve(result)
   else pending.reject(Error('Admission rejected'))
  }catch{stop()}
 })
 return child
}
export function authorizeRoom(entries){
 if(requests.size>=16)throw Error('Issuer busy')
 const child=processRef||start(),id=++sequence
 return new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>{if(processRef===child)child.kill()},85000)
   requests.set(id,{resolve,reject,timer})
   child.stdin.write(JSON.stringify({id,entries})+'\n')
 })
}
start()
