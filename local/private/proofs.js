export function inputs(days,session,role){
 const blind=Array.from(crypto.getRandomValues(new Uint8Array(192)),n=>n&1)
 return {days:Array.from(days),blind,session:BigInt('0x'+session).toString(),role}
}
export async function verify(zk,vk,packet,session,role){
 const s=packet?.publicSignals
 if(!Array.isArray(s)||s.length!==5||
   !s.every(x=>typeof x==='string'&&/^(0|[1-9][0-9]{0,76})$/.test(x))||
   BigInt(s[0])>=2n**128n||BigInt(s[1])>=2n**128n||
   BigInt(s[2])>=21888242871839275222246405745257275088548364400416034343698204186575808495617n||
   s[3]!==BigInt('0x'+session).toString()||s[4]!==String(role))return false
 return zk.verify(vk,s,packet.proof)
}
