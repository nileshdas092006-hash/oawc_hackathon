// Bounded allow/deny filter interpreter. No dynamic code or networking.
export function execute(program){
 if(!Array.isArray(program)||program.length!==4||!program.every(n=>Number.isInteger(n)&&n>=0&&n<=3))throw Error('Bad filter')
 const run=t=>program.reduce((allow,op)=>[allow,allow&&t!==0,allow&&t===1,true][op],true)
 const basic=!run(0)&&run(1)
 return [Number(basic),Number(basic&&run(2))]
}
export function witness(program,scope,role){
 const blind=Array.from(crypto.getRandomValues(new Uint8Array(192)),b=>b&1)
 const session=BigInt('0x'+scope.slice(0,32)).toString()
 const bits=new Uint8Array(282)
 bits.set(execute(program))
 bits.set(blind,90)
 return {input:{program,blind,session,role},bits}
}
export async function validateProof(zk,key,packet,scope,i){
 const s=packet.publicSignals
 if(!Array.isArray(s)||s.length!==5||!s.every(x=>typeof x==='string'&&/^(0|[1-9][0-9]{0,76})$/.test(x))||
 s[4]!==String(i)||s[3]!==BigInt('0x'+scope.slice(0,32)).toString()||
 BigInt(s[0])>=2n**128n||BigInt(s[1])>=2n**128n||!await zk.verify(key,s,packet.proof))throw Error('Invalid test receipt')
 return [s[0],s[1],s[3],s[4]]
}
