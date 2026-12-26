export const el=id=>document.getElementById(id)
export const show=(id,on)=>{el(id).hidden=!on}
export const cases={
 'DD-001':{
  name:'Log4Shell',type:'Historical vulnerability · Fictional response',
  question:'What happened with Log4Shell?',
  summary:'Many Java applications use Log4j to record events. In 2021, a flaw in certain versions of Log4j Core meant that recording a message could let an attacker run code on the affected system.',
  problem:'A software maintainer and several financial institutions use the same library. The maintainer wants to warn users quickly. The institutions need time to test a fix without revealing which internal systems are affected.',
  task:'Find the earliest day everyone can accept. Then verify readiness and agree on the wording of a public notice. The dates and participants here are fictional. No real systems are scanned or patched.',
  reference:'CVE-2021-44228',source:'https://logging.apache.org/security.html#CVE-2021-44228'
 },
 'DD-002':{
  name:'Library update',type:'Fictional exercise',
  question:'Why coordinate a library update?',
  summary:'Several organizations use the same software component. A new version fixes a problem, but each organization needs a different amount of time to test it.',
  problem:'A bank has a maintenance window while a fund waits for a vendor check. An early announcement could expose a problem before teams are ready. Waiting too long leaves users uninformed.',
  task:'Choose compatible schedules and decide when to announce the update. Try a failed readiness check to see why a date alone cannot authorize release. This exercise has no real incident record.'
 },
 custom:{
  name:'Custom exercise',type:'Fictional exercise',
  question:'What can I customize?',
  summary:'Use your own fictional case ID, select the participants and choose a shared window. Each desk can set its own available dates and earliest acceptable day.',
  problem:'The desks need one shared decision without sending each other complete schedules. Your ID labels the exercise. It does not look up a real vulnerability or load new testing code.',
  task:'Choose a short public ID with no sensitive details. Try an unavailable day or a later private limit, then observe whether the group can agree. All custom cases use the same sample readiness test.'
 }
}
export function guideFor(id){
 const key=['DD-001','DD-002'].includes(id)?id:'custom'
 const c=cases[key]
 el('caseHelp').href='/guide.html#'+key
 el('caseHelp').textContent='Understand '+(key==='DD-001'?c.name:'this case')+' ↗'
 return c
}
export function make(tag,text,cls){
 const node=document.createElement(tag)
 if(text!==undefined)node.textContent=text
 if(cls)node.className=cls
 return node
}
export function noticeView(a){
 const box=el('preview')
 box.replaceChildren(make('strong',a.exercise),make('h2','Day '+a.day+' · '+(a.component||'Software update')),make('p','Earliest publication · '+new Date(a.notBefore).toUTCString()))
 if(a.reference)box.append(make('strong',a.reference+' · '+a.severity))
 box.append(make('p',a.guidance))
 if(a.source==='https://logging.apache.org/log4j/2.x/security.html'){
   const link=make('a','Apache security guidance ↗')
   link.href=a.source;link.target='_blank';link.rel='noopener noreferrer'
   box.append(link)
 }
}

