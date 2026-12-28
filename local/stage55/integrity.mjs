import {readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
const file='stage55/assets.sha256.json'
const names=(root,filter)=>readdirSync(root).filter(x=>filter.test(x)).map(x=>root+'/'+x)
export function assets(){
 const files=['package-lock.json','stage55/fhe/go.sum','stage55/fhe/go.mod','work/stage55/threshold.wasm','work/stage55/wasm_exec.js',
   ...names('private/public',/^(?:(?:dual|release)-(?:calendar\.(?:wasm|zkey)|vk.json)|snark.js|z3-built\.(?:js|wasm))$/),
   ...names('work/anon-py/anoncreds',/\.(?:py|dll|so)$/),
   ...names('disclosure-desk/runtime',/\.m?js$/),...names('disclosure-desk/runtime/generated',/\.m?js$/)]
 return Object.fromEntries(files.sort().map(f=>[f,createHash('sha256').update(readFileSync(f)).digest('hex')]))
}
export function checkAssets(actual=assets()){
 const expected=JSON.parse(readFileSync(file,'utf8'))
 const changed=[...new Set([...Object.keys(actual),...Object.keys(expected)])].filter(f=>actual[f]!==expected[f])
 if(changed.length)throw Error('Unreviewed runtime asset: '+changed.join(', '))
 return Object.keys(actual).length
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 if(process.argv[2]==='--record-reviewed')writeFileSync(file,JSON.stringify(assets(),null,2)+'\n')
 console.log(checkAssets(),'asset pins verified')
}
