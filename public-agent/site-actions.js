import {facts,policy,schedule,guide} from './profiles.mjs'
import {compareWindows} from './public.mjs'
let permitted=()=>false
export function allowComparison(check){permitted=check}
export function registerActions(registry){
 const read=(name,description,execute)=>registry.register({name,description,effect:'read',availability:'local-only',inputSchema:{type:'object',properties:{case_id:{type:'string',enum:['DD-001']}},required:['case_id'],additionalProperties:false},execute})
 if(document.body.dataset.site==='policy')return read('get_public_policy','Read fictional Bank A and Fund C requirements.',()=>({case_id:'DD-001',summary:policy,ready:schedule.ready}))
 registry.register({name:'get_array_guide',description:'Read the eight workflow steps, DD-002, custom case rules and public architecture.',effect:'read',availability:'local-only',inputSchema:{type:'object',properties:{},required:[],additionalProperties:false},execute:()=>({...guide,log4shell:facts})})
 read('get_public_case','Read the public case and exercise deadline.',()=>({case_id:'DD-001',summary:facts,target:schedule.target}))
 read('compare_schedule','After consulting Org Policy read the computed timing difference.',()=>permitted()?compareWindows(schedule.target,[schedule.ready]):{status:'Public policy consultation required'})
}
