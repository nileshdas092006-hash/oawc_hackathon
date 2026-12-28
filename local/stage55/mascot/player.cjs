// Executed only inside a single isolated MP-SPDZ player.
const fs=require('node:fs'),assert=require('node:assert/strict')
const {webcrypto:{subtle},createHash}=require('node:crypto')
const {execFileSync}=require('node:child_process')
const {groth16}=require('/opt/mp/snark.cjs')
const vk=require('/opt/mp/dual-vk.json')
const prime='21888242871839275222246405745257275088548364400416034343698204186575808495617'
const encoded=x=>Buffer.from(JSON.stringify(x))
const digest=x=>createHash('sha256').update(encoded(x)).digest('hex')
const decode=s=>Buffer.from(s,'base64')
const keyfile='/tmp/player.der'
async function main(){
 const [mode,id,count,room,host,pin]=process.argv.slice(2)
 const i=Number(id),n=Number(count)
 assert([3,4,5].includes(n)&&Number.isInteger(i)&&i>=0&&i<n)
 if(mode==='setup'){
   const pair=await subtle.generateKey({name:'RSA-OAEP',hash:'SHA-256',modulusLength:3072,publicExponent:new Uint8Array([1,0,1])},true,['encrypt','decrypt'])
   fs.writeFileSync(keyfile,Buffer.from(await subtle.exportKey('pkcs8',pair.privateKey)),{mode:0o600,flag:'wx'})
   return Buffer.from(await subtle.exportKey('spki',pair.publicKey)).toString('base64')
 }
 assert(mode==='run'&&createHash('sha256').update(fs.readFileSync('/opt/mp/dual-vk.json')).digest('hex')===pin)
 const key=await subtle.importKey('pkcs8',fs.readFileSync(keyfile),{name:'RSA-OAEP',hash:'SHA-256'},false,['decrypt'])
 fs.unlinkSync(keyfile)
 const header=encoded(['array-mascot/v1',room,n,i])
 const {wrapped,box,iv}=JSON.parse(fs.readFileSync('/tmp/request','utf8'))
 const secret=await subtle.decrypt({name:'RSA-OAEP',label:header},key,decode(wrapped))
 const aes=await subtle.importKey('raw',secret,'AES-GCM',false,['decrypt'])
 const clear=await subtle.decrypt({name:'AES-GCM',iv:decode(iv),additionalData:header},aes,decode(box))
 assert.equal(clear.byteLength,16384)
 const {days,blind,session,basis,proofs,reply}=JSON.parse(Buffer.from(clear).toString())
 const bits=(a,k)=>Array.isArray(a)&&a.length===k&&a.every(x=>x===0||x===1)
 assert(bits(days,90)&&bits(blind,192)&&/^[a-f0-9]{32}$/.test(session))
 assert(Array.isArray(proofs)&&proofs.length===n&&basis===digest([session,proofs.map(p=>p.publicSignals)]))
 const {verify}=await import('/tmp/proofs.mjs')
 for(const [slot,p] of proofs.entries())assert(await verify(groth16,vk,p,session,slot))
 const salt=BigInt('0b'+blind.reverse().join('')).toString()
 const row=[...days,salt,BigInt('0x'+session).toString(),...proofs.map(p=>p.publicSignals[2])]
 const path='Player-Data/Input-P'+i+'-0'
 fs.writeFileSync(path,row.join(' '),{mode:0o600,flag:'wx'})
 let output
 try{
  output=execFileSync('./mascot-party.x',[id,'bound-'+n,'-N',count,'-e','-OF','.','-h',host,'-pn','18600','-P',prime],
    {stdio:['ignore','pipe','ignore'],timeout:180000,encoding:'utf8'})
 }finally{fs.unlinkSync(path)}
 const matches=output.match(/DDRES=\d+/g)
 assert.equal(matches?.length,1)
 const code=Number(matches[0].slice(6))
 assert(Number.isInteger(code)&&code>=0&&code<=91)
 const response=await subtle.importKey('raw',decode(reply),'AES-GCM',false,['encrypt'])
 const sealed=await subtle.encrypt({name:'AES-GCM',iv:new Uint8Array(12),additionalData:encoded([room,i,basis])},response,Uint8Array.of(code))
 return Buffer.from(sealed).toString('base64')
}
main().then(x=>process.stdout.write(x,()=>process.exit(0)),()=>process.exit(1))
