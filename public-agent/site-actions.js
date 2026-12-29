import {facts,policy,schedule,guide} from './profiles.mjs'
import {compareWindows} from './public.mjs'
import {EVIDENCE_MAP} from './evidence.mjs'
let permitted=()=>false
export function allowComparison(check){permitted=check}
export function registerActions(registry){
 const read=(name,description,execute)=>registry.register({name,description,effect:'read',availability:'local-only',inputSchema:{type:'object',properties:{case_id:{type:'string',enum:['DD-001']}},required:['case_id'],additionalProperties:false},execute})
 if(document.body.dataset.site==='policy'){
  return read('get_public_policy','Read fictional Bank A and Fund C requirements.',()=>({
   case_id:'DD-001',
   summary:policy,
   ready:schedule.ready,
   evidence:[EVIDENCE_MAP['POLICY.bank_a'],EVIDENCE_MAP['POLICY.fund_c']]
  }))
 }
 registry.register({
  name:'get_array_guide',
  description:'Read the eight workflow steps, DD-002, custom case rules and security architecture.',
  effect:'read',
  availability:'local-only',
  inputSchema:{type:'object',properties:{},required:[],additionalProperties:false},
  execute:()=>({
   ...guide,
   log4shell:facts,
   evidence:[EVIDENCE_MAP['DD-002.summary'],EVIDENCE_MAP['CUSTOM.rules'],EVIDENCE_MAP['WORKFLOW.steps'],EVIDENCE_MAP['ARCH.boundary'],EVIDENCE_MAP['ARCH.crypto']]
  })
 })
 registry.register({
  name:'get_runtime_facts',
  description:'Read Open Agentic Web, Neuro SAN, Gemini Nano, OpenRouter and Mozilla Otari (US/EU) runtime facts.',
  effect:'read',
  availability:'local-only',
  inputSchema:{type:'object',properties:{},required:[],additionalProperties:false},
  execute:()=>({
   summary:guide.runtime,
   evidence:[EVIDENCE_MAP['RUNTIME.oawc'],EVIDENCE_MAP['RUNTIME.providers']]
  })
 })
 read('get_public_case','Read the public DD-001 case and exercise deadline.',()=>({
  case_id:'DD-001',
  summary:facts,
  target:schedule.target,
  evidence:[EVIDENCE_MAP['DD-001.summary']]
 }))
 read('compare_schedule','After consulting Org Policy read the computed timing difference.',()=>permitted()?{
  ...compareWindows(schedule.target,[schedule.ready]),
  evidence:[EVIDENCE_MAP['COMPARE.gap']]
 }:{status:'Public policy consultation required'})
}
