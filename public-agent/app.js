import {Engine} from './runtime/engine.js'
import {router,peer,policy,facts,files} from './profiles.mjs'
const el=id=>document.getElementById(id)
const say=(id,t)=>el(id).textContent=t
const log=t=>{const li=document.createElement('li');li.textContent=t;el('events').append(li)}
const dialog=el('consent'), fetchWeb=window.fetch.bind(window)
let token='', busy=false, active, session
const options={expectedInputs:[{type:'text',languages:['en']}],expectedOutputs:[{type:'text',languages:['en']}]}
const status=async()=>self.LanguageModel?LanguageModel.availability(options):'unavailable'
async function availability(){
 const state=await status().catch(()=>'unavailable')
 if(token)return
 say('availability',({available:'Ready on this device. Model inference stays local.',downloadable:'Chrome can download Nano on this device. A large download is required.',downloading:'Chrome is downloading Nano.'})[state]||'Nano is unavailable in this browser. Try the guided comparison or choose Otari.')
 el('download').hidden=!['downloadable','downloading'].includes(state)
}
function lock(value){
 busy=value
 for(const id of ['ask','guide','download','use','key','question'])el(id).disabled=value
}
function clear(){
 active?.controller.abort()
 active=null
 if(dialog.open)dialog.close('decline')
 session?.destroy();session=null
 token=''
 for(const id of ['question','key'])el(id).value=''
 for(const id of ['response','events','finding'])say(id,'')
 el('finding').hidden=true
 say('mode','LOCAL · GEMINI NANO')
 lock(false)
}
el('reset').onclick=()=>{clear();availability()}
el('use').onclick=()=>{
 const key=el('key').value.trim()
 if(!key||key.startsWith('otk_v1_eu_')){say('availability','Enter a US Otari key, or clear to use local mode.');return}
 clear();token=key
 say('mode','CLOUD · OTARI')
 el('download').hidden=true
 say('availability','Otari enabled for new public messages only. Clear to disconnect.')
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
 if(dest.href===router+'/chat/completions'&&turn.mode==='cloud'&&token&&opts.method==='POST'){
  if(++turn.calls>12)throw Error('Call limit')
  return fetchWeb(dest,opts)
 }
 const remote=dest.origin===peer
 if((!remote&&dest.origin!==location.origin)||(remote&&!turn.allowed)||init.headers||(init.method||'GET')!=='GET')throw Error('Denied')
 const expected=files(remote?'policy':'guide')[dest.pathname.slice(1)]
 if(!expected)throw Error('Unknown resource')
 const response=await fetchWeb(dest,opts)
 if(!response.ok||JSON.stringify(await response.clone().json())!==JSON.stringify(expected))throw Error('Profile mismatch')
 if(remote&&dest.pathname==='/bank.network.json')turn.fetched=true
 return response
}
function permission(turn,info){
 if(active!==turn||turn.asked||info.kind!=='network'||info.peerOrigin!==new URL(peer).host)return 'decline'
 turn.asked=true
 say('destination',peer+'/bank')
 say('purpose','Read the public Bank A and Fund C requirements for DD-001. '+(turn.mode==='cloud'?'Otari will process these public requirements.':'No cloud inference.'))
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
const invoke=(name,args={})=>({content:'',toolCalls:[{id:crypto.randomUUID(),type:'function',function:{name,arguments:JSON.stringify(args)}}],finishReason:'tool_calls',usage:null})
const request='Explain the public DD-001 requirements.'
async function local(turn,{messages,tools}){
 const names=tools.map(t=>t.function.name)
 const seen=messages.filter(m=>m.role==='tool').map(m=>m.name)
 const remaining=names.filter(n=>!seen.includes(n)&&['bank','maintainer','website_get_public_case'].includes(n))
 if(turn.mode==='guided'){
  const next=['website_get_public_case','maintainer','bank'].find(x=>remaining.includes(x))
  if(next)return invoke(next,next==='website_get_public_case'?{}:{request})
  if(!names.length)return reply(policy)
  if(!seen.includes('website_get_public_case'))throw Error('Missing case')
  if(!names.includes('bank'))return reply(facts)
  const results=messages.filter(m=>m.role==='tool')
  turn.check=results.some(m=>m.name==='maintainer'&&m.content.includes(facts))&&results.some(m=>m.name==='bank'&&m.content.includes(policy))
  return reply(facts+(turn.check?' '+policy:' Partner comparison incomplete. No policy conclusion.'))
 }
 const responseConstraint={type:'object',properties:{action:{type:'string',enum:[...remaining,'answer']},answer:{type:'string'}},required:['action','answer'],additionalProperties:false}
 const model=await LanguageModel.create({...options,signal:turn.controller.signal})
 if(turn!==active){model.destroy();throw Error('Cancelled')}
 session=model
 try{
  const v=JSON.parse(await model.prompt('Select one available action or answer using only the public tool evidence. Never fabricate an agreement. '+JSON.stringify(messages),{responseConstraint,signal:turn.controller.signal}))
  if(v.action==='answer'&&typeof v.answer==='string')return reply(v.answer.slice(0,1800))
  if(!remaining.includes(v.action))throw Error('Unsupported request')
  return invoke(v.action,v.action==='website_get_public_case'?{}:{request})
 }finally{model.destroy();if(session===model)session=null}
}
class PublicEngine extends Engine{
 async _compile(...args){
  const result=await super._compile(...args)
  if(this.turn.mode!=='cloud')result.llm.chat=opts=>local(this.turn,opts)
  return result
 }
}
async function run(mode,text){
 if(busy)return
 if(mode==='guided')clear()
 const turn={mode,calls:0,controller:new AbortController()}
 active=turn;lock(true)
 say('events','');say('response','Consulting the public network…');el('finding').hidden=true
 say('mode',mode==='guided'?'GUIDED · NO MODEL':mode==='cloud'?'CLOUD · OTARI':'LOCAL · GEMINI NANO')
 const engine=new PublicEngine({originUrl:location.origin,byokKey:token,routerOverride:mode==='cloud'?router:''})
 engine.turn=turn
 engine.onConsent=info=>permission(turn,info)
 engine.onActionConfirm=()=>false
 engine.trace.addEventListener('event',({detail:d})=>{
  if(active!==turn||d.kind!=='agent'||d.phase!=='start')return
  const role=({coordinator:'Coordinator',maintainer:'Maintainer',org_policy:'Org Policy'})[d.agent]
  if(role)log(role+' · '+(d.agent==='org_policy'?'peer network loaded':'consulted'))
 })
 try{
  if(mode==='nano'&&await status()!=='available'){say('response','Nano is not ready. Your question stayed here. Try Guided comparison.');return}
  await engine.loadTop()
  const answer=await engine.run(text)
  if(active!==turn)return
  if(turn.asked&&!turn.fetched)say('response','Policy consultation did not complete. No comparison can be confirmed.')
  else say('response',(mode==='guided'?'':'AI explanation · verify against public facts\n')+answer)
  if(turn.check&&turn.fetched){
   say('finding','Schedule conflict · Day 45 is 15 days before vendor testing ends. Ask the parties to review the date. No date has been approved.')
   el('finding').hidden=false
  }
 }catch{if(active===turn)say('response','The public check could not finish. Verify model availability or try the guided comparison. No decision was made.')}
 finally{if(active===turn){active=null;lock(false)}}
}
el('chat').onsubmit=e=>{e.preventDefault();const q=el('question').value.trim();if(q)run(token?'cloud':'nano',q)}
el('guide').onclick=()=>run('guided','Compare the public requirements for day 45.')
addEventListener('pagehide',clear)
availability()
