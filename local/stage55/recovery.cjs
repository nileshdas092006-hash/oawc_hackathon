// Verify restoration without enrolling another participant or logging tokens.
const {DatabaseSync}=require('node:sqlite')
const {chromium}=require('playwright')
const {spawn}=require('node:child_process')
const assert=require('node:assert/strict')
const origin='https://127.0.0.1:8570'
async function main(){
 const db=new DatabaseSync('work/stage55/rooms.sqlite',{readOnly:true})
 const saved=db.prepare('SELECT digest,notice,receipt FROM publications ORDER BY rowid DESC LIMIT 3').all()
 db.close()
 assert(saved.length>0)
 const server=spawn(process.execPath,['stage55/server.mjs'],{env:{...process.env,DESK_HOST:'127.0.0.1',DESK_PORT:'8570',DESK_CERT:'',DESK_KEY:'',DD55_PRINT_PIN:'1'},stdio:['ignore','pipe','inherit'],windowsHide:true})
 let chrome
 try{
   const pin=await new Promise((ok,no)=>{
     let output=''
     server.once('exit',()=>no(Error('Server stopped')))
     server.stdout.on('data',b=>{
       output+=b
       if(output.includes(origin))ok(output.match(/PIN (\S+)/)[1])
     })
   })
   chrome=await chromium.launch({channel:'chrome',args:['--ignore-certificate-errors-spki-list='+pin]})
   const p=await chrome.newPage()
   const disclosure='https://127.0.0.1:8571'
   await p.goto(disclosure)
   for(const row of saved){
     const result=await p.evaluate(async({receipt,digest})=>{
       const read=await fetch('/bulletins/'+digest)
       const retry=await fetch('/bulletins',{method:'POST',headers:{'Content-Type':'application/json'},body:receipt})
       return {content:await read.text(),status:retry.status}
     },row)
     assert.equal(result.status,403)
     assert.equal(result.content,row.notice)
     assert.equal(Object.keys(JSON.parse(result.content)).some(k=>!['exercise','kind','reference','guidance','source','component','severity','day','notBefore'].includes(k)),false)
   }
   const missing=await p.evaluate(async()=> (await fetch('/bulletins/'+'0'.repeat(64))).status)
   assert.equal(missing,404)
   console.log(saved.length,'public notices recovered. Closed-room replay denied. Unknown notice unavailable.')
 }finally{
   await chrome?.close()
   server.kill()
 }
}
main().catch(e=>{console.error('Publication recovery check failed',e.name,e.stack.match(/recovery\.cjs:\d+/)?.[0],e.message.match(/net::\w+/)?.[0]);process.exitCode=1})
