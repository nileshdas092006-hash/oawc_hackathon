// Only public inputs and proof points reach this process. Never pass a calendar or salt.
const {groth16}=require('./snark.cjs')
const vk=require('./dual-vk.json')
const fs=require('node:fs')
async function verify(data){
  if(data.length!==96+16+3*288)return false
  const number=(i,n=32)=>BigInt('0x'+data.subarray(i,i+n).toString('hex')).toString()
  const session=number(96,16)
  const q=21888242871839275222246405745257275088696311157297823662689037894645226208583n
  const r=21888242871839275222246405745257275088548364400416034343698204186575808495617n
  for(let i=0;i<3;i++){
    const pos=112+i*288
    const signals=[number(pos,16),number(pos+16,16),number(32*i),session,String(i)]
    const [a,b,c,d,e,f,g,h]=Array.from({length:8},(_,j)=>number(pos+32*(1+j)))
    if(BigInt(signals[2])>=r||[a,b,c,d,e,f,g,h].some(v=>BigInt(v)>=q))return false
    const proof={protocol:'groth16',curve:'bn128',pi_a:[a,b,'1'],pi_b:[[c,d],[e,f],['1','0']],pi_c:[g,h,'1']}
    if(!await groth16.verify(vk,signals,proof))return false
  }
  return true
}
verify(fs.readFileSync(0)).then(ok=>process.exit(ok?0:1),()=>process.exit(1))
