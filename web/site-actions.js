let read
export function install(fn){
 if(read)throw Error('Already connected')
 read=fn
}
export function registerActions(actions){
 actions.register({name:'get_room_step',description:'Read the current review step only.',availability:'local-only',effect:'read',
 inputSchema:{type:'object',properties:{},additionalProperties:false},
 execute:()=>read()})
}
