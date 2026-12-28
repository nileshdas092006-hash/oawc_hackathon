// Cache immutable public assets from each live origin. Revalidate the release hash on every use.
const fs=require('fs'),crypto=require('node:crypto')
const root=__dirname+'/render-evidence/cache/'
const pins=require('../../pins.json')
const hash=v=>crypto.createHash('sha256').update(v).digest('hex')
module.exports=async function install(context,origins){
 fs.mkdirSync(root,{recursive:true})
 await context.route(/\/(?:threshold\.wasm|z3-built\.(?:wasm|js)|(?:dual|release)-calendar\.(?:wasm|zkey)|snark\.js|party\.js|alma\.jpg)$/,async route=>{
  const req=route.request(),url=new URL(req.url()),file=url.pathname.slice(1)
  if(!origins.includes(url.origin)||req.method()!=='GET')return route.continue()
  const expected=pins[(file==='alma.jpg'?'web/':'assets/')+file]
  const path=root+hash(url.href+expected)
  if(!fs.existsSync(path+'.json')){
   const response=await route.fetch({timeout:120000,maxRedirects:0})
   const body=await response.body()
   if(response.status()!==200||hash(body)!==expected)return route.abort()
   const headers=Object.fromEntries(Object.entries(response.headers()).filter(([k])=>/^content-type$|^content-security-policy$|^cross-origin-|^referrer-policy$|^x-content-type-options$/.test(k)))
   fs.writeFileSync(path,body)
   fs.writeFileSync(path+'.json',JSON.stringify(headers))
  }
  const body=fs.readFileSync(path)
  if(hash(body)!==expected)return route.abort()
  return route.fulfill({status:200,headers:JSON.parse(fs.readFileSync(path+'.json')),body})
 })
}
