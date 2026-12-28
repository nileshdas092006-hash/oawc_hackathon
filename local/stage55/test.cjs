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
const port=process.env.TEST55_PORT||'8556'
const origin='https://127.0.0.1:'+port
const useMascot=process.argv[2]==='--mascot'
if(useMascot)process.argv.splice(2,1)
const server=spawn(process.execPath,['stage55/server.mjs',...(useMascot?['--mascot']:[])],{env:{...process.env,DESK_PORT:port,DESK_HOST:'127.0.0.1',DESK_KEY:'',DESK_CERT:'',DD55_TEST:'1'},stdio:['ignore','pipe','inherit','ipc'],windowsHide:true})
let pin
async function test(size){
 const veto=size==='veto',negative=size==='disconnect'||size==='conflict',n=/^(?:discover)?[345]$/.test(size)?Number(size.slice(-1)):3
 const browsers=[],bad=[],discovered=[],verifiedPlayers=new Set()
 try{
   async function open(link,i){
     const args=['--ignore-certificate-errors-spki-list='+pin]
     const b=size==='freeze'&&i===n-1?await nativeChrome(chromium,args):await chromium.launch({channel:'chrome',args})
     browsers.push(b)
     const page=size==='freeze'&&i===n-1?b.contexts()[0].pages()[0]:await (await b.newContext()).newPage()
     page.setDefaultTimeout(180000)
     if(size==='staleReview'&&i===0)await page.addInitScript(()=>{
       const post=Worker.prototype.postMessage
       Worker.prototype.postMessage=function(data,...rest){
         if(data.action==='endorse'&&!window.resumeReview){
           window.resumeReview=()=>post.call(this,data,...rest)
           return
         }
         post.call(this,data,...rest)
         if(data.action==='endorse')post.call(this,data,...rest)
       }
     })
     page.on('console',m=>{if(m.text()==='MASCOT verified result')verifiedPlayers.add(i)})
     page.on('console',m=>{if(i===0&&/^Timing [A-Za-z]+ [0-9]+$/.test(m.text()))console.log(n,m.text())})
     page.on('request',r=>{if(i===-1&&r.method()==='GET'&&Array.from({length:n},(_,k)=>'https://127.0.0.1:'+(+port+k+1)).includes(new URL(r.url()).origin)&&/^\/(agent-manifest|(?:bank|fund|disclosure)\.network)\.json$/.test(new URL(r.url()).pathname)){discovered.push(r.url());return}
     if(!r.url().startsWith(new URL(link).origin+'/')&&!r.url().startsWith('blob:'))bad.push('network')})
     page.on('console',m=>{if(m.type()==='error')console.log('browser error',i,m.text().replace(/[A-Za-z0-9+/]{30,}/g,'...').slice(0,310))})
     page.on('console',m=>{if(m.type()==='warning')console.log('warning',m.text().slice(0,90))})
     page.on('pageerror',e=>console.log('error',i,e.message.slice(0,110)))
     if(size==='config'&&i===0)await page.route('**/agent-manifest.json',async route=>{
       const {catalog}=await import('./catalog.js')
       const {manifest}=catalog(origin,i)
       manifest.actions.agentTools.push('authorize_release')
       await route.fulfill({json:manifest})
     })
     await page.goto(link)
     return page
   }
   const host=await open(origin,-1)
   await host.click('#begin')
   await host.selectOption('#size',String(n))
   if(n===4)await host.selectOption('#example','DD-002')
   if(n===5){await host.selectOption('#example','custom');await host.fill('#caseId','TST-055')}
   const guide=await host.context().newPage()
   const link=await host.locator('#caseHelp').evaluate(a=>a.href)
   assert.equal(link,origin+'/guide.html#'+(n===3?'DD-001':n===4?'DD-002':'custom'))
   await guide.goto(link)
   await guide.waitForSelector('#question')
   assert.equal(await guide.isVisible('#reference'),n===3)
   if(n===3)assert.match(await guide.getAttribute('#apache','href'),/logging.apache.org.*CVE-2021-44228/)
   await guide.close()
   if(size==='wrongProfile'){
     let rooms=0
     host.on('request',r=>{if(r.method()==='POST'&&new URL(r.url()).pathname==='/rooms')rooms++})
     await host.route('**/fund.network.json',r=>r.fulfill({headers:{'Access-Control-Allow-Origin':origin},json:{tools:[]}}))
     await host.click('#make')
     await host.waitForSelector('#status:text("Unable to verify")',{timeout:10000})
     assert.equal(rooms,0)
     assert.equal(await host.locator('#invitations input').count(),0)
     console.log('Altered peer profile prevented invitation creation')
     return
   }
   await host.click('#make')
   await host.waitForSelector('#invitations input',{timeout:10000})
   const links=await host.locator('#invitations input').evaluateAll(nodes=>nodes.map(x=>x.value))
   assert.equal(links.length,n)
   assert.equal(new Set(discovered).size,n*2)
   assert.equal(discovered.length,n*2)
   assert.deepEqual(bad,[])
   console.log('Verified manifest and network count',n*2)
   assert.equal(new Set([origin,...links.map(x=>new URL(x).origin)]).size,n+1)
   const wrong=await host.context().newPage()
   await wrong.goto(new URL(links[1]).origin+'/' + new URL(links[0]).hash)
   await wrong.waitForSelector('#status:text("Room stopped")',{timeout:15000})
   await wrong.close()
   const pages=[]; 
   if(size==='config'){
     const p=await open(links[0],0)
     await p.waitForSelector('#status:text("Room stopped")',{timeout:15000})
     assert(await p.isHidden('#releasePanel'))
     console.log('Agent configuration failed closed');return
   }
   for(const [i,url] of links.entries())pages.push(await open(url,i))
   const all=fn=>Promise.all(pages.map(fn))
   const wait=async state=>{ 
     console.log('Awaiting',state)
     await all(async(p,i)=>{
       await p.waitForFunction(s=>{const v=document.querySelector('#status').textContent;return v===s||/stopped|Invalid policy|Privacy hold|Patch tests failed|Retry signed publication/.test(v)},state)
       assert.equal(await p.innerText('#status'),state,'role '+i+' '+await p.innerText('#status'))
     })
     if(/hold|unmet|No common|Human review|failed|declined|Embargo/.test(state))await all(async p=>assert(await p.isHidden('#publicLink')))
     console.log(n,state)
   }
   await wait('Review rules')
   if(useMascot)await all(async p=>assert((await p.locator('body').textContent()).includes('MASCOT · Local Docker')))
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
       await p.waitForSelector('#status:text("Room stopped")',{timeout:10000})
       assert(await p.isHidden('#releasePanel'))
     }
     console.log('Frozen room stopped and could not resume approvals');return
   }
   if(size==='restore'){
     await host.reload()
     await host.click('#begin')
     assert.equal(await host.inputValue('#size'),String(n))
     assert.equal(await host.locator('#invitations input').count(),0)
     await host.click('#make')
     await host.waitForSelector('#invitations input')
     assert.notEqual(await host.locator('#invitations input').first().inputValue(),links[0])
     console.log('Fresh setup and new invitations verified')
     return
   }
   for(const [i,p] of pages.entries()){
     const status=await p.evaluate(async()=> (await fetch('/bulletins',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).status)
     assert.equal(status,i===0?403:404)
   }
   const duplicate=await host.context().newPage()
   await duplicate.goto(links[0]);await duplicate.waitForSelector('#status:text("Room stopped")',{timeout:10000});await duplicate.close()
   assert.equal(new Set(await all(p=>p.innerText('#code'))).size,1)
   await all(async p=>assert.match(await p.innerText('#agent'),/Local agent ready/))
   if(size==='staleReview'){
     await pages[0].check('#verified')
     await pages[0].click('#endorse')
     await pages[0].waitForFunction(()=>!!window.resumeReview,null,{timeout:8000})
   }
   await pages[1].fill('#end','85');await pages[1].click('#amend')
   await all(p=>p.waitForSelector('#code:text("revision 2")',{timeout:12000}))
   assert.match(await pages[1].innerText('#agent'),/checked/)
   if(size==='agent'||size.startsWith('discover')){console.log('Runtime and signed discovery passed',n);return}
   if(size==='staleReview'){
     assert.equal(await pages[0].isChecked('#verified'),false)
     await pages[0].evaluate(()=>window.resumeReview())
     // A second amendment can only succeed if no previous endorsement was signed.
     await pages[0].fill('#end','84')
     await pages[0].click('#amend')
     await all(p=>p.waitForSelector('#code:text("revision 3")',{timeout:12000}))
   }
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
       await p.waitForSelector('#status:text("Room stopped")',{timeout:12000})
       assert(await p.isHidden('#final'))
     }
     assert.deepEqual(bad,[])
     console.log(size,'stopped before key release')
     return
   }
   for(const p of pages)await p.check('#verified')
   for(const p of pages.slice(1))await p.click('#endorse')
   await pages[1].waitForSelector('#actionNote:text("'+(n-1)+' of '+n+' responses")',{timeout:12000})
   assert(await pages[0].isHidden('#entry'))
   await pages[0].click('#endorse');await wait('Confirm key release')
   if(size==='staleReview'){
     assert.deepEqual(bad,[])
     console.log('Old approval ignored, new revision accepted once')
     return
   }
   for(const p of pages.slice(1))await p.click('#unlock')
   assert(await pages[0].isHidden('#entry'))
   await pages[0].click('#unlock');await wait('Private assessment')
   if(size==='embargo')await all(p=>p.fill('#calendar','from day 80\nthrough day 90'))
   if(size==='none'||size==='privacy'){
     await pages[0].fill('#calendar','from day 1\nthrough day 10')
     await pages[1].fill('#calendar','from day '+(size==='none'?20:10)+'\nthrough day 30')
     await pages[2].fill('#calendar','from day 1\nthrough day 85')
   }
   if(veto)await pages[1].fill('#limit','75')
   await all(p=>p.click('#prepare'));await wait('Confirm private input')
   const started=Date.now()
   await all(p=>p.click('#compare'))
   if(size==='drop'){
     await pages[0].waitForSelector('#status:text("Computing private intersection")')
     await pages.at(-1).close()
     for(const p of pages.slice(0,-1)){
       await p.waitForSelector('#status:text("Room stopped")',{timeout:20000})
       assert(await p.isHidden('#publicLink'))
     }
     return
   }
   const log=setInterval(async()=>{try{console.log('states',await all(p=>p.innerText('#status')))}catch{}},13000)
   try{await wait(size==='none'?'No common day':size==='privacy'?'Privacy hold':veto?'Private condition unmet':'Date review')}finally{clearInterval(log)}
   if(useMascot)assert.equal(verifiedPlayers.size,n)
   if(size==='none'||size==='privacy'){
     await all(async p=>assert(await p.isHidden('#publicLink')&&await p.isHidden('#final')))
     assert.deepEqual(bad,[]);return
   }
   await all(async p=>assert.match(await p.innerText('#expiry'),/^Renewed until/))
   if(veto){await all(async p=>assert(await p.isHidden('#final')));assert.deepEqual(bad,[]);return}
   await all(async p=>assert.equal(await p.innerText('#day'),'Day '+(size==='embargo'?80:n)))
   for(const p of pages.slice(1))await p.click('#yes')
   assert.equal(await pages[0].innerText('#status'),'Date review')
   await pages[1].waitForSelector('#actionNote:text("'+(n-1)+' of '+n+' responses")',{timeout:12000})
   await pages[0].click(size==='reject'?'#no':'#yes')
   if(size==='reject')return await wait('Human review required')
   await wait('Date agreed · release locked')
   if(size==='fail'||size==='unsafe')await pages.at(-1).selectOption('#patch',size==='fail'?'2':'0')
   await all(p=>p.click('#test'))
   console.log('Patch submitted')
   if(size==='fail'||size==='unsafe'){await wait('Patch tests failed · release locked');return}
   if(size==='embargo'){await wait('Embargo until 2027-03-03T00:00:00.000Z');return}
   await wait('Review public advisory')
   const submitted=[]
   if(size==='retry')await pages[0].route('**/bulletins',route=>{
     submitted.push(route.request().postData())
     return submitted.length===1?route.fulfill({status:503,body:''}):route.continue()
   })
   const preview=await pages[0].innerText('#preview')
   await all(async p=>assert.equal(await p.innerText('#preview'),preview))
   for(const p of pages.slice(0,-1))await p.click('#authorize')
   await pages[0].waitForSelector('#status:text("Waiting for release signatures")')
   await pages[0].waitForSelector('#actionNote:text("'+(n-1)+' of '+n+' responses")',{timeout:12000})
   assert(await pages[0].isHidden('#publicLink'))
   await pages.at(-1).click(size==='deny'?'#deny':'#authorize')
   if(size==='deny'){await wait('Release declined · locked');return}
   if(size==='retry'){
     await pages[0].waitForSelector('#retry:visible',{timeout:30000})
     await all(async p=>assert(await p.isHidden('#publicLink')))
     await pages[0].click('#retry')
     await pages[0].waitForSelector('#status:text("Published")',{timeout:30000})
     assert.equal(submitted.length,2)
     assert(submitted[0]&&submitted[0]===submitted[1])
   }
   await wait('Published')
   await all(async (p,i)=>assert.equal(await p.innerText('#agent'),size==='retry'&&i===0?'Local agent checked · Retry signed publication':'Local agent checked · Review public advisory'))
   assert.equal(new Set(await all(p=>p.getAttribute('#publicLink','href'))).size,1)
   const url=await pages[0].getAttribute('#publicLink','href')
   assert.match(url,/^\/bulletins\/[a-f0-9]{64}$/)
   const reader=await host.context().newPage()
   const publicRead=await reader.goto(origin+url)
   assert.equal(publicRead.status(),200)
   const {notice}=await import('./publication.js')
   const expected=notice(n===3?'DD-001':n===4?'DD-002':'TST-055',n)
   assert.deepEqual(await publicRead.json(),expected)
   for(const text of [expected.exercise,expected.guidance,'Day '+n,expected.reference||''])assert(preview.includes(text))
   await all(async p=>{
    assert.equal(await p.innerText('#notice'),preview)
    assert(await p.isVisible('#metrics'))
    assert.equal(await p.getAttribute('#caseHelp','href'),new URL(link).pathname+new URL(link).hash)
   })
   const readable=await pages[0].getAttribute('#reader','href')
   assert.equal(readable,'/public.html#'+url.split('/').pop())
   await reader.goto(origin+readable)
   await reader.waitForSelector('#preview')
   assert.equal(await reader.innerText('#preview'),preview)
   await reader.goto(origin+'/public.html#'+'0'.repeat(64))
   await reader.waitForSelector('#heading:text("No published notice available")')
   assert(await reader.isHidden('#preview'))
   if(useMascot)assert.equal(verifiedPlayers.size,n)
   console.log('Public record verified',n,Date.now()-started,'ms')
   assert.deepEqual(bad,[])
 }catch(e){
   for(const b of browsers)for(const p of b.contexts()[0]?.pages()||[])console.log('last',await p.innerText('#status',{timeout:1500}).catch(()=>'?'))
   throw e
 }finally{await Promise.all(browsers.map(b=>b.close()))}
}
;(async()=>{
 await new Promise((ok,no)=>{server.on('exit',()=>no(Error('server stopped')));server.stdout.on('data',b=>{if(/^rejected frame /.test(b.toString()))console.log('Relay rejected frame');pin=b.toString().match(/PIN (\S+)/)?.[1]||pin;if(b.toString().includes(origin))ok()})})
 for(const n of process.argv.length>2?process.argv.slice(2).map(String):[3,4,5,'reject','deny','fail','veto','restore','wrongProfile','config','freeze','disconnect','conflict','staleReview']){await test(n);console.log('PASS',n)}
})().catch(e=>{console.error(e.message.slice(0,300));process.exitCode=1}).finally(()=>{if(useMascot&&server.connected)server.disconnect();else server.kill()})
