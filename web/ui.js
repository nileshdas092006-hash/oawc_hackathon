import {link} from './local-link.js'
let transport
import {catalog,origins} from './catalog.js'
import {roles,check,rules,valid} from './schema.js'
const el=id=>document.getElementById(id)
const show=(id,on)=>el(id).hidden=!on
const policy=()=>rules({start:el('start').valueAsNumber,end:el('end').valueAsNumber})
import {init,halt,update} from './flow.js'
let worker,record,guard
const message=text=>el('status').textContent=text
function stop(){show('continuation',false);
 transport?.close();guard=null;if(!halt())return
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
     if(id==='extend')show('continuation',false)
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
 if(Number.isInteger(d.checkpointDay)){
  el('purpose').textContent=(d.checkpointDay?'Reconfirm Day '+d.checkpointDay+' for readiness checks. This does not publish the notice.':'Keep comparing the same private schedules. This does not approve a date.')+' Every desk must agree before access expires.'
  show('continuation',true)
  el('extend').focus()
  return
 }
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
   check(catalog(m.root,slot).origin===location.origin)
   el('title').textContent='Join '+roles[slot]+'?'
   el('lead').textContent='Check the destination before connecting. Declining sends no room request.'
   el('eyebrow').textContent=m.caseId+' / '+roles[slot]
   const {guideFor}=await import('./common.js')
   guideFor(m.caseId)
   show('contact',true)
   el('joinText').textContent='Allow '+origins[0]+' to verify this invitation, relay encrypted messages and serve the approved notice for this session. Each vote still needs your approval.\nParticipants\n'+origins.slice(1,m.n+1).join('\n')
   if(m.direct===true)el('joinText').textContent+='\n\nOnly join on the same trusted computer. After key approval, allow direct encrypted WebRTC connections to these desks. Local network details may be visible to those peers. No external discovery servers are used.'
   await new Promise((ok,no)=>{
     el('joinDesk').onclick=e=>{if(e.isTrusted)ok()}
     el('cancelDesk').onclick=e=>{if(e.isTrusted)no(Error('Declined'))}
   })
   show('contact',false)
   init(m,slot)
   for(const id of ['start','end'])el(id).value=m.policy[id]
   worker=new Worker('/party.js')
   worker.onerror=stop
   if(m.direct===true)transport=link(worker,slot,m.n,stop)
   worker.onmessage=e=>e.data.local?transport.handle(e.data):render(e.data)
   const {connectAgent}=await import('./agent.js')
   guard=await connectAgent(m,slot,worker)
   el('agent').textContent='Local agent ready · read-only'
   worker.postMessage({...data,action:'join'})
   document.addEventListener('freeze',stop)
   addEventListener('pagehide',stop)
   action('extend',()=>({action:'extend'}))
   el('leave').onclick=e=>{if(e.isTrusted)stop()}
   action('amend',()=>({action:'amend',policy:policy()}))
   action('endorse',()=>{check(el('verified').checked&&JSON.stringify(policy())===JSON.stringify(record.policy));return {action:'endorse'}})
   action('unlock',()=>({action:'unlock'}))
   action('prepare',()=>({action:'prepare',text:el('calendar').value,limit:el('limit').valueAsNumber}))
   action('test',()=>({action:'test',op:Number(el('patch').value)}))
   action('retry',()=>({action:'retry'}))
   for(const id of ['authorize','deny'])action(id,()=>({action:'release',yes:id==='authorize'}))
   action('compare',()=>({action:'compare'}))
   for(const id of ['yes','no'])action(id,()=>({action:'vote',yes:id==='yes'}))
 }catch(e){show('contact',false);console.error('Agent unavailable',e.name);stop()}
}
