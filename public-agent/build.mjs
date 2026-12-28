import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {files} from './profiles.mjs'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const site=process.argv[2]
if(!['guide','policy'].includes(site))throw Error('Select guide or policy')
fs.mkdirSync('out',{recursive:true})
if(fs.readdirSync('out').length) throw Error('Use a fresh output directory per origin')
for(const [name,value] of Object.entries(files(site)))fs.writeFileSync('out/'+name,JSON.stringify(value))
if(site==='guide'){
 for(const [name,digest] of Object.entries(JSON.parse(fs.readFileSync('../local/stage55/assets.sha256.json')))){
  if(!name.startsWith('disclosure-desk/runtime/'))continue
  const data=fs.readFileSync('../local/'+name)
  if(createHash('sha256').update(data).digest('hex')!==digest)throw Error('Runtime integrity')
  const target=name.replace('disclosure-desk/','out/')
  fs.mkdirSync(target.slice(0,target.lastIndexOf('/')),{recursive:true})
  fs.writeFileSync(target,data)
 }
 for(const name of ['index.html','app.js','style.css','profiles.mjs','site-actions.js'])fs.copyFileSync(name,'out/'+name)
 fs.copyFileSync('../web/alma.jpg','out/alma.jpg')
 fs.copyFileSync('../LICENSE-agentic-web','out/LICENSE-agentic-web')
}else fs.writeFileSync('out/index.html','<!DOCTYPE html><title>Array | Org Policy</title><h1>Array / Org Policy</h1><p>Public exercise policy. Bank A requires security lead approval. Fund C requires vendor testing through day 60. These are fictional requirements, not live votes.</p><a href="/agent-manifest.json">Agent profile</a>')
