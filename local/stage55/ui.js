import {roles,check,rules,valid} from './schema.js'
const el=id=>document.getElementById(id)
const show=(id,on)=>el(id).hidden=!on
const policy=()=>rules({start:el('start').valueAsNumber,end:el('end').valueAsNumber})
import {init,halt,update} from './flow.js'
let worker,record,guard
const message=text=>el('status').textContent=text
function stop(){
 guard=null;if(!halt())return
 worker?.terminate()
 for(const id of ['patchPanel','releasePanel','retry','unlock','entry','consent','final','review','roster','guidelines'])show(id,false)
 el('calendar').value='';el('summary').textContent='';el('day').textContent=''
 message('Room stopped. Verify the roster and start a fresh session.')
}
let view=0,pending=false
function action(id,read){
 el(id).onclick=async e=>{
   if(!e.isTrusted||pending||!guard)return
   const reviewed=view
   pending=true
   try{
     el('error').textContent=''
     if(id==='endorse'&&(!el('verified').checked||JSON.stringify(policy())!==JSON.stringify(record.policy))){
       el('error').textContent='Confirm the room code and roster. Propose any changes before signing.'
       pending=false
       return
     }
     const request=read()
     const step=await guard(id,reviewed)
     check(guard&&view===reviewed&&JSON.stringify(request)===JSON.stringify(read()))
     el('agent').textContent='Local agent checked \u00b7 '+step
     worker.postMessage({...request,view:reviewed})
   }catch{
     pending=false
     if(guard)el('error').textContent='Review the current details and try again. No action was sent.'
   }
 }
}
function render(d){
 if(d.progress){
   if(d.view===view&&guard)el('actionNote').textContent=d.progress+' of '+d.total+' responses received. Waiting for the remaining desks.'
   return
 }
 view=d.view
 pending=false
 el('error').textContent=''
 if(d.stopped)return stop()
 update(d)
 if(d.renewed)el('expiry').textContent='Renewed until '+new Date(d.renewed).toLocaleTimeString()
 message(d.invalid?'Invalid policy. Enter at least five eligible days.':d.status)
 const review=d.status==='Review rules'
 show('review',review)
 for(const id of ['start','end'])el(id).disabled=!review
 if(review){
   el('expiry').textContent='Membership expires at '+new Date(d.expires).toLocaleTimeString()
   record=d;el('verified').checked=false
   el('code').textContent=d.code+'\nRule revision '+(d.epoch+1)
   el('members').textContent=d.members.map((m,i)=>roles[i]+'   '+m).join('\n')
   for(const id of ['start','end'])el(id).value=d.policy[id]
   show('roster',true)
 }
 if(d.url){el('publicLink').href=d.url;show('publicLink',true)}
 if(d.day)el('day').textContent='Day '+d.day
}
show('workspace',true)
if(!location.hash){el('title').textContent='Invitation required';el('lead').textContent='Use the link for your desk.';show('caseHelp',false);show('guidelines',false);message('Open the single-use invitation from the organizer.')}
else{
 try{
   const data=JSON.parse(atob(location.hash.slice(1)));history.replaceState(null,'','/')
   const {m,slot}=data;valid(m);check(roles[slot]&&slot<m.n)
   init(m,slot)
   for(const id of ['start','end'])el(id).value=m.policy[id]
   worker=new Worker('/party.js')
   worker.onerror=stop
   worker.onmessage=e=>render(e.data)
   const {connectAgent}=await import('./agent.js')
   guard=await connectAgent(m,slot,worker)
   el('agent').textContent='Local agent ready · read-only'
   worker.postMessage({...data,action:'join'})
   document.addEventListener('freeze',stop)
   addEventListener('pagehide',stop)
   action('amend',()=>({action:'amend',policy:policy()}))
   action('endorse',()=>{check(el('verified').checked&&JSON.stringify(policy())===JSON.stringify(record.policy));return {action:'endorse'}})
   action('unlock',()=>({action:'unlock'}))
   action('prepare',()=>({action:'prepare',text:el('calendar').value,limit:el('limit').valueAsNumber}))
   action('test',()=>({action:'test',op:Number(el('patch').value)}))
   action('retry',()=>({action:'retry'}))
   for(const id of ['authorize','deny'])action(id,()=>({action:'release',yes:id==='authorize'}))
   action('compare',()=>({action:'compare'}))
   for(const id of ['yes','no'])action(id,()=>({action:'vote',yes:id==='yes'}))
 }catch(e){console.error('Agent unavailable',e.name);stop()}
}
