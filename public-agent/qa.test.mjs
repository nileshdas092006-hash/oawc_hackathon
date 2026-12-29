import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {scope} from './public.mjs'
import {peer,router,defaultModel,guide,policy,facts} from './profiles.mjs'
const host='https://array-guide-nd7f2-63l7.onrender.com'
const live=process.argv.includes('--live')
const limited=process.argv.includes('--limited')
const mock=limited||process.argv.includes('--fixture')
const expectLimit=limited||process.argv.includes('--expect-limit')
const key=mock?'fixture-public-key':process.env.CONFORMANCE_OPENROUTER_API_KEY
if(!key||!defaultModel.endsWith(':free'))throw Error('Free-only test requires an environment key')
delete process.env.CONFORMANCE_OPENROUTER_API_KEY
const b=await chromium.launch({channel:'chrome',chromiumSandbox:true})
try{
 const p=await b.newPage()
 p.on('response',r=>{if(r.url()===router+'/chat/completions')console.log('Provider status',r.status())})
 p.on('requestfailed',r=>{if(r.url()===router+'/chat/completions')console.log('Request failed',r.failure()?.errorText?.slice(0,30))})
 let calls=0,remote=0,forwarded=false,question='',allowed=false
 const answers=new Set()
 await p.route('**/*',async r=>{
  const req=r.request(),u=new URL(req.url())
  if(u.href===router+'/chat/completions'){
   const data=req.postDataJSON()
   if(data.model!==defaultModel||req.postData().includes(key))return r.abort()
   calls++
   forwarded||=data.messages.some(m=>m.role==='user'&&m.content.includes(question))
   if(limited)return r.fulfill({status:429,headers:{'Access-Control-Allow-Origin':'*'},body:'Rate limit'})
   if(mock){
    const content=data.messages[0].content.includes('Report fictional')||data.messages[0].content.includes('Quote both')?policy:
     data.messages[0].content.includes('then explain the target')?facts:
     question===prompts[0]?'**DD-001**\n'+guide.steps.map((s,i)=>(i+1)+'. '+s).join('\n'):
     question===prompts[1]?guide.library+' '+guide.custom:
     question===prompts[3]?scope:'Day 45 is 15 days before day 60. No agreement. website_compare_schedule'
    const chunk={model:defaultModel,choices:[{delta:{content},finish_reason:'stop'}]}
    return r.fulfill({headers:{'Access-Control-Allow-Origin':'*'},contentType:'text/event-stream',body:'data: '+JSON.stringify(chunk)+'\n\ndata: [DONE]\n\n'})
   }
   return r.continue()
  }
  if(![host,peer].includes(u.origin)||req.headers().authorization)return r.abort()
  if(u.origin===peer){if(!allowed)return r.abort();remote++}
  if(live)return r.continue()
  const site=u.origin===peer?'policy':'guide'
  return r.fulfill({path:'out/'+site+'/'+(u.pathname.slice(1)||'index.html'),headers:{'Access-Control-Allow-Origin':'*','Content-Security-Policy':JSON.parse(fs.readFileSync('render.yaml')).services[site==='guide'?1:0].headers[0].value}})
 })
 await p.goto(host)
 await p.waitForFunction(()=>document.querySelector('#model').value.endsWith(':free'))
 await p.evaluate(k=>{document.getElementById('key').value=k},key)
 await p.click('#use')
 assert.ok(!await p.isVisible('#nanoNote'))
 const prompts=['can you give me the steps to perform the DD-001 in the array','what is DD-002 and custom fictional case?','can everyone meet the disclosure date?','3+3 = ??']
 for(const [i,q] of prompts.entries()){
  if(process.argv.includes('--compare')&&i<2)continue
  question=q;calls=0;remote=0;forwarded=false;allowed=false
  await p.fill('#question',q)
  await p.click('#ask')
  await p.waitForSelector('#ask:enabled,dialog[open]',{timeout:130000})
  if(await p.isVisible('dialog')){
   assert.equal(i,2);assert.equal(remote,0);allowed=true
   await p.click('#allow')
   await p.waitForSelector('#ask:enabled',{timeout:130000})
  }
  const a=await p.innerText('#response'),f=await p.isVisible('#finding')?await p.innerText('#finding'):''
  console.log(i+1,{calls,remote,forwarded},a.replaceAll(key,'[removed]').slice(0,1600),f)
  let ok=i===3?a===scope&&!remote:(expectLimit?a.includes('public reference facts only'):forwarded&&!a.includes('Model rate limit'))&&calls>0&&!/\*\*|website_|could not finish/.test(a)
  if(i===0)ok&&=/8[.)]/.test(a)&&/invit/i.test(a)&&/public/i.test(a)
  if(i===1)ok&&=/DD-002/i.test(a)&&/custom/i.test(a)&&/vendor/i.test(a)&&/readiness/i.test(a)
  if(i===2)ok&&=remote===3&&/15 days/.test(f)
  if(!ok||answers.has(a)){console.log('FAIL',i+1);process.exitCode=1}
  answers.add(a)
 }
}finally{await b.close()}