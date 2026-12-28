import {Engine} from './runtime/engine.js'
import {install} from './site-actions.js'
import {check} from './schema.js'
import {catalog} from './catalog.js'
const commands={ 'Computing private intersection':['extend'],'Verifying private test evidence':['extend'], 'Case setup':['make'],
 'Review rules':['endorse','amend'],'Confirm key release':['unlock'],'Private assessment':['prepare'],
 'Confirm private input':['compare'],'Date review':['yes','no'],'Date agreed · release locked':['test'],
 'Review public advisory':['authorize','deny'],'Retry signed publication':['retry']}
export async function connectAgent(m,slot,worker){
 const profile=catalog(m.root,slot)
 check(profile.origin===location.origin)
 const network=await fetch(profile.manifest.networks[0].hocon,{credentials:'omit',redirect:'error',cache:'no-store'})
 check(network.ok&&await network.text()===JSON.stringify(profile.network))
 const engine=new Engine({originUrl:location.origin,byokKey:''})
 await engine.loadTop()
 check(JSON.stringify(engine.top.manifest)===JSON.stringify(profile.manifest)&&engine.actions.entries.size===1)
 const action=[...engine.actions.entries.values()][0]
 check(action.name==='get_room_step'&&action.availability==='local-only'&&action.effect==='read')
 let active=false,step,called,review
 install(async()=>{
   check(active&&!called);called=true
   const channel=new MessageChannel()
   const result=new Promise((resolve,reject)=>{
     const t=setTimeout(()=>reject(Error('Worker unavailable')),4000)
     channel.port1.onmessage=e=>{clearTimeout(t);resolve(e.data)}
   })
   worker.postMessage({action:'step'},[channel.port2])
   try{const reply=await result;check(reply.view===review);step=reply.step;check(Object.hasOwn(commands,step));return {step}}
   finally{channel.port1.close()}
 })
 // No model provider. Only this fixed, no-argument tool can be selected.
 engine.top.llm.chat=async({tools})=>{
   check(active)
   if(called)return {content:'Step checked',toolCalls:[],finishReason:'stop',usage:null}
   const name='website_get_room_step'
   check(tools.some(t=>t.function.name===name))
   return {content:'',toolCalls:[{id:crypto.randomUUID(),type:'function',function:{name,arguments:'{}'}}],finishReason:'tool_calls',usage:null}
 }
 return async (id,view)=>{
   check(Number.isSafeInteger(view)&&view>0&&!active);review=view
   active=true;called=false;step=null
   try{
     await engine.run('Check next step')
     check(called&&commands[step]?.includes(id))
     return step
   }finally{active=false}
 }
}
