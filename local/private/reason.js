import {Parser,Store,DataFactory as F} from 'n3'
import Validator from 'rdf-validate-shacl'
import model from './model.json' with {type:'json'}
const grammar={
 min:/^(from|at least|on or after|no earlier than|starting|earliest|not before)$/,
 max:/^(through|by|on or before|no later than|at most|latest|not after|until)$/,
 before:/^(before|earlier than|strictly before)$/,
 after:/^(after|later than|strictly after|past)$/,
 skip:/^(exclude|skip|except|unavailable|avoid|block)$/
}
export function infer(phrase){
 const tokens=phrase.split(' ')
 const features=new Set([...tokens,...tokens.slice(1).map((w,i)=>tokens[i]+'_'+w)])
 const x=model.vocab.map(word=>Number(features.has(word)))
 const layer=(input,weights)=>weights[0].map((_,j)=>input.reduce((v,w,i)=>v+w*weights[i][j],0))
 const scores=layer(layer(x,model.hidden).map(Math.tanh),model.output)
 return model.labels[scores.indexOf(Math.max(...scores))]
}
export function parse(text){
 if(typeof text!=='string'||text.length>500)throw Error('Use at most 500 characters.')
 const lines=text.trim().split(/\n/).map(s=>s.trim().toLowerCase().replace(/\s+/g,' '))
 if(lines.length>20)throw Error('Use up to 20 rules.')
 return lines.map((line,i)=>{
   const m=/^([a-z ]+?) (?:day )?([1-9][0-9]?)$/.exec(line)
   if(m){
     const op=infer(m[1])
     if(grammar[op]?.test(m[1]))return {op,day:Number(m[2])}
   }
   throw Error('Review line '+(i+1)+'. Use one supported rule per line.')
 })
}
export async function shapes(ontology,rules,owner){
 const data=new Store(), n=s=>F.namedNode('urn:desk:'+s)
 const type=F.namedNode('http://www.w3.org/1999/02/22-rdf-syntax-ns#type')
 data.addQuad(n(owner),type,n('Participant'))
 rules.forEach(({day,op},i)=>{
   const node=F.blankNode('rule'+i)
   data.addQuad(node,type,n('Rule'))
   data.addQuad(node,type,n(op==='skip'?'Exclusion':'WindowBound'))
   data.addQuad(node,n('owner'),n(owner))
   data.addQuad(node,n('operator'),n(op))
   data.addQuad(node,n('day'),F.literal(String(day),F.namedNode('http://www.w3.org/2001/XMLSchema#integer')))
 })
 const report=await new Validator(new Store(new Parser().parse(ontology))).validate(data)
 if(!report.conforms)throw Error('Ontology rejected a rule. Check the operator and day range 1–90.')
}
export async function solve(ctx,rules){
 const d=ctx.Int.const('day')
 const solver=new ctx.Solver()
 try{
   solver.add(d.ge(1),d.le(90))
   for(const {op,day} of rules){
     const method={min:'ge',max:'le',before:'lt',after:'gt',skip:'neq'}[op]
     if(!method)throw Error('Unknown relation.')
     solver.add(d[method](day))
   }
   const mask=new Uint8Array(90)
   for(;;){
     const status=await solver.check()
     if(status==='unsat')break
     if(status!=='sat')throw Error('Solver could not establish eligibility.')
     const v=Number(solver.model().eval(d).value())
     if(v<1||v>90||mask[v-1])throw Error('Invalid solver result.')
     mask[v-1]=1
     solver.add(d.neq(v))
   }
   // Check the solver's complete result against the approved rule vocabulary.
   for(let day=1;day<=90;day++){
     const matches=rules.every(({op,day:d})=>({min:day>=d,max:day<=d,before:day<d,after:day>d,skip:day!==d})[op]===true)
     if(Boolean(mask[day-1])!==matches)throw Error('Calendar validation failed.')
   }
   if(!mask.some(Boolean))throw Error('Conflicting constraints. No date satisfies every rule.')
   if(mask.reduce((s,x)=>s+x)<5)throw Error('Too narrow. This demo requires at least five eligible days.')
   return mask
 }finally{solver.release()}
}
