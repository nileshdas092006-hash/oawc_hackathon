import {facts} from './profiles.mjs'
export function registerActions(registry){
 registry.register({name:'get_public_case',description:'Read the public case and exercise deadline.',effect:'read',availability:'local-only',inputSchema:{type:'object',properties:{},additionalProperties:false},execute:()=>({case_id:'DD-001',summary:facts})})
}
