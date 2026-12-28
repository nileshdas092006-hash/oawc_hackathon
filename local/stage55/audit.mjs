import fs from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
const read=f=>fs.readFileSync(f,'utf8')
const lock=JSON.parse(read('package-lock.json')),dir='work/stage55/'
const packages=Object.entries(lock.packages).filter(([p])=>p)
for(const [p,v] of packages){
 assert(/^https:\/\/registry\.npmjs\.org\//.test(v.resolved)&&/^sha512-/.test(v.integrity),p)
 if(fs.existsSync(p+'/package.json'))assert.equal(JSON.parse(read(p+'/package.json')).version,v.version,p)
 else assert(v.optional,p)
}
for(const row of read('work/anon-py/anoncreds-0.2.3.dist-info/RECORD').trim().split(/\r?\n/)){
 const [file,sum]=row.split(',')
 if(!sum){assert(/\.pyc$|\/RECORD$/.test(file));continue}
 assert.equal('sha256='+createHash('sha256').update(fs.readFileSync('work/anon-py/'+file)).digest('base64url'),sum)
}
const root=process.cwd(),go=fs.existsSync('work/go35/go/bin/go.exe')?root+'/work/go35/go/bin/go.exe':'go'
const env={...process.env,GOENV:'off',GOPATH:root+'/work/go35/deps',GOCACHE:root+'/work/go35/cache',GOPROXY:'off'}
execFileSync(go,['mod','verify'],{env,cwd:'stage55/fhe',stdio:'inherit'})
const mods=Array.from(read('stage55/fhe/go.mod').matchAll(/^\s*(?:require )?(\S+) (v[\w.\-+]+)/gm),m=>[m[1],m[2]])
const version=execFileSync(go,['version'],{env,encoding:'utf8'}).match(/go(\d+\.\d+\.\d+)/)[1]
const inventory=[...mods.map(([name,v])=>['Go',name,v]),['Go','stdlib',version],['PyPI','anoncreds','0.2.3']]
assert(mods.some(x=>x[0].includes('lattigo')))
console.log(packages.length,'npm entries pinned, Python RECORD checked,',mods.length,'Go modules')
const linked=execFileSync(go,['list','-mod=readonly','-deps','.'],{env:{...env,GOOS:'js',GOARCH:'wasm',CGO_ENABLED:'0'},cwd:'stage55/fhe',encoding:'utf8'}).trim().split(/\r?\n/)
assert(linked.includes('syscall/js')&&linked.some(x=>x.includes('lattigo')))
const banned='golang.org/x/crypto/openpgp'
assert(!linked.some(x=>x===banned||x.startsWith(banned+'/')))
console.log('Go WASM crypto imports',linked.filter(x=>x.startsWith('golang.org/x/crypto/')))
if(process.argv.includes('--scan')){
 const queries=inventory.map(([ecosystem,name,version])=>({package:{ecosystem,name},version}))
 const res=await fetch('https://api.osv.dev/v1/querybatch',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({queries}),signal:AbortSignal.timeout(30000),redirect:'error'})
 assert(res.ok)
 const {results}=await res.json()
 assert.equal(results.length,queries.length)
 const report=queries.map((q,i)=>({...q,advisories:(results[i].vulns||[]).map(v=>v.id)}))
 fs.writeFileSync(dir+'osv.json',JSON.stringify(report,null,2))
 console.log(report.filter(q=>q.advisories.length))
 // Keep the upstream finding visible. Allow only the reviewed unused package in this build.
 for(const q of report)for(const id of q.advisories){
   assert(id==='GO-2026-5932'&&q.package.name==='golang.org/x/crypto'&&q.version==='v0.57.0',id)
   const advisory=await fetch('https://api.osv.dev/v1/vulns/'+id,{redirect:'error',signal:AbortSignal.timeout(20000)})
   assert(advisory.ok)
   const affected=(await advisory.json()).affected
   assert(affected.length&&affected.every(a=>a.ecosystem_specific?.imports?.length&&a.ecosystem_specific.imports.every(x=>x.path===banned||x.path.startsWith(banned+'/'))))
   console.log(id,'OpenPGP absent from WASM dependency graph')
 }
}
if(process.argv.includes('--sbom')){
 const sbom=JSON.parse(read(dir+'npm-sbom.json'))
 for(const [eco,name,version] of inventory){
   const purl='pkg/'+(eco==='Go'?'golang':'pypi')+'/'+name+'@'+version
   sbom.components.push({type:'library',name,version,'bom-ref':purl,purl})
 }
 fs.writeFileSync('docs/stage55-sbom.json',JSON.stringify(sbom,null,2)+'\n')
}
