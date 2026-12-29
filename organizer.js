import {connectAgent} from './agent.js'
import {roles,check,nonce,hash,rules,valid} from './schema.js'
const el=id=>document.getElementById(id)
const show=(id,on)=>el(id).hidden=!on
const policy=()=>rules({start:el('start').valueAsNumber,end:el('end').valueAsNumber})

const message=text=>el('status').textContent=text
import {catalog} from './catalog.js'
async function discover(i){
 const profile=catalog(location.origin,i)
 async function match(path,expected){
   const response=await fetch(profile.origin+path,{credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(30000)})
   check(response.ok&&response.headers.get('content-type')?.split(';')[0]==='application/json')
   // Compare only pinned public data. Never import peer-provided JavaScript or follow a URL from a manifest.
   check(await response.text()===JSON.stringify(expected))
 }
 await match('/agent-manifest.json',profile.manifest)
 await match('/'+profile.manifest.networks[0].name+'.network.json',profile.network)
 return profile.origin
}
function action(id,fn){
 el(id).onclick=async e=>{
   if(!e.isTrusted)return
   el(id).disabled=true
   try{await fn()}catch{for(const id of ['example','caseId','size','start','end'])el(id).disabled=false;message('Unable to verify the selected desks. Check the case, day range and connection.');el(id).disabled=false}
 }
}
// Only the organizer retains the public setup. Never persist invitations or key material.
function checkpoint(m){
 sessionStorage.setItem('desk55.setup',JSON.stringify({caseId:m.caseId,n:m.n,policy:m.policy}))
}
const destination=location.hash.slice(1)
if(destination)history.replaceState(null,'','/')
if(!destination){
 const saved=sessionStorage.getItem('desk55.setup')
 if(saved)try{
   const {caseId,n,policy:p}=JSON.parse(saved)
   valid({room:nonce(),n,caseId,policy:p,until:Date.now()+900000})
   el('size').value=n
   el('example').value=['DD-001','DD-002'].includes(caseId)?caseId:'custom'
   el('caseId').value=caseId;show('custom',el('example').value==='custom')
   el('start').value=p.start;el('end').value=p.end
   message('Setup restored. Create a fresh room and collect new approvals.')
 }catch{sessionStorage.removeItem('desk55.setup')}
}
import {guideFor,make} from './common.js'
const auto=false
show('landing',true)
document.body.classList.add('home')
el('tour').onclick=()=>show('walk',el('walk').hidden)
function begin(){
 document.body.classList.remove('home')
 show('landing',false)
 for(const id of ['workspace','create','guidelines','make','caseCard'])show(id,true)
 setup()
}
el('begin').onclick=begin
function setup(){
 const id=el('example').value,c=guideFor(id),n=Number(el('size').value)
 show('custom',id==='custom')
 el('caseName').textContent=c.name
 el('caseType').textContent=c.type
 el('more').href=el('caseHelp').href
 el('about').textContent=c.summary
 el('list').textContent=roles.slice(0,n).join('  ·  ')
 el('numbers').textContent=n+' desks  /  '+n*(n-1)/2+' pairs'
 el('estimate').textContent='Each extra desk adds encrypted exchanges. Start with three for the quickest walkthrough.'
 el('mode').textContent='Creating invitations allows two public profile checks at each selected origin. No schedules are sent.\n'+Array.from({length:n},(_,i)=>catalog(location.origin,i).origin).join('\n')
 el('make').textContent='Allow profile checks and create invitations →'
}
el('example').onchange=el('size').onchange=setup
let guard
 action('make',async()=>{
 guard??=await connectAgent({root:location.origin},-1,{postMessage(_,ports){ports[0].postMessage({step:'Case setup',view:1})}})
 await guard('make',1)
 const n=Number(el('size').value)
 const custom=el('caseId').value.trim().toUpperCase()
 if(el('example').value==='custom'&&(!/^[A-Z0-9][A-Z0-9-]{2,31}$/.test(custom)||['DD-001','DD-002'].includes(custom))){
  message('Choose a unique ID of 3–32 letters, digits or hyphens. Start with a letter or digit.')
  el('make').disabled=false;return
 }
 const m=valid({root:location.origin,direct:el("direct").checked,room:nonce(),caseId:el('example').value==='custom'?custom:el('example').value,n,policy:policy(),until:Date.now()+900000})
 for(const id of ['example','caseId','size','start','end'])el(id).disabled=true
 message('Checking every agent profile…')
 const origins=await Promise.all(Array.from({length:n},(_,i)=>discover(i)))
 message(n+' public agent profiles verified')
 const secrets=Array.from({length:n},nonce)
 const claims=await Promise.all(secrets.map(hash))
 const response=await fetch('/rooms',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:m.room,claims})})
 check(response.status===201)
 m.issuer=await response.json()
 checkpoint(m)
 show('create',false);show('guidelines',false);show('links',true)
 el('title').textContent=m.caseId+' · '+n+' members'
 el('eyebrow').textContent='02  /  Invitations'
 el('lead').textContent='Continue in each desk. Check the same room code together before signing.'
 el('inviteNote').textContent=auto?'Switch to the new Chrome windows. Each invitation works once.':'Open each desk once. Keep all desks open. Reloading a desk requires a new room.'
 secrets.forEach((secret,slot)=>{
   const label=document.createElement('label'),field=document.createElement('input')
   label.textContent=roles[slot]
   field.readOnly=true;field.value=origins[slot]+'/#'+btoa(JSON.stringify({m,slot,secret}))
   field.onclick=()=>field.select()
   field.type='password';field.autocomplete='off'
   label.append(field)
   const row=make('div',undefined,'item'),copy=make('button','Copy link','compact'),open=make('a','Open desk ↗')
   copy.onclick=async()=>{
    try{await navigator.clipboard.writeText(field.value);copy.textContent='Copied'}
    catch{field.type='text';field.select();copy.textContent='Copy selection';field.onblur=()=>field.type='password'}
   }
   open.href=field.value;open.target='_blank';open.rel='noopener noreferrer'
   row.append(label)
   if(!auto)row.append(copy,open)
   el('invitations').append(row)
 })
})

const roomRoot=location.origin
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
el('showArchive').onclick=showRecords
function resetSetup(open){
 el('invitations').replaceChildren()
 try{sessionStorage.removeItem('desk55.setup')}catch{}
 for(const id of ['example','caseId','size','start','end','direct']){
  const field=el(id)
  field.disabled=false
  if(field.tagName==='SELECT')field.selectedIndex=0
  else if(field.type==='checkbox')field.checked=false
  else field.value=field.defaultValue
 }
 el('make').disabled=false
 show('links',false);show('workspace',false);show('landing',true)
 document.body.classList.add('home')
 el('title').textContent='What would you like to test?'
 el('eyebrow').textContent='01 / Case setup'
 el('lead').textContent='Choose an exercise and the organizations that will decide together.'
 message('')
 setup()
 if(open)begin()
 window.scrollTo(0,0)
}
el('restart').onclick=()=>resetSetup(true)
el('exitSetup').onclick=()=>resetSetup(false)
addEventListener('pageshow',event=>{
 if(event.persisted&&!el('links').hidden)resetSetup(true)
})
// Fragment contains public metadata only. Verify the notice on this origin before indexing it.
async function arrive(){
 const match=/^(home|setup|repeat\/([A-Z0-9][A-Z0-9-]{2,31})\/([345]))(?:\/([a-f0-9]{64})\/([0-9]{1,8}))?$/.exec(destination)
 if(!match)return
 const [,path,caseId,count,digest,time]=match
 resetSetup(path!=='home')
 if(caseId){
  el('example').value=['DD-001','DD-002'].includes(caseId)?caseId:'custom'
  el('caseId').value=caseId
  el('size').value=count
  setup()
  message('New room required. Review the settings and create fresh invitations.')
 }
 if(!digest||Number(time)>86400000)return
 try{
  const res=await fetch('/bulletins/'+digest,{credentials:'omit',redirect:'error',signal:AbortSignal.timeout(8000)})
  if(!res.ok)return
  const notice=await res.json(),id=notice.exercise.split(' ')[0]
  if(notice.kind==='full'&&validCase(id)&&Number.isInteger(notice.day)&&notice.day>=1&&notice.day<=90)
   remember(digest,id,notice.day,Number(time))
 }catch{/* Navigation still works when the public archive is offline. */}
}
arrive()
