async function nativeChrome(chromium,args){
 const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'desk-lifecycle-'))
 const child=require('node:child_process').spawn(process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',
   ['--headless=new','--remote-debugging-port=0','--remote-debugging-address=127.0.0.1','--user-data-dir='+profile,'--disable-extensions','--disable-component-extensions-with-background-pages','--disable-background-networking','--no-first-run','--no-default-browser-check',...args,'about:blank'],{windowsHide:true,stdio:'ignore'})
 const exited=new Promise(resolve=>child.once('exit',resolve))
 const cleanup=async()=>{
   if(child.exitCode===null)child.kill()
   await exited
   if(path.dirname(profile)===path.resolve(os.tmpdir())&&/^desk-lifecycle-[a-zA-Z0-9]+$/.test(path.basename(profile)))fs.rmSync(profile,{recursive:true,force:true,maxRetries:5})
 }
 try{
   const file=path.join(profile,'DevToolsActivePort')
   for(let i=0;i<150&&!fs.existsSync(file);i++)await new Promise(r=>setTimeout(r,100))
   const [port,ws]=fs.readFileSync(file,'utf8').trim().split(/\r?\n/)
   const b=await chromium.connectOverCDP('ws://127.0.0.1:'+port+ws,{noDefaults:true})
   const close=b.close.bind(b)
   b.close=async()=>{try{await close()}finally{await cleanup()}}
   return b
 }catch(e){await cleanup();throw e}
}
const {chromium}=require('playwright'),{spawn}=require('node:child_process'),assert=require('node:assert/strict')
const [origin,...origins]=["https://array-room-nd7f2.onrender.com","https://array-disclosure-nd7f2.onrender.com","https://array-bank-a-nd7f2.onrender.com","https://array-fund-c-nd7f2.onrender.com","https://array-bank-b-nd7f2.onrender.com","https://array-fund-d-nd7f2.onrender.com"]
const fs=require('fs'),dir='work/stage55/live-results/'
fs.mkdirSync(dir,{recursive:true})
let pin
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
async function test(size){
 const veto=size==='veto',negative=size==='disconnect'||size==='conflict',n=/^(?:discover)?[345]$/.test(size)?Number(size.slice(-1)):3
 const live=size==='3'&&process.env.SHOW_LIBRARY==='1'
 const browsers=[],bad=[],discovered=[]
 let step=0,bytes=0
 async function shot(p,title,delay=0){
  if(live)await p.bringToFront()
  const file=size+'-'+(++step)+'.jpg'
  await p.screenshot({path:dir+file,fullPage:true,quality:80})
  fs.appendFileSync(dir+'events.jsonl',JSON.stringify({size,title,file})+'\n')
  if(live)await sleep(delay)
 }
 try{
   async function open(link,i){
     const args=[]
     const b=size==='freeze'&&i===n-1?await nativeChrome(chromium,args):await chromium.launch({channel:'chrome',headless:!live,args})
     browsers.push(b)
     const page=size==='freeze'&&i===n-1?b.contexts()[0].pages()[0]:await (await b.newContext()).newPage()
     await require('./asset-cache.cjs')(page.context(),origins);page.setDefaultTimeout(440000);page.on('response',r=>{if(r.status()>=400)console.log('response',i,r.status(),new URL(r.url()).pathname.slice(0,34))});page.on('websocket',ws=>{if(ws.url()!==origin.replace('https:','wss:')+'/join')bad.push('socket');ws.on('framereceived',r=>{bytes+=r.payload.length;if(typeof r.payload==='string'){const j=JSON.parse(r.payload);const t=(j.renewed||j.credential)?.issued;if(t)console.log('credential age ms',i,Date.now()-t)}})})
     page.on('console',m=>{if(i===0&&/^Timing [A-Za-z]+ [0-9]+$/.test(m.text()))console.log(n,m.text())})
     page.on('request',r=>{if(i===-1&&r.method()==='GET'&&origins.slice(0,n).includes(new URL(r.url()).origin)&&/^\/(agent-manifest|(?:bank|fund|disclosure)\.network)\.json$/.test(new URL(r.url()).pathname)){discovered.push(r.url());return}
     if(!r.url().startsWith(origin+'/bulletins')&&!r.url().startsWith(new URL(link).origin+'/')&&!r.url().startsWith('blob:'))bad.push('network')})
     page.on('console',m=>{if(m.type()==='error')console.log('browser error',i,m.text().replace(/[A-Za-z0-9+/]{30,}/g,'...').slice(0,310))})
     page.on('console',m=>{if(m.type()==='warning')console.log('warning',m.text().slice(0,90))})
     page.on('pageerror',e=>console.log('error',i,e.message.slice(0,110)))
     if(size==='config'&&i===0)await page.route('**/agent-manifest.json',async route=>{
       const {catalog}=await import('../array-render/web/catalog.js')
       const {manifest}=catalog(origin,i)
       manifest.actions.agentTools.push('authorize_release')
       await route.fulfill({json:manifest})
     })
     await page.goto(link,{waitUntil:'domcontentloaded',timeout:120000})
     if(i>=0){
       await page.waitForSelector('#joinDesk',{timeout:40000})
       assert((await page.innerText('#joinText')).includes('WebRTC'))
       await page.click('#joinDesk')
     }
     return page
   }
   const host=await open(origin,-1)
   if(live)await sleep(2000)
   await host.click('#begin',{timeout:90000})
   await host.selectOption('#size',String(n))
   await host.selectOption('#example','DD-002');await host.check('#direct');assert((await host.innerText('#mode')).includes(origins[n-1]))
   if(size==='3')await shot(host,'Select Library update and three desks',2800)
   const guide=await host.context().newPage()
   const link=await host.locator('#caseHelp').evaluate(a=>a.href)
   assert.equal(link,origin+'/guide.html#DD-002')
   await guide.goto(link,{waitUntil:'domcontentloaded',timeout:75000})
   await guide.waitForSelector('#question')
   assert.equal(await guide.isVisible('#reference'),false)
   assert.match(await guide.innerText('#question'),/library update/i)
   if(size==='3')await shot(guide,'Read the fictional case',5000)
   await guide.close()
   if(size==='wrongProfile'){
     let rooms=0
     host.on('request',r=>{if(r.method()==='POST'&&new URL(r.url()).pathname==='/rooms')rooms++})
     await host.route('**/fund.network.json',r=>r.fulfill({headers:{'Access-Control-Allow-Origin':origin},json:{tools:[]}}))
     await host.click('#make')
     await host.waitForSelector('#status:text("Unable to verify")',{timeout:50000})
     assert.equal(rooms,0)
     assert.equal(await host.locator('#invitations input').count(),0)
     await shot(host,'No room created');console.log('Altered peer profile prevented invitation creation')
     return
   }
   await host.click('#make')
   await host.waitForSelector('#invitations input',{timeout:50000})
   const links=await host.locator('#invitations input').evaluateAll(nodes=>nodes.map(x=>x.value))
   assert.equal(links.length,n);assert.deepEqual(links.map(x=>new URL(x).origin),origins.slice(0,n))
   assert.equal(new Set(discovered).size,n*2)
   assert.equal(discovered.length,n*2)
   assert.deepEqual(bad,[])
   console.log('Verified manifest and network count',n*2)
   assert.equal(new Set([origin,...links.map(x=>new URL(x).origin)]).size,n+1)
   const wrong=await host.context().newPage()
   await wrong.goto(new URL(links[1]).origin+'/' + new URL(links[0]).hash,{waitUntil:'domcontentloaded',timeout:75000})
   await wrong.waitForSelector('#status:text("Room stopped")',{timeout:45000})
   await wrong.close()
   const pages=[]; 
   if(size==='config'){
     const p=await open(links[0],0)
     await p.waitForSelector('#status:text("Room stopped")',{timeout:45000})
     assert(await p.isHidden('#releasePanel'))
     await shot(p,'Agent configuration rejected');console.log('Agent configuration failed closed');return
   }
   pages.push(...await Promise.all(links.map((u,i)=>open(u,i))))
   const all=fn=>Promise.all(pages.map(fn))
   const wait=async state=>{ 
     console.log('Awaiting',state)
     await all(async(p,i)=>{
       await p.waitForFunction(s=>{const v=document.querySelector('#status').textContent;return v===s||/stopped|Invalid policy|Privacy hold|Patch tests failed|Retry signed publication/.test(v)},state)
       assert.equal(await p.innerText('#status'),state,'role '+i+' '+await p.innerText('#status'))
     })
     console.log(n,state,new Date().toISOString())
     if(size==='3'||/hold|unmet|No common|Human review|failed|declined|Embargo|Published/.test(state)){
      if(/hold|unmet|No common|Human review|failed|declined|Embargo/.test(state))await all(async p=>assert(await p.isHidden('#publicLink')))
      await shot(pages[0],state,3500)
     }
   }

   async function renew(patch){
    if(n<4)return
    await all(async p=>{
     await p.waitForFunction(()=>!document.querySelector('#continuation').hidden||document.querySelector('#status').textContent.includes('Room stopped'),null,{timeout:216000});assert(await p.isVisible('#extend'))
     const prior=await p.innerText('#expiry')
     assert.match(await p.innerText('#purpose'),patch?/Reconfirm Day/:/same private schedules/)
     await p.click('#extend')
     await p.waitForFunction(x=>document.querySelector('#expiry').textContent!==x,prior,{timeout:75000})
     assert(await p.isHidden('#continuation'))
    })
    console.log('Checkpoint renewed',patch?'readiness':'calendar',new Date().toISOString())
   }
   await wait('Review rules')
   if(size==='freeze'){
     const session=await pages.at(-1).context().newCDPSession(pages.at(-1))
     const frozen=pages.at(-1)
     await frozen.evaluate(()=>document.addEventListener('freeze',()=>{window.sawFreeze=true},{once:true}))
     
     const {windowId}=await session.send('Browser.getWindowForTarget')
     await session.send('Browser.setWindowBounds',{windowId,bounds:{windowState:'minimized'}})
     await frozen.waitForFunction(()=>document.hidden,null,{polling:100,timeout:5000})
     await session.send('Page.setWebLifecycleState',{state:'frozen'})
     try{
       await new Promise(done=>setTimeout(done,1500))
     }finally{await session.send('Page.setWebLifecycleState',{state:'active'})}
     assert.equal(await frozen.evaluate(()=>window.sawFreeze),true)
     for(const p of pages){
       await p.waitForSelector('#status:text("Room stopped")',{timeout:50000})
       assert(await p.isHidden('#releasePanel'))
     }
     await shot(pages[0],'Suspended session stopped');console.log('Frozen room stopped and could not resume approvals');return
   }
   if(size==='restore'){
     await host.reload({waitUntil:'domcontentloaded',timeout:75000})
     await host.click('#begin')
     assert.equal(await host.inputValue('#size'),String(n))
     assert.equal(await host.locator('#invitations input').count(),0)
     await shot(host,'Restored setup before fresh invitations')
     await host.click('#make')
     await host.waitForSelector('#invitations input')
     assert.notEqual(await host.locator('#invitations input').first().inputValue(),links[0])
     console.log('Fresh setup and new invitations verified')
     return
   }
   for(const [i,p] of pages.entries()){
     assert(await p.isHidden('#publicLink'))
   }
   const duplicate=await host.context().newPage()
   await duplicate.goto(links[0],{waitUntil:'domcontentloaded',timeout:75000});await duplicate.click('#joinDesk',{timeout:30000});await duplicate.waitForSelector('#status:text("Room stopped")',{timeout:50000});await duplicate.close()
   assert.equal(new Set(await all(p=>p.innerText('#code'))).size,1)
   await all(async p=>assert.match(await p.innerText('#agent'),/Local agent ready/))
   await pages[1].fill('#end','85');await pages[1].click('#amend')
   await all(p=>p.waitForSelector('#code:text("revision 2")',{timeout:75000}))
   assert.match(await pages[1].innerText('#agent'),/checked/)
   if(size==='agent'||size.startsWith('discover')){console.log('Runtime and signed discovery passed',n);return}
   if(negative){
     if(size==='disconnect')await pages[2].close()
     else{
       await pages[0].check('#verified')
       await pages[0].click('#endorse')
       await pages[0].waitForSelector('#status:text("Waiting for all rule signatures")')
       await pages[1].fill('#end','80')
       await pages[1].click('#amend')
     }
     for(const p of pages.filter(p=>!p.isClosed())){
       await p.waitForSelector('#status:text("Room stopped")',{timeout:75000})
       assert(await p.isHidden('#final'))
     }
     assert.deepEqual(bad,[])
     await shot(pages[0],'Room stopped before key release');console.log(size,'stopped before key release')
     return
   }
   assert.equal(new Set(await all(p=>p.innerText('#code'))).size,1)
   if(size==='3')await shot(pages[1],'Bank A changes the deadline to Day 85. Check revision 2 on every desk.',3500)
   for(const p of pages)await p.check('#verified')
   for(const p of pages.slice(1))await p.click('#endorse')
   await pages[1].waitForSelector('#actionNote:text("'+(n-1)+' of '+n+' responses")',{timeout:30000});console.log('Verified live response counter',n)
   assert(await pages[0].isHidden('#entry'))
   await pages[0].click('#endorse');await wait('Confirm key release')
   for(const p of pages.slice(1))await p.click('#unlock')
   assert(await pages[0].isHidden('#entry'))
   await pages[0].click('#unlock');await wait('Private assessment')
   if(size==='embargo')await all(p=>p.fill('#calendar','from day 80\nthrough day 90'))
   if(size==='3'){
     const p=pages[1],original=await p.inputValue('#calendar')
     await p.fill('#calendar','from day 2\nthrough day 3')
     await p.click('#prepare')
     await p.waitForSelector('#status:text("Invalid policy")',{timeout:70000})
     assert(await p.isHidden('#compare'))
     await shot(p,'Insufficient availability is blocked. Bank A restores the example.',3200)
     await p.fill('#calendar',original)
   }
   if(size==='none'||size==='privacy'){
    await pages[0].fill('#calendar','from day 1\nthrough day 10')
    await pages[1].fill('#calendar','from day '+(size==='none'?20:10)+'\nthrough day 30')
    await pages[2].fill('#calendar','from day 1\nthrough day 85')
   }
   if(veto)await pages[1].fill('#limit','75')
   await all(p=>p.click('#prepare'));if(size==='3')await pages[1].waitForFunction(()=>!document.querySelector('#status').textContent.startsWith('Invalid policy'),null,{timeout:45000});await wait('Confirm private input')
   const started=Date.now();console.log('Consent',new Date().toISOString())
   await all(p=>p.click('#compare'))
   const log=setInterval(async()=>{try{console.log('states',await all(p=>p.innerText('#status')))}catch{}},13000)
   try{
     if(size==='3'){
       await pages[0].waitForSelector('#status:text("Computing private intersection")',{timeout:195000})
       await shot(pages[0],'Encrypted comparison in progress')
     }
     if(size==='none'||size==='privacy')return await wait(size==='none'?'No common day':'Privacy hold')
     await renew(false);await wait(veto?'Private condition unmet':'Date review')}finally{clearInterval(log)}
   await all(async p=>assert.match(await p.innerText('#expiry'),/^Renewed until/))
   if(veto){await all(async p=>assert(await p.isHidden('#final')));assert.deepEqual(bad,[]);return}
   await all(async p=>assert.equal(await p.innerText('#day'),'Day '+(size==='embargo'?80:n)))
   const priorExpiry=await pages[0].innerText('#expiry');assert.match(await pages[0].innerText('#yes'),/renew access/);for(const p of pages.slice(1))await p.click('#yes')
   assert.equal(await pages[0].innerText('#status'),'Date review')
   await pages[0].click(size==='reject'?'#no':'#yes')
   if(size==='reject')return await wait('Human review required')
   await wait('Date agreed · release locked')
   await all(async p=>assert.notEqual(await p.innerText('#expiry'),priorExpiry));console.log('Confirmed second renewal');if(size==='fail'||size==='unsafe')await pages.at(-1).selectOption('#patch',size==='fail'?'2':'0')
   await all(p=>p.click('#test'))
   console.log('Patch submitted');await renew(true)
   if(size==='fail'||size==='unsafe'){await wait('Patch tests failed · release locked');return}
   if(size==='embargo'){await wait('Embargo until 2027-03-03T00:00:00.000Z');return}
   await wait('Review public advisory')
   let submitted=[]
   if(size==='retry'){
    await pages[0].context().route('**/bulletins',async route=>{
     submitted.push(route.request().postData())
     if(submitted.length===1)return route.fulfill({status:503,body:''})
     await route.continue()
    })
   }
   const preview=await pages[0].innerText('#preview')
   await all(async p=>assert.equal(await p.innerText('#preview'),preview))
   for(const p of pages.slice(0,-1))await p.click('#authorize')
   await pages[0].waitForSelector('#actionNote:text("'+(n-1)+' of '+n+' responses")',{timeout:30000});console.log('Verified live response counter',n)
   await pages[0].waitForSelector('#status:text("Waiting for release signatures")')
   assert(await pages[0].isHidden('#publicLink'))
   await pages.at(-1).click(size==='deny'?'#deny':'#authorize')
   if(size==='deny'){await wait('Release declined · locked');return}
   if(size==='retry'){
    await pages[0].waitForSelector('#retry:visible',{timeout:45000})
    await all(async p=>assert(await p.isHidden('#publicLink')))
    await shot(pages[0],'One failed publication request')
    await pages[0].click('#retry');await pages[0].waitForSelector('#status:text("Published")',{timeout:20000})
   }
   await wait('Published')
   if(size==='retry'){
    assert.equal(submitted.length,2)
    assert(submitted[0]&&submitted[0]===submitted[1])
   }
   await all(async (p,i)=>assert.equal(await p.innerText('#agent'),size==='retry'&&i===0?'Local agent checked · Retry signed publication':'Local agent checked · Review public advisory'))
   assert.equal(new Set(await all(p=>p.getAttribute('#publicLink','href'))).size,1)
   const url=await pages[0].getAttribute('#publicLink','href')
   assert.equal(new URL(url).origin,origin);assert.match(new URL(url).pathname,/^\/bulletins\/[a-f0-9]{64}$/)
   const reader=await host.context().newPage()
   const publicRead=await reader.goto(url,{timeout:60000})
   assert.equal(publicRead.status(),200)
   const {notice}=await import('../../stage55/publication.js')
   const expected=notice('DD-002',n)
   assert.deepEqual(await publicRead.json(),expected)
   for(const text of [expected.exercise,expected.guidance,'Day '+n,expected.reference||''])assert(preview.includes(text))
   await all(async p=>{
    assert.equal(await p.innerText('#notice'),preview)
    assert(await p.isVisible('#metrics'))
    assert.equal(await p.getAttribute('#caseHelp','href'),new URL(link).pathname+new URL(link).hash)
   })
   const readable=await pages[0].getAttribute('#reader','href')
   assert.equal(readable,origin+'/public.html#'+url.split('/').pop())
   await reader.goto(readable,{waitUntil:'domcontentloaded',timeout:60000})
   await reader.waitForSelector('#preview')
   assert.equal(await reader.innerText('#preview'),preview)
   if(size==='3')await shot(reader,'The approved public notice',5500)
   await reader.goto(origin+'/public.html#'+'0'.repeat(64))
   await reader.waitForSelector('#heading:text("No published notice available")')
   assert(await reader.isHidden('#preview'))
   console.log('Public record verified',n,Date.now()-started,'ms')
   assert.deepEqual(bad,[])
 }catch(e){
   for(const b of browsers)for(const p of b.contexts()[0]?.pages()||[])console.log('last',await p.innerText('#status',{timeout:1500}).catch(()=>'?'))
   throw e
 }finally{console.log('Relay received MB',size,Math.round(bytes/1e6));await Promise.all(browsers.map(b=>b.close()))}
}
;(async()=>{
 for(const size of process.argv.slice(2)){
  console.log('START',size,new Date().toISOString())
  try{await test(size);console.log('PASS',size,new Date().toISOString());fs.appendFileSync(dir+'events.jsonl',JSON.stringify({size,pass:true})+'\n')}
  catch(e){console.log('FAIL',size,e.message.slice(0,100));process.exitCode=1}
 }
})().catch(e=>{console.error(e.message.slice(0,300));process.exitCode=1})







