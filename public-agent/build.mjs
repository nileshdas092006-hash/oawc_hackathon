import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {files} from './profiles.mjs'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const site=process.argv[2]
if(!['guide','policy'].includes(site))throw Error('Select guide or policy')
const out=process.argv[3]||'out'
if(!/^out(?:\/(guide|policy))?$/.test(out))throw Error('Invalid destination')
fs.mkdirSync(out,{recursive:true})
if(fs.readdirSync(out).length) throw Error('Use a fresh output directory per origin')
for(const [name,value] of Object.entries(files(site)))fs.writeFileSync(out+'/'+name,JSON.stringify(value))
{
 for(const [name,digest] of Object.entries(JSON.parse(fs.readFileSync('../local/stage55/assets.sha256.json')))){
  if(!name.startsWith('disclosure-desk/runtime/'))continue
  const data=fs.readFileSync('../local/'+name)
  if(createHash('sha256').update(data).digest('hex')!==digest)throw Error('Runtime integrity')
  const target=name.replace('disclosure-desk/',out+'/')
  fs.mkdirSync(target.slice(0,target.lastIndexOf('/')),{recursive:true})
  fs.writeFileSync(target,data)
 }
 fs.writeFileSync(out+'/index.html',fs.readFileSync('index.html','utf8').replace('data-site="guide"','data-site="'+site+'"'))
 for(const name of ['public.mjs','app.js','profiles.mjs','site-actions.js'])fs.copyFileSync(name,out+'/'+name)
 fs.writeFileSync(out+'/style.css',fs.readFileSync('../web/style.css','utf8')+'\n'+fs.readFileSync('style.css','utf8'))
 fs.copyFileSync('../web/alma.jpg',out+'/alma.jpg')
 fs.copyFileSync('../LICENSE-agentic-web',out+'/LICENSE-agentic-web')

}
