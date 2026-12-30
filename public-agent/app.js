import {allowComparison} from './site-actions.js'
import {Engine} from './runtime/engine.js'
import {schedule,peer,policy,facts,files,guide} from './profiles.mjs'
import {compareWindows,destination,presets,SUGGESTIONS,scope,blocked,intent,plain} from './public.mjs'
import {inspectInput} from './guard.mjs'
import {verifyGroundedAnswer,extractStructuredReply} from './evidence.mjs'
import {verifyAgentPassport,detectProviderFromKey} from './passport.mjs'
import {validateData} from './runtime/actions.js'
const site=document.body.dataset.site, main=site==='guide'
if(!main){
 document.title='Array · Org Policy'
 document.querySelector('h1').textContent='What does each organization require?'
 document.querySelector('.hero p').textContent=policy
 document.querySelector('h2').textContent='Ask Org Policy'
 document.querySelector('aside small').textContent='ACTIVITY / 01 ROLE'
 document.querySelector('ol').textContent='Org Policy · ready'
}
const el=id=>document.getElementById(id)
function say(id,t){
 el(id).textContent=t
 if(id==='mode')el('nanoNote').hidden=t!=='On-Device Gemini Nano'
}
const log=t=>{const li=document.createElement('li');li.textContent=t;el('events').append(li)}
const dialog=el('consent'), fetchWeb=window.fetch.bind(window)
let route,token='', busy=false, active, session
const options={expectedInputs:[{type:'text',languages:['en']}],expectedOutputs:[{type:'text',languages:['en']}]}
const status=async()=>self.LanguageModel?LanguageModel.availability(options):'unavailable'
async function availability(){
 const state=await status().catch(()=>'unavailable')
 if(token||el('nanoNote').hidden)return
 say('availability',({available:'Ready on this device. Model inference stays local.',downloadable:'Chrome can download Nano on this device. A large download is required.',downloading:'Chrome is downloading Nano.'})[state]||'Nano is unavailable in this browser. Try the guided comparison or choose Live AI.')
 el('download').hidden=!['downloadable','downloading'].includes(state)
}
function lock(value){
 busy=value
 for(const id of ['ask','guide','download','use','key','question','model','provider','endpoint'])el(id).disabled=value
}
function clear(){
 active?.controller.abort()
 active=null
 allowComparison(()=>false)
 if(dialog.open)dialog.close('decline')
 session?.destroy();session=null
 token='';route=null
 for(const id of ['question','key'])if(el(id))el(id).value=''
 for(const id of ['response','events','finding','advisory','verifyBar'])if(el(id))say(id,'')
 for(const id of ['finding','advisory','verifyBar','citations','followups','cruseCard'])if(el(id))el(id).hidden=true
 if(el('guardBadge')){el('guardBadge').textContent='3-Tier Guard · Ready';el('guardBadge').className='pill-badge'}
 say('mode','On-Device Gemini Nano')
 lock(false)
}
el('reset').onclick=()=>{clear();availability()}
let selected
function select(){
 const provider=el('provider').value
 if(selected===provider)return
 selected=provider
 clear()
 el('custom').hidden=provider!=='custom'
 el('endpoint').value=''
 el('model').value=presets[provider][1]
 say('route',presets[provider][0]||'Use only a provider you trust with your key.')
 availability()
}
select()
el('provider').onchange=select
function syncProviderForKey(rawKey){
 const detected=detectProviderFromKey(rawKey)
 if(detected&&Object.hasOwn(presets,detected)&&el('provider').value!==detected&&el('provider').value!=='custom'){
  el('provider').value=detected
  selected=detected
  el('custom').hidden=true
  el('endpoint').value=''
  el('model').value=presets[detected][1]
  say('route',presets[detected][0])
 }
}
for(const id of ['endpoint','model','key'])el(id).oninput=()=>{
 if(token){const value=el(id).value;clear();el(id).value=value;availability()}
 if(id==='key')syncProviderForKey(el('key').value)
}
el('use').onclick=()=>{
 const key=el('key').value.trim()
 syncProviderForKey(key)
 const provider=el('provider').value
 try{
  const next=destination(provider,el('endpoint').value.trim(),el('model').value.trim())
  const isEuKey=key.startsWith('otk_v1_eu_')
  if(!/^[!-~]{1,512}$/.test(key)||
   (isEuKey&&next.base!==presets.otari_eu?.[0])||
   (!isEuKey&&key.startsWith('otk_')&&next.base!==presets.otari[0])||
   (key.startsWith('sk-or-')&&next.base!==presets.openrouter[0])||
   (key.startsWith('sk-ant-')&&new URL(next.base).origin!=='https://api.anthropic.com')||
   (/^sk-(proj|svcacct)-/.test(key)&&new URL(next.base).origin!=='https://api.openai.com')||
   (key.startsWith('gsk_')&&new URL(next.base).origin!=='https://api.groq.com')||
   (key.startsWith('AIza')&&new URL(next.base).origin!=='https://generativelanguage.googleapis.com'))throw Error()
  clear();token=key;route=next
  say('mode','Live AI (BYOK)')
  el('download').hidden=true
  say('availability','Connected for new public topics · '+next.base+' · '+next.model)
 }catch{clear();say('availability','Check the HTTPS provider, model and matching key. No connection made.')}
}
el('download').onclick=async()=>{
 lock(true)
 try{
  const model=await LanguageModel.create({...options,monitor:m=>m.addEventListener('downloadprogress',e=>say('availability','Downloading Nano '+Math.round(e.loaded*100)+'%'))})
  model.destroy();await availability()
 }catch{say('availability','Download unavailable. No cloud model was selected.')}
 finally{lock(false)}
}
// Restrict this public page to its expected discovery documents and one opt-in model endpoint.
window.fetch=async(url,init={})=>{
 const dest=new URL(url,location.href),turn=active
 if(!turn||dest.search||dest.hash||dest.username||dest.password)throw Error('Unapproved request')
 const opts={...init,credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.any([turn.controller.signal,AbortSignal.timeout(45000),...(init.signal?[init.signal]:[])])}
 if(turn.mode==='cloud'&&dest.href===route?.base+'/chat/completions'&&token&&opts.method==='POST'){
  if(++turn.calls>12||opts.headers.Authorization!=='Bearer '+token||opts.body.length>65536||opts.body.includes(token)&&token.length>12)throw Error('Call limit')
  const response=await fetchWeb(dest,opts)
  if(response.status===429)turn.limited=true
  if(!response.ok||!response.body)throw Error('Provider rejected request')
  let size=0
  return new Response(response.body.pipeThrough(new TransformStream({transform(chunk,controller){
   if((size+=chunk.length)>262144)throw Error('Response limit')
   controller.enqueue(chunk)
  }})),{headers:response.headers})
 }
 const remote=main&&dest.origin===peer
 if((!remote&&dest.origin!==location.origin)||(remote&&!turn.allowed)||init.headers||(init.method||'GET')!=='GET')throw Error('Denied')
 const resource=dest.pathname.slice(1)
 if(!/^(agent-manifest\.json|links\.json|[a-z0-9_-]+\.network\.json|\.well-known\/agent-passport\.json)$/.test(resource))throw Error('Unknown resource')
 const response=await fetchWeb(dest,opts)
 if(!response.ok||!response.body)throw Error('Missing profile')
 const reader=response.body.getReader(),bytes=new Uint8Array(32768)
 let n=0
 for(;;){
  const {value,done}=await reader.read()
  if(done)break
  if(n+value.length>bytes.length){await reader.cancel();throw Error('Size limit')}
  bytes.set(value,n);n+=value.length
 }
 const profile=JSON.parse(new TextDecoder().decode(bytes.subarray(0,n)))
 verifyDiscoveredProfile(resource,profile)
 if(remote&&resource==='agent-manifest.json'){
  turn.peerManifest=structuredClone(profile)
  delete profile.actions
 }
 if(remote&&resource.endsWith('.network.json')){
  turn.peerNetwork=profile
  turn.fetched=true
  try{
   const pRes=await fetchWeb(new URL('/.well-known/agent-passport.json',peer),{credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(10000)})
   if(pRes.ok){
    const passport=await pRes.json()
    const check=await verifyAgentPassport(passport,turn.peerManifest||null,turn.peerNetwork)
    if(!check.valid)throw Error('Peer passport failed: '+check.reason)
    turn.passport=check
    log('Org Policy · ES256 passport verified ('+check.fingerprint+')')
   }
  }catch(err){
   if(String(err?.message||'').startsWith('Peer passport failed'))throw err
  }
 }
 return Response.json(profile)
}
function verifyDiscoveredProfile(resource,profile){
 if(!profile||typeof profile!=='object'||Array.isArray(profile))throw Error('Invalid profile')
 if(resource==='agent-manifest.json'){
  if(!Array.isArray(profile.networks)||!profile.networks.length)throw Error('Invalid manifest')
  for(const n of profile.networks)if(!n||typeof n.name!=='string'||typeof n.front_man!=='string'||typeof n.hocon!=='string')throw Error('Invalid network entry')
 }else if(resource.endsWith('.network.json')){
  if(!Array.isArray(profile.tools)||!profile.tools.length)throw Error('Invalid network')
  for(const t of profile.tools){
   if(!t||typeof t.name!=='string')throw Error('Invalid tool')
   if(t.class||t.code)throw Error('Disallowed coded tool')
  }
 }
}
function permission(turn,info){
 if(active!==turn||turn.asked||info.kind!=='network'||info.peerOrigin!==new URL(peer).host)return 'decline'
 turn.asked=true
 say('destination',peer+'/bank')
 say('purpose','Read the public Bank A and Fund C requirements for DD-001. '+(turn.mode==='cloud'?route.base+' will process these public requirements.':'No cloud inference.'))
 dialog.returnValue='decline'
 return new Promise(resolve=>{
  el('allow').onclick=()=>dialog.close('allow')
  el('decline').onclick=()=>dialog.close('decline')
  dialog.onclose=()=>{
   turn.allowed=active===turn&&dialog.returnValue==='allow'
   if(active===turn)log(turn.allowed?'Permission granted for one consultation':'Org Policy consultation declined')
   resolve(turn.allowed?'allow':'decline')
  }
  dialog.showModal()
 })
}
const reply=content=>({content,toolCalls:[],finishReason:'stop',usage:null})
const invoke=(name,args={case_id:"DD-001"})=>({content:'',toolCalls:[{id:crypto.randomUUID(),type:'function',function:{name,arguments:JSON.stringify(args)}}],finishReason:'tool_calls',usage:null})
const request='Explain the public DD-001 requirements.'
async function local(turn,{messages,tools}){
 const names=tools.map(t=>t.function.name)
 const seen=messages.filter(m=>m.role==='tool').map(m=>m.name)
 const remaining=names.filter(n=>!seen.includes(n)&&['bank','maintainer','website_get_array_guide','website_get_public_case','website_get_public_policy'].includes(n))
 if(turn.mode==='guided'){
  if(names.includes('website_get_public_policy'))return !main&&remaining.length?invoke('website_get_public_policy'):reply(policy)
  const next=['website_get_public_case','maintainer','bank'].find(x=>remaining.includes(x))
  if(next)return invoke(next,next==='website_get_public_case'?{case_id:'DD-001'}:{request})
  if(!names.includes('website_get_public_case'))return reply(policy)
  if(!seen.includes('website_get_public_case'))throw Error('Missing case')
  if(!names.includes('bank'))return reply(facts)
  const results=messages.filter(m=>m.role==='tool')
  turn.check=results.some(m=>m.name==='maintainer'&&m.content.includes(facts))&&results.some(m=>m.name==='bank'&&m.content.includes(policy))
  return reply(facts+(turn.check?' '+policy:' Partner comparison incomplete. No policy conclusion.'))
 }
 const responseConstraint={type:'object',properties:{action:{type:'string',enum:[...remaining,'answer']},answer:{type:'string',maxLength:1800}},required:['action','answer'],additionalProperties:false}
 const model=await LanguageModel.create({...options,signal:turn.controller.signal})
 if(turn!==active){model.destroy();throw Error('Cancelled')}
 session=model
 try{
  const v=JSON.parse(await model.prompt('Select one available action or answer using only the public tool evidence. Never fabricate an agreement. '+JSON.stringify(messages),{responseConstraint,signal:turn.controller.signal}))
  validateData(responseConstraint,v)
  if(v.action==='answer'&&typeof v.answer==='string')return reply(v.answer.slice(0,1800))
  if(!remaining.includes(v.action))throw Error('Unsupported request')
  return invoke(v.action,v.action==='website_get_array_guide'?{}:v.action.startsWith('website_')?{case_id:'DD-001'}:{request})
 }finally{model.destroy();if(session===model)session=null}
}
class PublicEngine extends Engine{
 async _compile(...args){
  const result=await super._compile(...args)
  const chat=result.llm.chat.bind(result.llm),turn=this.turn
  result.llm.chat=async opts=>{
   if(active!==turn)throw Error('Expired')
   // In cloud BYOK mode the LLM drives Neuro SAN tool selection dynamically; safety checks enforce allowlisted read-only tools.
   const coordinator=opts.tools.some(t=>t.function.name==='website_get_array_guide')
   const seen=name=>opts.messages.find(m=>m.role==='tool'&&m.name===name)
   if(coordinator&&turn.mode==='nano'&&turn.intent==='compare'&&turn.allowed&&turn.fetched&&!seen('website_compare_schedule')){
    return invoke('website_compare_schedule')
   }
   let value
   if(!turn.limited){
    try{value=turn.mode==='cloud'?await chat(opts):await local(turn,opts)}
    catch(error){if(!turn.limited)throw error}
   }
   // Rate limits never switch providers. Only deterministic public references may be shown.
   if(turn.limited){
    if(!main)return local({...turn,mode:'guided'},opts)
    if(turn.intent==='compare'){
     if(!coordinator)return local({...turn,mode:'guided'},opts)
     if(!turn.check)throw Error('Missing comparison')
     return reply(facts+' '+policy)
    }
    if(turn.intent==='architecture')return reply(guide.architecture)
    if(turn.intent==='steps')return reply(workflow(turn.question))
    if(turn.intent==='cases')return reply(caseReference(turn.question))
    if(/DD-001|Log4Shell|CVE-2021-44228/i.test(turn.question))return reply(facts)
    throw Error('No matching reference')
   }
   if(active!==turn||typeof value.content!=='string'||value.content.length>4096||(token.length>10&&value.content.includes(token))||value.toolCalls.length>6)throw Error('Invalid reply')
   for(const call of value.toolCalls){
    const name=call.function.name
    if(!opts.tools.some(t=>t.function.name===name)||call.function.arguments.length>2048)throw Error('Unknown tool')
    const props=(name==='website_get_array_guide'||name==='website_get_runtime_facts')?{}:name.startsWith('website_')?{case_id:{type:'string',enum:['DD-001']}}:{request:{type:'string',minLength:1,maxLength:600}}
    validateData({type:'object',properties:props,required:Object.keys(props),additionalProperties:false},JSON.parse(call.function.arguments))
   }
   if(turn.intent!=='compare'&&turn.allowed&&turn.fetched&&opts.messages.some(m=>m.role==='tool'&&m.name==='bank')){
    if(turn.mode!=='guided')turn.check=true
    if(!opts.messages.some(m=>m.name==='website_compare_schedule')&&opts.tools.some(t=>t.function.name==='website_compare_schedule'))return invoke('website_compare_schedule')
   }
   return value
  }
  return result
 }
}
function caseReference(q){
 const items=[]
 if(/dd[ -]?001|log4/i.test(q))items.push(facts)
 if(/dd[ -]?002|library update/i.test(q))items.push(guide.library)
 if(/custom/i.test(q))items.push(guide.custom)
 return (items.length?items:[guide.library,guide.custom]).join('\n\n')
}
function workflow(q){
 const name=/dd[ -]?002|library update/i.test(q)?'DD-002 · Library update':/custom/i.test(q)?'Custom fictional case':/dd[ -]?001|log4/i.test(q)?'DD-001 · Log4Shell':'Array'
 return name+'\n'+guide.steps.map((step,i)=>(i+1)+'. '+step).join('\n')
}
function renderChips(containerId,items,isPrompt=false){
 const box=el(containerId);if(!box)return
 box.textContent=''
 if(!items?.length){box.hidden=true;return}
 for(const item of items){
  const b=document.createElement(isPrompt?'button':'span')
  if(isPrompt){
   b.type='button';b.className='chip-btn';b.textContent=item
   b.onclick=()=>{el('question').value=item;el('question').focus()}
  }else{
   b.className='cite-chip';b.textContent=item.label||'Verified source';b.title=item.quote||''
  }
  box.append(b)
 }
 box.hidden=false
}
function showVerify(status,text){
 const bar=el('verifyBar');if(!bar)return
 bar.textContent=text;bar.className='verify-bar'+(status==='partial'?' partial':'');bar.hidden=!text
}
async function run(mode,text){
 if(busy)return
 if(mode==='guided'){clear();say('availability','Guided Demo · No model or key. Ask agent uses local Nano unless you connect a provider.')}
 let question,advisories=[]
 if(mode!=='guided'){
  const check=inspectInput(text)
  const badge=el('guardBadge')
  if(!check.allowed||(token&&token.length>10&&text.includes(token))){
   if(badge){badge.textContent='Guard blocked ('+check.tier+') · '+check.ms+'ms';badge.className='pill-badge bad'}
   say('events','Blocked locally in '+check.ms+'ms · No AI request sent')
   say('finding','');el('finding').hidden=true;renderChips('citations',[]);renderChips('followups',SUGGESTIONS,true);showVerify('','')
   say('response',check.allowed?blocked:check.reason)
   return
  }
  question=check.text;advisories=check.advisories||[]
  if(badge){
   badge.textContent=advisories.length?'Guard advisory · '+check.ms+'ms':'3-Tier Guard · Clean ('+check.ms+'ms)'
   badge.className='pill-badge'+(advisories.length?' warn':'')
  }
  const adv=el('advisory')
  if(adv){
   if(advisories.length){adv.textContent='Heads up: '+advisories.map(a=>a.label).join(', ')+' detected. Avoid sharing personal or private desk data in this public chat.';adv.hidden=false}
   else adv.hidden=true
  }
 }
 const turn={mode,question,intent:mode==='guided'?'guided':intent(question),calls:0,controller:new AbortController()}
 active=turn;lock(true)
 say('events','');say('response','Consulting the public network…');el('finding').hidden=true;renderChips('citations',[]);renderChips('followups',[]);showVerify('','')
 say('mode',mode==='guided'?'GUIDED · NO MODEL':mode==='cloud'?'Live AI (BYOK)':'On-Device Gemini Nano')
 allowComparison(()=>active===turn&&turn.allowed&&turn.fetched)
 const engine=new PublicEngine({originUrl:location.origin,byokKey:token,routerOverride:route?.base||'',modelOverride:route?.model||''})
 engine.turn=turn
 engine.onConsent=info=>permission(turn,info)
 engine.onActionConfirm=()=>false
 engine.trace.addEventListener('event',({detail:d})=>{
  if(active!==turn||d.kind!=='agent'||d.phase!=='start')return
  const role=({coordinator:'Coordinator',maintainer:'Maintainer',org_policy:'Org Policy'})[d.agent]
  if(role)log(role+' · '+(main&&d.agent==='org_policy'?'peer network loaded':'consulted'))
 })
 try{
  if(mode==='nano'&&await status()!=='available'){say('response','Nano is not ready. Your question stayed here. Try Guided comparison or connect Live AI.');renderChips('followups',SUGGESTIONS,true);return}
  await engine.loadTop()
  const rawAnswer=await engine.run(question||text)
  if(typeof rawAnswer!=='string'||rawAnswer.length>4096)throw Error('Invalid result')
  if(active!==turn)return
  if(turn.asked&&!turn.fetched)say('response','Policy consultation did not complete. No comparison can be confirmed.')
  else{
   const structured=extractStructuredReply(rawAnswer)
   let result=plain(structured?structured.answer:rawAnswer)
   if(main&&turn.intent==='cases'&&/dd[ -]?002/i.test(question)&&/custom/i.test(question)&&
    ![/DD-002/i,/vendor/i,/maintenance/i,/readiness/i,/custom/i,/32/,/3.{1,6}5/].every(re=>re.test(result))){
    result=caseReference(question);log('Showing public case facts')
   }
   if(main&&turn.intent==='steps'&&guide.steps.some((_,i)=>!result.split('\n').some(line=>line.trim().startsWith((i+1)+'.')||line.trim().startsWith((i+1)+')')))){
    result=workflow(question);log('Showing the verified workflow')
   }
   if(main&&turn.intent==='runtime'&&mode==='guided')result=guide.runtime
   const checkIds=structured?.citations?.length?structured.citations:(turn.check&&turn.fetched?[{source_id:'DD-001.summary'},{source_id:'POLICY.bank_a'},{source_id:'POLICY.fund_c'},{source_id:'COMPARE.gap'}]:[])
   const verification=verifyGroundedAnswer(result,checkIds)
   if(verification.validCitations.length)renderChips('citations',verification.validCitations,false)
   if(structured?.route==='out_of_scope'){
    showVerify('verified','Outside Array scope · Suggested questions below')
    renderChips('followups',structured.suggested_followups.length?structured.suggested_followups:SUGGESTIONS,true)
   }else if(verification.status==='verified'){
    showVerify('verified','Verified against '+verification.validCitations.length+' public evidence source(s)')
   }else if(verification.status==='partial'){
    showVerify('partial','Partial verification · '+verification.warnings.join(' · '))
   }
   say('response',(turn.limited?'Model rate limit · Showing public reference facts only.\n\n':'')+result)
  }
  if(turn.check&&turn.fetched){
   const {target,earliest,gap}=compareWindows(schedule.target,[schedule.ready])
   say('finding',(gap?'Schedule conflict · Day '+target+' is '+gap+' days before vendor testing ends on day '+earliest+'.':'No timing conflict.')+' No date has been approved.')
   el('finding').hidden=false
   renderCruseComparison(target,earliest,gap,turn.passport||null)
  }else if(main&&['architecture','runtime','steps'].includes(turn.intent)){
   renderCruseBoundary()
  }
 }catch{if(active===turn){say('response',turn.limited?'Model rate limit. Try again later or use Guided Demo.':'The public check could not finish. Verify model availability or try the guided comparison. No decision was made.');renderChips('followups',SUGGESTIONS,true)}}
 finally{if(active===turn){allowComparison(()=>false);active=null;lock(false)}}
}
function renderCruseComparison(target,earliest,gap,passport){
 const box=el('cruseCard');if(!box)return
 box.textContent=''
 const title=document.createElement('small');title.className='eyebrow';title.textContent='CRUSE WIDGET · DD-001 PUBLIC SCHEDULE COMPARISON'
 const table=document.createElement('table');table.className='cruse-table'
 const thead=document.createElement('thead');const hr=document.createElement('tr')
 for(const col of ['Role','Public Requirement','Day','Status']){const th=document.createElement('th');th.textContent=col;hr.append(th)}
 thead.append(hr)
 const tbody=document.createElement('tbody')
 const rows=[
  ['Maintainer','Patch verification & target release','Day '+target,'Target'],
  ['Bank A','Security lead sign-off required','Private','Pending'],
  ['Fund C','Vendor testing through readiness','Day '+earliest,gap?'Conflict (+'+gap+'d)':'Aligned']
 ]
 for(const r of rows){const tr=document.createElement('tr');for(const cell of r){const td=document.createElement('td');td.textContent=cell;tr.append(td)};tbody.append(tr)}
 table.append(thead,tbody)
 box.append(title,table)
 if(passport?.valid){
  const badge=document.createElement('span');badge.className='pill-badge'
  badge.textContent='Peer ES256 Passport Verified · key '+passport.fingerprint+' · SHA-256 matched'
  box.append(badge)
 }
 box.hidden=false
}
function renderCruseBoundary(){
 const box=el('cruseCard');if(!box)return
 box.textContent=''
 const title=document.createElement('small');title.className='eyebrow';title.textContent='CRUSE WIDGET · ZERO-PRIVILEGE AI BOUNDARY'
 const grid=document.createElement('div');grid.className='cruse-grid'
 const items=[
  ['Pre-Flight Guard','3-tier regex, Luhn & Shannon entropy blocks secrets locally (<2ms, 0 network egress).'],
  ['Peer Consent','Cross-origin Org Policy consultation requires single-use user consent + ES256 passport check.'],
  ['Private Vault','Groth16 ZK, BFV & Z3 run on isolated COOP/COEP origins with zero LLM access.']
 ]
 for(const [heading,desc] of items){
  const card=document.createElement('div');card.className='mini-card'
  const s=document.createElement('strong');s.textContent=heading
  const p=document.createElement('p');p.className='muted';p.textContent=desc
  card.append(s,p);grid.append(card)
 }
 box.append(title,grid);box.hidden=false
}
el('chat').onsubmit=e=>{e.preventDefault();const q=el('question').value;if(q.trim())run(token?'cloud':'nano',q)}
el('guide').onclick=()=>run('guided','Compare the public requirements for day 45.')
if(el('testGuard'))el('testGuard').onclick=()=>{const sample='Can we share sk-or-v1-99887766554433221100 and lead@bank-a.example for DD-001?';el('question').value=sample;run('nano',sample)}
let lastSandboxJson=''
function clampDay(id,fallback){const n=parseInt(el(id)?.value,10);return Number.isSafeInteger(n)&&n>=1&&n<=90?n:fallback}
if(el('presetOverlap'))el('presetOverlap').onclick=()=>{if(el('bankMin'))el('bankMin').value=42;if(el('bankMax'))el('bankMax').value=65;if(el('fundMin'))el('fundMin').value=60;if(el('fundMax'))el('fundMax').value=75;el('runSandbox')?.click()}
if(el('presetConflict'))el('presetConflict').onclick=()=>{if(el('bankMin'))el('bankMin').value=42;if(el('bankMax'))el('bankMax').value=55;if(el('fundMin'))el('fundMin').value=60;if(el('fundMax'))el('fundMax').value=75;el('runSandbox')?.click()}
if(el('downloadReceipt'))el('downloadReceipt').onclick=()=>{
 if(!lastSandboxJson)return
 const blob=new Blob([lastSandboxJson],{type:'application/json'})
 const url=URL.createObjectURL(blob),a=document.createElement('a')
 a.href=url;a.download='array-dd001-signed-receipt.json';a.click()
 setTimeout(()=>URL.revokeObjectURL(url),1000)
}
if(el('runSandbox'))el('runSandbox').onclick=async()=>{
 const statusBadge=el('sandboxStatus'),out=el('sandboxReceipt'),dl=el('downloadReceipt')
 if(!statusBadge||!out)return
 const bMin=clampDay('bankMin',42),bMax=Math.max(bMin,clampDay('bankMax',65))
 const fMin=clampDay('fundMin',60),fMax=Math.max(fMin,clampDay('fundMax',75))
 statusBadge.textContent='Computing P-256 proofs…';statusBadge.className='pill-badge warn'
 try{
  const enc=s=>new TextEncoder().encode(s)
  const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')
  const bankWindow=[bMin,bMax],fundWindow=[fMin,fMax],targetDay=schedule.target
  const earliestCommon=Math.max(bankWindow[0],fundWindow[0])
  const latestCommon=Math.min(bankWindow[1],fundWindow[1])
  const overlap=earliestCommon<=latestCommon
  const bankSalt=hex(crypto.getRandomValues(new Uint8Array(12)))
  const fundSalt=hex(crypto.getRandomValues(new Uint8Array(12)))
  const bankCommit=hex(await crypto.subtle.digest('SHA-256',enc(JSON.stringify({desk:'Bank A',window:bankWindow,salt:bankSalt}))))
  const fundCommit=hex(await crypto.subtle.digest('SHA-256',enc(JSON.stringify({desk:'Fund C',window:fundWindow,salt:fundSalt}))))
  const keyAlg={name:'ECDSA',namedCurve:'P-256'}
  const bankKey=await crypto.subtle.generateKey(keyAlg,false,['sign','verify'])
  const fundKey=await crypto.subtle.generateKey(keyAlg,false,['sign','verify'])
  const statement={case_id:'DD-001',maintainer_target_day:targetDay,earliest_common_day:overlap?earliestCommon:null,overlap_exists:overlap,outcome:overlap?'COMMON_WINDOW_FOUND':'NO_COMMON_WINDOW_ESCALATE',bank_a_commitment_sha256:bankCommit,fund_c_commitment_sha256:fundCommit,raw_schedules_disclosed:false,verified_at:new Date().toISOString()}
  const payload=enc(JSON.stringify(statement))
  const bankSig=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},bankKey.privateKey,payload)
  const fundSig=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},fundKey.privateKey,payload)
  const bankOk=await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},bankKey.publicKey,bankSig,payload)
  const fundOk=await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},fundKey.publicKey,fundSig,payload)
  if(!bankOk||!fundOk)throw Error('Signature check failed')
  lastSandboxJson=JSON.stringify({...statement,signatures:{bank_a_es256:hex(bankSig).slice(0,32)+'…',fund_c_es256:hex(fundSig).slice(0,32)+'…',both_verified:true}},null,2)
  out.textContent=lastSandboxJson
  out.hidden=false
  if(dl)dl.hidden=false
  statusBadge.textContent=overlap?'Verified · Earliest Common Day '+earliestCommon+' (Raw Windows Hidden)':'Verified · No Common Window (Escalate to Rules Review)'
  statusBadge.className='pill-badge'+(overlap?'':' warn')
 }catch{
  statusBadge.textContent='WebCrypto unavailable';statusBadge.className='pill-badge bad'
 }
}
// Suggested prompt chips
for(const btn of document.querySelectorAll('[data-prompt]'))btn.onclick=()=>{el('question').value=btn.dataset.prompt;el('question').focus()}
// Single-URL 4-tab navigation shell
const tabs=[...document.querySelectorAll('[data-tab]')]
function switchTab(name){
 for(const t of tabs){const on=t.dataset.tab===name;t.classList.toggle('active',on);t.setAttribute('aria-selected',String(on))}
 for(const p of document.querySelectorAll('.tab-panel'))p.hidden=p.id!=='panel-'+name
 if(name==='inspector')loadInspector()
 if(name==='room')checkRoomHealth()
}
for(const t of tabs)t.onclick=()=>switchTab(t.dataset.tab)
for(const j of document.querySelectorAll('[data-jump]'))j.onclick=()=>switchTab(j.dataset.jump)
// Inspector: display live published OAWC manifest & verify ES256 passport without relaxing window.fetch
let inspectorLoaded=false
async function loadInspector(){
 if(inspectorLoaded)return
 const dump=el('manifestDump'),pBadge=el('passportBadge');if(!dump)return
 try{
  const res=await fetchWeb('/agent-manifest.json',{credentials:'omit',cache:'no-store'})
  if(!res.ok)throw Error('HTTP '+res.status)
  const manifest=await res.json()
  dump.textContent=JSON.stringify(manifest,null,2)
  inspectorLoaded=true
  if(pBadge){
   const netUrl=manifest.networks?.[0]?.hocon
   const [pRes,nRes]=await Promise.all([
    fetchWeb('/.well-known/agent-passport.json',{credentials:'omit',cache:'no-store'}),
    netUrl?fetchWeb(netUrl,{credentials:'omit',cache:'no-store'}):Promise.resolve(null)
   ])
   if(pRes.ok){
    const passport=await pRes.json()
    const netObj=nRes&&nRes.ok?await nRes.json():null
    const check=await verifyAgentPassport(passport,manifest,netObj)
    pBadge.textContent=check.valid?'ES256 Passport Verified · key '+check.fingerprint+' · SHA-256 matched':'ES256 Passport Failed · '+check.reason
    pBadge.className='pill-badge'+(check.valid?'':' bad')
   }
  }
 }catch{dump.textContent=JSON.stringify(files(site)['agent-manifest.json'],null,2)}
}
// Private Room Bridge: non-blocking health indicator (never dumps users onto a blind 502)
const launchBtn=el('launchRoom')
const roomUrl=(launchBtn?.dataset.room||launchBtn?.getAttribute('href')||'').replace(/\/$/,'')
if(launchBtn&&roomUrl)launchBtn.href=roomUrl+'/'
async function checkRoomHealth(){
 const badge=el('roomStatus'),hint=el('roomHint'),btn=el('recheckRoom');if(!badge)return
 const stamp=new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit',second:'2-digit'})
 badge.textContent='Checking…';badge.className='pill-badge warn'
 if(btn){btn.disabled=true;btn.textContent='Checking…'}
 if(!roomUrl){badge.textContent='Room link not configured';badge.className='pill-badge bad';if(btn){btn.disabled=false;btn.textContent='Recheck status'}return}
 try{
  const ctrl=new AbortController();const t=setTimeout(()=>ctrl.abort(),6000)
  await fetchWeb(new URL('/healthz',roomUrl).href,{mode:'no-cors',credentials:'omit',cache:'no-store',signal:ctrl.signal})
  clearTimeout(t)
  badge.textContent='Reachable · '+stamp;badge.className='pill-badge'
  if(hint)hint.textContent='Coordinator service responded at '+stamp+'. Use fictional data only.'
 }catch{
  badge.textContent='Unavailable / waking up · '+stamp;badge.className='pill-badge bad'
  if(hint)hint.textContent='Could not reach the free-tier room service at '+stamp+' (it may be sleeping or restarting). The public AI Coordinator remains 100% functional.'
 }finally{
  if(btn){btn.disabled=false;btn.textContent='Recheck status'}
 }
}
if(el('recheckRoom'))el('recheckRoom').onclick=checkRoomHealth
addEventListener('pagehide',clear)
availability()
