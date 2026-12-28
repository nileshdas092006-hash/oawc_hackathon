import {execFile} from 'node:child_process'
import {resolve} from 'node:path'
export function authorize(entries,containers){return run(entries,containers,false)}
export function authorizeRoom(entries){return run(entries,null,true)}
function run(entries,containers,multi){
 return new Promise((resolveResult,reject)=>{
   const child=execFile(process.platform==='win32'?'python':'python3',['private/anon.py',...(multi?['--stage55']:containers?['--device']:[])],
     {windowsHide:true,timeout:85000,maxBuffer:8192,env:{...process.env,PYTHONPATH:resolve(process.env.DD_RELEASE_TEST==='1'?'../anon-py':'work/anon-py'),PYTHONNOUSERSITE:'1'}},
     (err,result)=>{
       if(err)return reject(Error('AnonCreds unavailable'))
       try{resolveResult(JSON.parse(result))}catch{reject(Error('Invalid admission result'))}
     })
   child.stdin.on('error',()=>{})
   child.stdin.end(JSON.stringify(containers?{entries,containers}:entries))
 })
}

