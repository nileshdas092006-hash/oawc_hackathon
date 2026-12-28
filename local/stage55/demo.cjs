// Launch a local organizer and one fresh Chrome process per desk. No clicks on behalf of users.
const {chromium}=require('playwright')
const {spawn}=require('node:child_process')
const origin='https://127.0.0.1:8557'
const headless=process.argv.includes('--smoke')
const mascot=process.argv.includes('--mascot')
const server=spawn(process.execPath,['stage55/server.mjs',...(mascot?['--mascot']:[])],{env:{...process.env,DESK_HOST:'127.0.0.1',DESK_PORT:'8557',DESK_CERT:'',DESK_KEY:'',DD55_PRINT_PIN:'1'},windowsHide:true,stdio:['ignore','pipe','inherit','ipc']})
const browsers=[]
let closing=false
async function close(){
 if(closing)return
 closing=true
 await Promise.allSettled(browsers.map(b=>b.close()))
 if(mascot&&server.connected)server.disconnect();else server.kill()
}
process.on('SIGINT',close)
async function open(pin,url){
 const b=await chromium.launch({channel:'chrome',headless,args:['--ignore-certificate-errors-spki-list='+pin]})
 browsers.push(b)
 const page=await b.newPage()
 await page.goto(url)
 return page
}
;(async()=>{
 const pin=await new Promise((resolve,reject)=>{
   let buffer=''
   server.once('exit',()=>reject(Error('Local server stopped')))
   server.stdout.on('data',chunk=>{
     buffer+=chunk
     if(buffer.includes(origin))resolve(buffer.match(/PIN (\S+)/)[1])
   })
 })
 const host=await open(pin,origin+'/?launcher')
 browsers[0].on('disconnected',close)
 if(mascot)console.log('Local MASCOT mode. Docker hosts each desk on this machine. Use fictional schedules only.')
 console.log('Choose 3 to 5 desks and create one room. Close the organizer to finish.')
 if(headless){await host.click('#begin');await host.click('#make')}
 await host.locator('#invitations input').first().waitFor({timeout:headless?15000:0})
 const urls=await host.locator('#invitations input').evaluateAll(nodes=>nodes.map(x=>x.value))
 if(urls.length<3||urls.length>5||urls.some((x,i)=>!x.startsWith('https://127.0.0.1:'+(8558+i)+'/#')))throw Error('Invalid invitation set')
 const pages=[]
 for(const url of urls)pages.push(await open(pin,url))
 await Promise.all(pages.map(p=>p.waitForSelector('#roster:visible',{timeout:95000})))
 console.log('All desks enrolled. Verify the shared code before signing.')
 if(headless)await close()
})().catch(async()=>{if(!closing){console.error('Session unavailable. Check the local dependencies and port.');process.exitCode=1;await close()}})
