import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {compareWindows,destination,topic,presets,plain,scope} from './public.mjs'
import {peer} from './profiles.mjs'
import fs from 'node:fs'
for(const [requested,windows,gap] of [[45,[60],15],[80,[30,72],0],[9,[9],0],[18,[32,42],24]])assert.equal(compareWindows(requested,windows).gap,gap)
for(const invalid of [null,-1,3.2,'22',Infinity])assert.throws(()=>compareWindows(2,[invalid]))
for(const target of ['http://example.com','https://user@example.com','https://array-room-nd7f2.onrender.com','https://127.0.0.1','https://example.com/?secret'])assert.throws(()=>destination('custom',target,'abc'))
assert.throws(()=>topic('x'.repeat(601)))
for(const q of ['DD-001 sk-or-v1-1234567890abcdef','Array Bearer abcdefghij1234567890','Array name@example.org','Array https://example.org/#invite','Array room code: 223456','Array token=AbCdEfGhIjKlMnOpQrSt','Array secret: marker_1234567890','Array sk-proj-1234567890abcdef'])assert.throws(()=>topic(q),q)
assert.equal(topic('What is our policy?'),'What is our policy?')
assert.equal(topic('What about my deadline?'),'What about my deadline?')
assert.equal(topic('3+3 = ??'),'3+3 = ??')
assert.equal(plain('**DD-001** website_compare_schedule()'),'DD-001 public check')
const host='https://array-guide-nd7f2-63l7.onrender.com'
const b=await chromium.launch({channel:'chrome',chromiumSandbox:!process.env.PW_NO_SANDBOX})
try{
for(const site of ['guide','policy']){
 const p=await b.newPage()
 const pageErrors=[]
 p.on('pageerror',err=>pageErrors.push(err))
 const origin=site==='guide'?host:peer
 let sent=[],invalid=false
 await p.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url())
  if(url.origin===origin){
   const path='out/'+site+'/'+(url.pathname.slice(1)||'index.html')
   return route.fulfill({path,headers:url.pathname==='/'?{'Content-Security-Policy':JSON.parse(fs.readFileSync('render.yaml')).services[site==='guide'?1:0].headers[0].value}:{}})
  }
  if(url.pathname==='/healthz')return route.fulfill({status:200,body:'ok'})
  sent.push({url:req.url(),body:req.postData(),auth:req.headers().authorization})
  const delta=invalid?{tool_calls:[{index:0,id:'x',type:'function',function:{name:'website_get_public_case',arguments:'{"extra":1}'}}]}:{content:'<img src=x> response'}
  const chunk={model:'test',choices:[{delta,finish_reason:invalid?'tool_calls':'stop'}]}
  return route.fulfill({headers:{'Access-Control-Allow-Origin':'*'},contentType:'text/event-stream',body:'data: '+JSON.stringify(chunk)+'\n\ndata: [DONE]\n\n'})
 })
 await p.goto(origin)
 if(site==='guide'){
  await p.click('[data-tab="overview"]')
  assert.equal(await p.isVisible('#panel-overview'),true)
  await p.click('[data-tab="room"]')
  assert.equal(await p.isVisible('#launchRoom'),true)
  assert.equal(await p.isVisible('#recheckRoom'),true)
  assert.equal(await p.isVisible('#runSandbox'),true)
  await p.click('#runSandbox')
  await p.waitForSelector('#sandboxReceipt:not([hidden])')
  const receipt=JSON.parse(await p.innerText('#sandboxReceipt'))
  assert.equal(receipt.earliest_common_day,60)
  assert.equal(receipt.raw_schedules_disclosed,false)
  assert.equal(receipt.signatures.both_verified,true)
  await p.click('#presetConflict')
  await p.waitForFunction(()=>JSON.parse(document.getElementById('sandboxReceipt').innerText).overlap_exists===false)
  const conflictReceipt=JSON.parse(await p.innerText('#sandboxReceipt'))
  assert.equal(conflictReceipt.outcome,'NO_COMMON_WINDOW_ESCALATE')
  const roomHref=await p.getAttribute('#launchRoom','href')
  assert.ok(roomHref&&roomHref.startsWith('https://')&&roomHref.includes('array-room-nd7f2'))
  await p.click('[data-tab="inspector"]')
  assert.equal(await p.isVisible('#panel-inspector'),true)
  await p.waitForFunction(()=>/ES256 Passport Verified/.test(document.getElementById('passportBadge').innerText))
  await p.click('[data-tab="coordinator"]')
  assert.equal(await p.isVisible('#ask'),true)
  await p.click('#testGuard')
  assert.match(await p.innerText('#guardBadge'),/Guard blocked/)
  assert.equal(sent.length,0)
  // Auto-provider detection: typing sk-or- while Otari is selected switches to OpenRouter without manual dropdown change
  await p.selectOption('#provider','otari')
  await p.fill('#key','sk-or-v1-autotest1234567890')
  assert.equal(await p.inputValue('#provider'),'openrouter')
  await p.click('#reset')
 }
 for(const provider of ['otari_eu','otari','openrouter','openai','custom']){
  const base=presets[provider][0]||'https://example.org/v1'
  const synthKey=provider==='otari_eu'?'otk_v1_eu_synthetic_test_value':'synthetic-test-value'
  await p.selectOption('#provider',provider)
  if(provider==='custom'){await p.fill('#endpoint',base);await p.fill('#model','test')}
  await p.fill('#question','prior question')
  await p.fill('#key',synthKey)
  await p.click('#use')
  assert.equal(await p.inputValue('#question'),'')
  assert.equal(await p.inputValue('#key'),'')
  assert.equal(await p.isVisible('#nanoNote'),false)
  for(const q of ['patch sk-or-v1-1234567890abcdef','Array name@example.org']){
   await p.fill('#question',q);await p.click('#ask');await p.waitForSelector('#ask:enabled')
   assert.equal(sent.length,0)
  }
  await p.fill('#question','How is the patch verified?')
  await p.click('#ask')
  await p.waitForSelector('#ask:enabled')
  assert.equal(sent.length,1)
  const request=sent.pop()
  assert.ok(request.body.includes('How is the patch verified?'))
  assert.equal(request.url,base+'/chat/completions')
  assert.ok(request.auth==='Bearer '+synthKey)
  assert.ok(!/sk-or-v1-1234567890abcdef|prior question|synthetic-test-value|otk_v1_eu_synthetic_test_value/.test(request.body))
  assert.match(await p.innerText('#response'),/<img src=x> response/)
  assert.equal(await p.locator('#response img').count(),0)
 }
 invalid=true
 await p.click('#ask');await p.waitForSelector('#ask:enabled')
 assert.match(await p.innerText('#response'),/could not finish/)
 await p.click('#reset');assert.equal(await p.isVisible('#nanoNote'),true)
 assert.equal(await p.innerText('#response'),'')
 assert.equal(pageErrors.length,0,'Unexpected page errors: '+pageErrors.map(e=>e.message).join('; '))
 console.log(site,'PASS · endpoint isolation, safe rendering, validation, reset, zero pageerrors')
 await p.close()
}
}finally{await b.close()}
