import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {compareWindows,destination,topic,presets} from './public.mjs'
import {peer} from './profiles.mjs'
import fs from 'node:fs'
for(const [requested,windows,gap] of [[45,[60],15],[80,[30,72],0],[9,[9],0],[18,[32,42],24]])assert.equal(compareWindows(requested,windows).gap,gap)
for(const invalid of [null,-1,3.2,'22',Infinity])assert.throws(()=>compareWindows(2,[invalid]))
for(const target of ['http://example.com','https://user@example.com','https://array-room-nd7f2.onrender.com','https://127.0.0.1','https://example.com/?secret'])assert.throws(()=>destination('custom',target,'abc'))
assert.throws(()=>topic('x'.repeat(421),true))
const host='https://array-guide-nd7f2-63l7.onrender.com'
const b=await chromium.launch({channel:'chrome',chromiumSandbox:true})
try{
for(const site of ['guide','policy']){
 const p=await b.newPage()
 const origin=site==='guide'?host:peer
 let sent=[],invalid=false
 await p.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url())
  if(url.origin===origin){
   const path='out/'+site+'/'+(url.pathname.slice(1)||'index.html')
   return route.fulfill({path,headers:url.pathname==='/'?{'Content-Security-Policy':JSON.parse(fs.readFileSync('render.yaml')).services[site==='guide'?1:0].headers[0].value}:{}})
  }
  sent.push({url:req.url(),body:req.postData(),auth:req.headers().authorization})
  const delta=invalid?{tool_calls:[{index:0,id:'x',type:'function',function:{name:'website_get_public_case',arguments:'{"extra":1}'}}]}:{content:'<img src=x> response'}
  const chunk={model:'test',choices:[{delta,finish_reason:invalid?'tool_calls':'stop'}]}
  return route.fulfill({headers:{'Access-Control-Allow-Origin':'*'},contentType:'text/event-stream',body:'data: '+JSON.stringify(chunk)+'\n\ndata: [DONE]\n\n'})
 })
 await p.goto(origin)
 for(const provider of ['openrouter','otari','custom']){
  const base=presets[provider][0]||'https://example.org/v1'
  await p.selectOption('#provider',provider)
  if(provider==='custom'){await p.fill('#endpoint',base);await p.fill('#model','test')}
  await p.fill('#question','prior question')
  await p.fill('#key','synthetic-test-value')
  await p.click('#use')
  assert.equal(await p.inputValue('#question'),'')
  assert.equal(await p.inputValue('#key'),'')
  await p.fill('#question','patch SECRET_EXERCISE_MARKER')
  await p.click('#ask')
  await p.waitForSelector('#ask:enabled')
  assert.equal(sent.length,1)
  const request=sent.pop()
  assert.equal(request.url,base+'/chat/completions')
  assert.ok(request.auth==='Bearer synthetic-test-value')
  assert.ok(!/SECRET_EXERCISE_MARKER|prior question|synthetic-test-value/.test(request.body))
  assert.match(await p.innerText('#response'),/<img src=x> response/)
  assert.equal(await p.locator('#response img').count(),0)
 }
 invalid=true
 await p.click('#ask');await p.waitForSelector('#ask:enabled')
 assert.match(await p.innerText('#response'),/could not finish/)
 await p.click('#reset')
 assert.equal(await p.innerText('#response'),'')
 console.log(site,'PASS · endpoint isolation, safe rendering, validation, reset')
 await p.close()
}
}finally{await b.close()}
