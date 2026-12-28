import {roles,check} from './schema.js'
export function catalog(root,i){
 const u=new URL(root)
 check(u.protocol==='https:'&&u.port&&Number.isInteger(i)&&roles[i])
 u.port=String(+u.port+i+1)
 const name=['disclosure','bank','fund','bank','fund'][i],brand=roles[i]
 const description='Check the next permitted human step for '+brand+'.'
 const manifest={brand,networks:[{name,front_man:'reviewer',hocon:'./'+name+'.network.json',description,sample_queries:['Check next step']}],
   peer_policy:{mode:'closed',deny_origins:[]},allowed_peers:[],
   llm_router:{base_url:u.origin,mock:true},actions:{version:1,module:'./site-actions.js',agentTools:['get_room_step']}}
 const network={metadata:{description},llm_config:{model_name:'local-step'},max_steps:3,tools:[
  {name:'reviewer',function:{description,parameters:{type:'object',properties:{request:{type:'string'}},required:['request']}},
    instructions:'Read the current phase with website_get_room_step. Do not infer consent, request private data or perform approvals.',tools:['website_get_room_step']},
  {name:'website_get_room_step',toolbox:'website_get_room_step'}]}
 return {origin:u.origin,manifest,network}
}
