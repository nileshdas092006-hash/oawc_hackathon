import {chromium} from 'playwright'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {peer,files} from './profiles.mjs'
const base='./',host='https://array-guide-nd7f2-63l7.onrender.com',live=process.argv.includes('--live')
const b=await chromium.launch({channel:'chrome',chromiumSandbox:true})
try{
const p=await b.newPage()
p.setDefaultTimeout(12000)
let count=0,cloud=0,corrupt=false
p.on('pageerror',e=>console.log('page error',e.message.slice(0,120)))
p.on('console',m=>console.log(m.type(),m.text().slice(0,160)))
await p.route('**/*',async route=>{
 const u=new URL(route.request().url()),name=u.pathname.slice(1)||'index.html'
 if(u.origin===peer){count++;if(corrupt)return route.fulfill({json:{},headers:{'Access-Control-Allow-Origin':'*'}})
 if(live)return route.continue()
 return route.fulfill({json:files('policy')[name],headers:{'Access-Control-Allow-Origin':'*'}})}
 if(u.origin!==host){cloud++;return route.abort()}
 if(live)return route.continue()
 const path=base+(name.startsWith('runtime/')||name==='alma.jpg'?'out/':'')+name
 if(name.endsWith('.json'))return route.fulfill({json:files('guide')[name]})
 if(name==='app.js')return route.fulfill({contentType:'application/javascript',body:fs.readFileSync(path,'utf8').replace('}catch{if(active===turn)','}catch(e){console.error(e.stack);if(active===turn)').replace('const seen=','console.log(names.join(","));const seen=')})
 return route.fulfill({path,headers:name==='index.html'?{'Content-Security-Policy':JSON.parse(fs.readFileSync(base+'render.yaml')).services[1].headers[0].value}:{}})
})
await p.goto(host,{timeout:50000})
for(const action of ['decline','allow','tamper']){
 count=0;corrupt=action==='tamper'
 await p.click('#guide')
 try{await p.waitForSelector('dialog[open]')}catch(e){console.log(await p.innerText('#events'),await p.innerText('#response'));throw e}
 assert.equal(count,0)
 await p.click(action==='decline'?'#decline':'#allow')
 await p.waitForSelector('#guide:enabled')
 console.log(action,count,await p.innerText('#events'),await p.innerText('#response'))
 if(action==='decline')assert.equal(count,0)
 assert.equal(await p.isVisible('#finding'),action==='allow')
}
assert.equal(cloud,0)
await p.fill('#question','SYNTHETIC');await p.fill('#key','dummy-test');await p.click('#use')
assert.equal(await p.inputValue('#question'),'');assert.equal(await p.inputValue('#key'),'')
await p.click('#reset');assert.equal(cloud,0)
console.log('PASS')
}finally{await b.close()}

