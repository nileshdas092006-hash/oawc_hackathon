import {el,show,make,noticeView,guideFor} from './common.js'
import {origins} from './catalog.js'
import {roles} from './schema.js'
const steps=['Shared rules','Key contributions','Private schedules','Secure comparison','Date approval','Readiness checks','Publication approval','Result']
const phases={
 'Connecting local desks':[1,'Connecting local desks','Keep all desks on this computer open. Each desk checks its encrypted connections.'],
 'Waiting for participants':[0,'Waiting for everyone to join','Open each invitation once. Keep every desk open.'],
 'Review rules':[0,'Check the group and its rules','Compare codes before signing. A change sends new rules to everyone.','guidelines'],
 'Waiting for all rule signatures':[0,'Collecting signatures','Each desk must approve the same window.'],
 'Confirm key release':[1,'Unlock the agreed rules','Everyone signed the same rules. Each desk must now contribute.','keyPanel'],
 'Waiting for all key contributions':[1,'Waiting for contributions','The room needs a contribution from every desk.'],
 'Private assessment':[2,'When could you be ready?','Keep the example or enter your own schedule.','entry'],
 'Checking local rules':[2,'Checking your schedule','This check runs on your desk.'],
 'Confirm private input':[2,'Confirm your schedule','Review the dates before joining the comparison.','consent'],
 'Renewing membership':[3,'Renewing access','Waiting for every desk to confirm participation.'],
 'Verifying calendar proofs':[3,'Checking encrypted inputs','Each desk checks the other contributions.'],
 'Computing private intersection':[3,'Finding a common date','The desks compare availability without sharing full calendars.'],
 'Threshold BFV confirmation':[3,'Confirming the result','All desks contribute to the encrypted confirmation.'],
 'Date review':[4,'Review the proposed date','This is the first day the group found in common.','final'],
 'Waiting for final votes':[4,'Collecting date approvals','The date needs a signed yes from every desk.'],
 'Date agreed · release locked':[5,'Everyone agreed on day ','Each desk must now check its sample fix.','patchPanel'],
 'Verifying private test evidence':[5,'Checking readiness','Waiting for every desk to submit passing evidence.'],
 'Review public advisory':[6,'Review the public notice','Only approve wording you are ready to share publicly.','releasePanel'],
 'Waiting for release signatures':[6,'Collecting publication approvals','Every desk must sign the same notice.'],
 'Verifying publication':[6,'Checking publication','Verifying the signed notice against the public record.'],
 'Retry signed publication':[6,'Publication needs a retry','Resubmit the same signed notice.','retry'],
 Published:[7,'Disclosure complete','Every desk approved the date and the notice. This desk verified the published record.','result'],
 'Privacy hold':[3,'Privacy check stopped the comparison','The result did not meet the privacy requirements.','recover'],
 'No common day':[3,'No common date','Review your shared window together.','recover'],
 'Private condition unmet':[3,'A private condition blocked the vote','The individual condition remains private.','recover'],
 'Human review required':[4,'The date was declined','The group needs to reconsider its plan.','recover'],
 'Patch tests failed · release locked':[5,'Readiness check failed','Resolve the failed check before trying again.','recover'],
 'Release declined · locked':[6,'Publication declined','The group did not approve the notice.','recover']
}
const panels=new Set(Object.values(phases).map(x=>x[3]).filter(Boolean))
let exercise,n,deadline,timer,started,compared,last,phaseStart,done=false
const set=(id,v)=>el(id).textContent=v
const seconds=ms=>(ms/1000).toFixed(1)+' s'
export function init(m,slot){
 exercise=m.caseId;n=m.n;deadline=m.until
 const name=roles[slot]+' · '+m.caseId
 document.title=name+' · Array'
 set('role',roles[slot]);set('eyebrow',name+' / '+guideFor(m.caseId).name)
 set('title','Connecting your desk');set('lead','Keep this tab open.')
 set('localRole',roles[slot]+' · Only enter availability rules. Leave out system names and private notes.')
 const defaults=()=>{el('calendar').value='from day '+(slot+1)+'\nthrough day 85';el('limit').value=1}
 defaults();el('defaults').onclick=defaults
 set('roomCount',n+' desks')
 set('pairCount',n*(n-1)/2+' possible desk pairs')
 el('stations').className='ring'+n
 el('stations').replaceChildren(...roles.slice(0,n).map(x=>make('span',x,'node')))
 timer=setInterval(()=>{
  set('countdown',new Date(Math.max(0,deadline-Date.now())).toISOString().slice(14,19)+' left')
  if(phaseStart)set('duration',seconds(performance.now()-phaseStart))
 },1000)
}
export function halt(){
 clearInterval(timer);set('countdown','')
 if(done)return false
 for(const id of [...panels,'activity','busy','roster'])show(id,false)
 for(const id of ['preview','summary','day','members','code','agent'])set(id,'')
 el('limit').value='';el('calendar').value=''
 set('title','This room is closed');set('lead','No further approvals can be submitted here.')
 show('recover',true)
 return true
}
export function update(d){
 const state=d.status,now=performance.now()
 if(d.expires||d.renewed)deadline=d.renewed||d.expires
 if(state!==last){last=state;phaseStart=now;window.scrollTo(0,0)}
 const [step,title,lead,panel]=phases[state]||[6,'Publication on hold',state,'recover']
 for(const id of panels)show(id,id===panel)
 show('busy',!panel);show('activity',true)
 show('roster',state==='Review rules')
 set('title',title+(panel==='patchPanel'?d.day:''))
 set('lead',lead)
 set('error',d.invalid?'Check the format and keep at least five available days.':'')
 set('actionNote',panel==='recover'?'Release remains locked.':panel==='result'?'The public record excludes individual schedules.':!panel?'Continue on the other desks. Keep this window open.':'Your review is needed. The agent cannot approve for you.')
 set('progress',(step+1)+' / '+steps.length)
 el('timeline').replaceChildren(...steps.map((x,i)=>make('div',(i<step?'✓  ':'0'+(i+1)+'  ')+x,i<step?'mint':i===step?'active':'')))
 if(state==='Renewing membership')started??=now
 if(state==='Date review'){
  compared=now
  set('date',new Date(Date.UTC(2026,11,13+d.day)).toUTCString().slice(0,16)+' UTC')
 }
 if(d.preview)noticeView(JSON.parse(d.preview))
 if(d.summary)set('summary',d.summary.replaceAll('min ','From day ').replaceAll('max ','Through day ').replaceAll('skip ','Exclude day ')+' · '+d.count+' eligible days')
 if(state==='Published'&&d.url){
  el('reader').href='https://array-room-nd7f2.onrender.com/public.html#'+d.url.split('/').pop()
  done=true;clearInterval(timer);set('countdown','')
  show('performance',true)
  set('resultTitle',el('day').textContent+' · All '+n+' desks signed')
  set('metrics',n+' desks · '+n*(n-1)/2+' pairs · '+seconds(now-started))
  el('timings').replaceChildren(...[['Comparison',compared-started],['Review and release',now-compared],['Total',now-started]].map(([label,ms])=>{
    const row=make('div',label,'row');row.append(make('strong',seconds(ms)));return row
  }))
  finishNavigation(d.url,now)
  el('notice').replaceChildren(...Array.from(el('preview').childNodes,x=>x.cloneNode(true)))
 }
}

const roomRoot=origins[0]
// Local public bookmarks only. Never serialize a session, receipt or worker event.
const historyKey='array.published.v1'
const validCase=id=>typeof id==='string'&&/^[A-Z0-9][A-Z0-9-]{2,31}$/.test(id)
function bookmarks(){
 try{
  const list=JSON.parse(localStorage.getItem(historyKey)||'[]')
  return list.filter(x=>x&&typeof x.digest==='string'&&/^[a-f0-9]{64}$/.test(x.digest)&&validCase(x.caseId)&&
   Number.isInteger(x.day)&&x.day>=1&&x.day<=90&&Number.isSafeInteger(x.elapsed)&&x.elapsed>=0&&x.elapsed<=86400000)
   .slice(0,20).map(({digest,caseId,day,elapsed})=>({digest,caseId,day,elapsed}))
 }catch{return []}
}
function remember(digest,caseId,day,elapsed){
 const next=[{digest,caseId,day,elapsed},...bookmarks().filter(x=>x.digest!==digest)]
 try{localStorage.setItem(historyKey,JSON.stringify(next.slice(0,20)));return true}catch{return false}
}
function showRecords(){
 const list=bookmarks(),box=el('records')
 el('archiveTitle').textContent='Case History'
 el('archiveNote').textContent=list.length?'Public notices saved in this browser · Up to 20 recent results. Times include review and publication.':'No published notices saved here yet.'
 box.replaceChildren()
 for(const {digest,caseId,day,elapsed} of list){
  const row=make('div',undefined,'item')
  const view=make('a','Open notice ↗')
  view.href=roomRoot+'/public.html#'+digest
  view.target='_blank';view.rel='noopener noreferrer'
  row.append(make('span',caseId+' · Day '+day+' · '+(elapsed/1000).toFixed(1)+' s'),view)
  box.append(row)
 }
 el('archive').showModal()
}
function finishNavigation(url,now){
 const digest=url.split('/').pop(),day=Number(el('day').textContent.replace(/^Day /,''))
 const elapsed=Math.round(now-started)
 if(url!==roomRoot+'/bulletins/'+digest||!/^[a-f0-9]{64}$/.test(digest)||!validCase(exercise)||
   !Number.isInteger(day)||day<1||day>90||!Number.isSafeInteger(elapsed)||elapsed<0||elapsed>86400000)return
 const saved=remember(digest,exercise,day,elapsed)
 if(!saved)set('actionNote','Storage is unavailable. Open the public notice to bookmark this result.')
 const suffix='/'+digest+'/'+elapsed
 for(const [id,path] of [['home','home'],['newCase','setup'],['repeat','repeat/'+exercise+'/'+n]]){
  el(id).href=roomRoot+'/#'+path+suffix
  el(id).rel='noreferrer'
 }
 el('showHistory').onclick=showRecords
 el('showReview').onclick=()=>{
  set('archiveTitle','Review Workflow')
  set('archiveNote',exercise+' · Published on day '+day+' · '+n+' desks · '+seconds(elapsed)+' from comparison consent')
  const list=make('ol')
  for(const text of ['All desks signed the shared rules.','Each desk contributed its key share.','Participants confirmed their private schedules.','The encrypted comparison found a common date.','All desks approved day '+day+'.','Readiness checks passed.','All desks authorized publication.','This desk verified the public notice.'])list.append(make('li',text))
  el('records').replaceChildren(list)
  el('archive').showModal()
 }
}
if(!location.hash){
 const historyButton=make('button','Case History','compact')
 historyButton.onclick=showRecords
 el('workspace').append(historyButton)
}
