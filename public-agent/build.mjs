import fs from 'node:fs'
import {createHash,generateKeyPairSync,sign} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {files,roomOrigin} from './profiles.mjs'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const site=process.argv[2]
if(!['guide','policy'].includes(site))throw Error('Select guide or policy')
const out=process.argv[3]||'out'
if(!/^out(?:\/(guide|policy))?$/.test(out))throw Error('Invalid destination')
fs.mkdirSync(out,{recursive:true})
if(fs.readdirSync(out).length) throw Error('Use a fresh output directory per origin')
const builtFiles=files(site)
for(const [name,value] of Object.entries(builtFiles))fs.writeFileSync(out+'/'+name,JSON.stringify(value))
// Emit .well-known/agentic-web.json and signed ECDSA P-256 .well-known/agent-passport.json.
const manifest=builtFiles['agent-manifest.json']
const netName=manifest.networks[0].name+'.network.json'
const sha=obj=>createHash('sha256').update(JSON.stringify(obj)).digest('hex')
const {publicKey,privateKey}=generateKeyPairSync('ec',{namedCurve:'P-256'})
const passportBody={
 version:'oawc-passport/v1',
 issuer:manifest.brand,
 profile:'0.3',
 network:manifest.networks[0].name,
 front_man:manifest.networks[0].front_man,
 zero_privilege_ai:true,
 capabilities:manifest.actions.agentTools,
 manifest_sha256:sha(manifest),
 network_sha256:sha(builtFiles[netName]),
 issued_at:new Date().toISOString()
}
const sig=sign('sha256',Buffer.from(JSON.stringify(passportBody)),{key:privateKey,dsaEncoding:'ieee-p1363'}).toString('base64')
fs.mkdirSync(out+'/.well-known',{recursive:true})
fs.writeFileSync(out+'/.well-known/agent-passport.json',JSON.stringify({
 ...passportBody,
 alg:'ES256',
 public_key_jwk:publicKey.export({format:'jwk'}),
 signature_b64:sig
},null,2))
fs.writeFileSync(out+'/.well-known/agentic-web.json',JSON.stringify({
 profile:'0.3',
 name:manifest.brand,
 manifest:'../agent-manifest.json',
 network:'../'+netName,
 passport:'./agent-passport.json',
 peer_policy:manifest.peer_policy,
 capabilities:{read_only_tools:manifest.actions.agentTools,zero_privilege_ai:true}
},null,2))
{
 for(const [name,digest] of Object.entries(JSON.parse(fs.readFileSync('../local/stage55/assets.sha256.json')))){
  if(!name.startsWith('disclosure-desk/runtime/'))continue
  const data=fs.readFileSync('../local/'+name)
  if(createHash('sha256').update(data).digest('hex')!==digest)throw Error('Runtime integrity')
  const target=name.replace('disclosure-desk/',out+'/')
  fs.mkdirSync(target.slice(0,target.lastIndexOf('/')),{recursive:true})
  fs.writeFileSync(target,data)
 }
 fs.writeFileSync(out+'/index.html',fs.readFileSync('index.html','utf8').replace('data-site="guide"','data-site="'+site+'"').replace('id="launchRoom"','id="launchRoom" href="'+roomOrigin+'/" data-room="'+roomOrigin+'"'))
 for(const name of ['public.mjs','app.js','profiles.mjs','site-actions.js','guard.mjs','evidence.mjs','passport.mjs','playground.html','playground.js'])if(fs.existsSync(name))fs.copyFileSync(name,out+'/'+name)
 fs.writeFileSync(out+'/style.css',fs.readFileSync('../web/style.css','utf8')+'\n'+fs.readFileSync('style.css','utf8'))
 fs.copyFileSync('../web/alma.jpg',out+'/alma.jpg')
 fs.copyFileSync('../LICENSE-agentic-web',out+'/LICENSE-agentic-web')
}
