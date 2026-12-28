// Single-block SHA-256 for the 416-bit Circom witness. Word arrays are little endian.
const K='428a2f98 71374491 b5c0fbcf e9b5dba5 3956c25b 59f111f1 923f82a4 ab1c5ed5 d807aa98 12835b01 243185be 550c7dc3 72be5d74 80deb1fe 9bdc06a7 c19bf174 e49b69c1 efbe4786 0fc19dc6 240ca1cc 2de92c6f 4a7484aa 5cb0a9dc 76f988da 983e5152 a831c66d b00327c8 bf597fc7 c6e00bf3 d5a79147 06ca6351 14292967 27b70a85 2e1b2138 4d2c6dfc 53380d13 650a7354 766a0abb 81c2c92e 92722c85 a2bfe8a1 a81a664b c24b8b70 c76c51a3 d192e819 d6990624 f40e3585 106aa070 19a4c116 1e376c08 2748774c 34b0bcb5 391c0cb3 4ed8aa4a 5b9cca4f 682e6ff3 748f82ee 78a5636f 84c87814 8cc70208 90befffa a4506ceb bef9a3f7 c67178f2'.split(' ')
export function bits(n,width){
 const s=BigInt(n).toString(2).padStart(width,'0')
 if(!/^[01]+$/.test(s)||s.length!==width)throw Error('Invalid public signal')
 return Array.from(s,Number)
}
export function differences(signals,{and,xor,one,zero,stride=282,offset=0}){
 const constant=x=>x?one:zero
 const word=h=>bits('0x'+h,32).reverse().map(constant)
 const init='6a09e667 bb67ae85 3c6ef372 a54ff53a 510e527f 9b05688c 1f83d9ab 5be0cd19'.split(' ').map(word)
 const add=(a,b)=>{
   let c=zero
   return a.map((x,i)=>{
     const y=b[i],v=xor(x,c),out=xor(v,y)
     if(i<31)c=xor(c,and(v,xor(y,c)))
     return out
   })
 }
 const sum=(...xs)=>xs.reduce(add)
 const sigma=(a,r,s,t)=>a.map((_,i)=>xor(xor(a[(i+r)%32],a[(i+s)%32]),t<0?(a[i-t]??zero):a[(i+t)%32]))
 return signals.flatMap(([hi,lo,session,role],r)=>{
   if(String(r)!==role)throw Error('Unexpected role')
   const wires=Array.from({length:282},(_,i)=>stride*r+offset+i)
   wires.push(...[...bits(session,128),...bits(role,6),1,...bits(416,95)].map(constant))
   const w=Array.from({length:16},(_,i)=>wires.slice(i*32,i*32+32).reverse())
   let [a,b,c,d,e,f,g,h]=init
   for(let i=0;i<64;i++){
     if(i>=16)w.push(sum(w[i-16],sigma(w[i-15],7,18,-3),w[i-7],sigma(w[i-2],17,19,-10)))
     const ch=e.map((x,j)=>xor(g[j],and(x,xor(f[j],g[j]))))
     const maj=a.map((x,j)=>xor(x,and(xor(x,b[j]),xor(x,c[j]))))
     const u=sum(h,sigma(e,6,11,25),ch,word(K[i]),w[i])
     const v=sum(sigma(a,2,13,22),maj)
     ;[a,b,c,d,e,f,g,h]=[add(u,v),a,b,c,add(d,u),e,f,g]
   }
   const expected=[...bits(hi,128),...bits(lo,128)]
   return [a,b,c,d,e,f,g,h].flatMap((a,i)=>add(a,init[i]).reverse()).map((x,i)=>xor(x,constant(expected[i])))
 })
}
