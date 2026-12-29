import {allowComparison} from './site-actions.js'
import {Engine} from './runtime/engine.js'
import {schedule,peer,policy,facts,files,guide} from './profiles.mjs'
import {compareWindows,destination,presets,topic,scope,blocked,intent,plain} from './public.mjs'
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
 for(const id of ['question','key'])el(id).value=''
 for(const id of ['response','events','finding'])say(id,'')
 el('finding').hidden=true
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
for(const id of ['endpoint','model','key'])el(id).oninput=()=>{
 if(token){const value=el(id).value;clear();el(id).value=value;availability()}
}
el('use').onclick=()=>{
 const key=el('key').value.trim(), provider=el('provider').value
 try{
  const next=destination(provider,el('endpoint').value.trim(),el('model').value.trim())
  if(!/^[!-~]{1,512}$/.test(key)||key.startsWith('otk_v1_eu_')||
   (key.startsWith('otk_')&&next.base!==presets.otari[0])||
   (key.startsWith('sk-or-')&&next.base!==presets.openrouter[0])||
   (key.startsWith('sk-ant-')&&new URL(next.base).origin!=='https://api.anthropic.com')||
   (/^sk-(proj|svcacct)-/.test(key)&&new URL(next.base).origin!=='https://api.openai.com'))throw Error()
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
 const expected=files(remote?'policy':site)[dest.pathname.slice(1)]
 if(!Object.hasOwn(files(remote?'policy':site),dest.pathname.slice(1)))throw Error('Unknown resource')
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
 if(JSON.stringify(profile)!==JSON.stringify(expected))throw Error('Profile mismatch')
 if(remote&&dest.pathname==='/bank.network.json')turn.fetched=true
 // Standalone actions stay local. The peer contributes only its pinned network.
 if(remote&&dest.pathname==='/agent-manifest.json')delete profile.actions
 return Response.json(profile)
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
  if(names.includes('website_get_public_policy'))return remaining.length?invoke('website_get_public_policy'):reply(policy)
  const next=['website_get_public_case','maintainer','bank'].find(x=>remaining.includes(x))
  if(next)return invoke(next,next==='website_get_public_case'?{case_id:'DD-001'}:{request})
  if(!names.length)return reply(policy)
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
   // Ground relevant turns through the runtime's read-only actions before asking for prose.
   const coordinator=opts.tools.some(t=>t.function.name==='website_get_array_guide')
   const seen=name=>opts.messages.find(m=>m.role==='tool'&&m.name===name)
   if(coordinator&&turn.mode!=='guided'){
    if(['steps','cases','architecture'].includes(turn.intent)){
     if(!seen('website_get_array_guide'))return invoke('website_get_array_guide',{})
     if(!seen('website_get_array_guide').content.includes('DD-002'))throw Error('Missing guide')
     opts={...opts,tools:[]}
    }else if(turn.intent==='compare'){
     if(!seen('website_get_public_case'))return invoke('website_get_public_case')
     if(!seen('maintainer'))return invoke('maintainer',{request})
     if(!seen('bank'))return invoke('bank',{request})
     if(!turn.allowed||!turn.fetched)return reply('Policy consultation incomplete.')
     if(!seen('website_compare_schedule'))return invoke('website_compare_schedule')
     const receipt=JSON.parse(seen('website_compare_schedule').content)
     if(receipt.status!=='succeeded'||receipt.action!==location.origin+'/disclosure#compare_schedule')throw Error('Comparison failed')
     const evidence=receipt.result
     const expected=compareWindows(schedule.target,[schedule.ready])
     if(!Object.keys(expected).every(k=>expected[k]===evidence[k]))throw Error('Missing comparison')
     turn.check=true
     opts={...opts,tools:[]}
    }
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
    const props=name==='website_get_array_guide'?{}:name.startsWith('website_')?{case_id:{type:'string',enum:['DD-001']}}:{request:{type:'string',minLength:1,maxLength:420}}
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
async function run(mode,text){
 if(busy)return
 if(mode==='guided'){clear();say('availability','Guided Demo · No model or key. Ask agent uses local Nano unless you connect a provider.')}
 let question
 if(mode!=='guided'){
  try{question=topic(text);if(token&&token.length>10&&text.includes(token))throw Error()}
  catch{question=false}
  if(!question){
   say('events','Checked in this browser · No AI request')
   say('finding','');el('finding').hidden=true
   say('response',question===false?blocked:scope)
   return
  }
 }
 const turn={mode,question,intent:mode==='guided'?'guided':intent(question),calls:0,controller:new AbortController()}
 active=turn;lock(true)
 say('events','');say('response','Consulting the public network…');el('finding').hidden=true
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
  if(mode==='nano'&&await status()!=='available'){say('response','Nano is not ready. Your question stayed here. Try Guided comparison.');return}
  await engine.loadTop()
  const answer=await engine.run(question||text)
  if(typeof answer!=='string'||answer.length>4096)throw Error('Invalid result')
  if(active!==turn)return
  if(turn.asked&&!turn.fetched)say('response','Policy consultation did not complete. No comparison can be confirmed.')
  else{
   let result=plain(answer)
   if(main&&turn.intent==='cases'&&/dd[ -]?002/i.test(question)&&/custom/i.test(question)&&
    ![/DD-002/i,/vendor/i,/maintenance/i,/readiness/i,/custom/i,/32/,/3.{1,6}5/].every(re=>re.test(result))){
    result=caseReference(question)
    log('Showing public case facts')
   }
   if(main&&turn.intent==='steps'&&guide.steps.some((_,i)=>!result.split('\n').some(line=>line.trim().startsWith((i+1)+'.')||line.trim().startsWith((i+1)+')')))){
    result=workflow(question)
    log('Showing the verified workflow')
   }
   say('response',(turn.limited?'Model rate limit · Showing public reference facts only.\n\n':'')+result)
  }
  if(turn.check&&turn.fetched){
   const {target,earliest,gap}=compareWindows(schedule.target,[schedule.ready])
   say('finding',(gap?'Schedule conflict · Day '+target+' is '+gap+' days before vendor testing ends on day '+earliest+'.':'No timing conflict.')+' No date has been approved.')
   el('finding').hidden=false
  }
 }catch{if(active===turn)say('response',turn.limited?'Model rate limit. Try again later or use Guided Demo.':'The public check could not finish. Verify model availability or try the guided comparison. No decision was made.')}
 finally{if(active===turn){allowComparison(()=>false);active=null;lock(false)}}
}
el('chat').onsubmit=e=>{e.preventDefault();const q=el('question').value;if(q.trim())run(token?'cloud':'nano',q)}
el('guide').onclick=()=>run('guided','Compare the public requirements for day 45.')
addEventListener('pagehide',clear)
availability()
