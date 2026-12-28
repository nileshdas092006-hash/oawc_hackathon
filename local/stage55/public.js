import {el,show,guideFor,noticeView} from './common.js'
async function load(){
 const id=location.hash.slice(1)
 if(!/^[a-f0-9]{64}$/.test(id))throw Error()
 const path='/bulletins/'+id
 const res=await fetch(path,{credentials:'omit',redirect:'error',signal:AbortSignal.timeout(8000)})
 if(!res.ok)throw Error()
 const notice=await res.json()
 if(notice.kind!=='full')throw Error()
 const c=guideFor(notice.exercise.split(' ')[0])
 noticeView(notice)
 el('heading').textContent=c.name+' · Published'
 el('record').href=path
 for(const id of ['preview','detail','caseHelp','record'])show(id,true)
}
window.addEventListener('hashchange',()=>location.reload())
load().catch(()=>{el('heading').textContent='No published notice available'})
