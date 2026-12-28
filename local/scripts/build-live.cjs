const fs=require('node:fs')
const cp=require('node:child_process')
fs.copyFileSync('private/public/dual-vk.json','private/mascot/dual-vk.json')
fs.writeFileSync('private/mascot/snark.cjs',fs.readFileSync('node_modules/snarkjs/build/snarkjs.min.js','utf8')+'\nmodule.exports=snarkjs;\n')
const values=require('../node_modules/poseidon-lite/constants/4.js').default
const decode=require('../node_modules/poseidon-lite/poseidon/unstringify.js').default
fs.writeFileSync('private/mascot/poseidon.json',JSON.stringify(decode(values),(_,v)=>typeof v==='bigint'?String(v):v))
cp.execFileSync('docker',['build','--pull=false','-t','dd-openfhe:1','benchmarks/openfhe'],{stdio:'inherit',windowsHide:true})
cp.execFileSync('docker',['build','--pull=false','-t','desk-live:1','private/mascot'],{stdio:'inherit',windowsHide:true})
const image=cp.execFileSync('docker',['image','inspect','--format','{{.Id}}','desk-live:1'],{encoding:'utf8',windowsHide:true}).trim()
if(!/^sha256:[a-f0-9]{64}$/.test(image))throw Error('Missing image')
fs.writeFileSync('private/live-image.json',JSON.stringify({image})+'\n')
