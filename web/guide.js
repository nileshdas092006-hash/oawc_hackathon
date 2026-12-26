import {cases,el,show} from './common.js'
function render(){
 const key=location.hash.slice(1)
 const c=Object.hasOwn(cases,key)?cases[key]:cases.custom
 document.title=c.name+' · Array case guide'
 for(const id of ['type','question','summary','problem','task'])el(id).textContent=c[id]
 show('reference',!!c.source)
 if(c.source)el('apache').href=c.source
 else el('apache').removeAttribute('href')
}
addEventListener('hashchange',render)
render()
