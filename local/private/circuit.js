import {differences} from './binding.js'
// Bristol circuit for three 90-bit inputs. The signed mode selects feasibility or the first common day.
export function circuit(signals=null,selectDay=false,bargain=null,calendars=null,pinned=0,parties=3){
 if(!Number.isInteger(parties)||parties<3||parties>5||(parties!==3&&(!signals||(bargain&&bargain.release!==true)||calendars)))throw Error('Unsupported roster')
 if(selectDay&&signals===null)throw Error("Date mode requires commitments")
 const bound=signals!==null
 const stride=calendars?564:282
 const width=bound?stride*parties:270
 const gates=[]
 const gate=(a,b,op)=>{const out=width+gates.length;gates.push([2,1,a,b,out,op].join(' '));return out}
 const zero=-1,one=-2
 const inv=x=>{
   if(x===zero)return one
   if(x===one)return zero
   const out=width+gates.length
   gates.push([1,1,x,out,'INV'].join(' '))
   return out
 }
 const and=(a,b)=>a===zero||b===zero?zero:a===one?b:b===one||a===b?a:gate(a,b,'AND')
 const xor=(a,b)=>a===b?zero:a===zero?b:b===zero?a:a===one?inv(b):b===one?inv(a):gate(a,b,'XOR')
 const or=(a,b)=>xor(xor(a,b),and(a,b))
 function reduce(bits,fn){
   while(bits.length>1){
     const next=[]
     for(let i=0;i<bits.length;i+=2)next.push(i+1<bits.length?fn(bits[i],bits[i+1]):bits[i])
     bits=next
   }
   return bits[0]
 }
 if(bargain?.release===true){
   if(!bound||signals.length!==parties)throw Error('Missing proofs')
   const bad=reduce(differences(signals,{and,xor,one,zero,stride}),or)
   const i=bargain.strict?1:0
   const pass=reduce(Array.from({length:parties},(_,r)=>r*stride+i),and)
   const z=gate(0,0,'XOR')
   const ready=and(inv(bad),pass)
   // Bristol outputs must occupy the final two wires.
   gate(bad,z,'XOR')
   gate(ready,z,'XOR')
   return [gates.length+' '+(width+gates.length),width+' 0 2','',...gates].join('\n')
 }
 if(bargain){
   if(!bound||signals.length!==3||!Number.isInteger(bargain.rounds)||bargain.rounds<1||bargain.rounds>10)throw Error('Invalid negotiation')
   const bad=reduce(differences(signals,{and,xor,one,zero,stride}),or)
   const choices=bargain.exploited||bargain.priority==='protection'?[2,1,0]:bargain.priority==='balanced'?[1,2,0]:bargain.severity>=bargain.urgentAt?[2,1,0]:[0,1,2]
   let taken=zero
   const winners=[zero,zero,zero]
   for(let r=0;r<bargain.rounds;r++)for(const i of choices){
     const pos=r*3+2-i
     const common=and(and(pos,stride+pos),stride*2+pos)
     winners[i]=or(winners[i],and(inv(taken),common))
     taken=or(taken,common)
   }
   const z=gate(0,0,'XOR')
   if(calendars){
     // Private target day at wires 30..36, then the original Groth16-bound calendar.
     const choose=(bit,a,b)=>a.map((v,i)=>xor(b[i],and(bit,xor(v,b[i]))))
     const constant=n=>Array.from({length:7},(_,i)=>n&(1<<i)?one:zero)
     function less(a,b){
       let lt=zero
       for(let i=0;i<a.length;i++)lt=xor(lt,and(xor(a[i],b[i]),xor(lt,b[i])))
       return lt
     }
     function subtract(a,b){
       let borrow=zero
       return a.map((v,i)=>{
         const bit=xor(xor(v,b[i]),borrow)
         borrow=xor(borrow,and(xor(v,b[i]),xor(borrow,b[i])))
         return bit
       })
     }
     const ideals=[0,1,2].map(i=>Array.from({length:7},(_,j)=>i*stride+30+j))
     const [x,y,k]=ideals,order=less(x,y)
     const lo=choose(order,x,y),hi=choose(order,y,x)
     const median=choose(less(k,lo),lo,choose(less(hi,k),hi,k))
     const invalid=reduce([bad,...differences(calendars,{and,xor,one,zero,stride,offset:282}),
       ...ideals.map(t=>or(less(t,constant(1)),less(constant(90),t)))],or)
     const days=[]
     for(let d=1;d<=90;d++){
       const pos=281+d,day=constant(d)
       const allowed=d>=bargain.minDay&&d<=(bargain.exploited?bargain.emergency:bargain.deadline)&&(!pinned||pinned===d)
       const available=allowed?and(and(pos,stride+pos),stride*2+pos):zero
       const dist=choose(less(day,median),subtract(median,day),subtract(day,median))
       days.push({day,score:choose(available,dist,constant(127))})
     }
     const best=reduce(days,(a,b)=>{
       const right=less(b.score,a.score)
       return {day:choose(right,b.day,a.day),score:choose(right,b.score,a.score)}
     })
     const reveal=and(inv(invalid),and(taken,less(best.score,constant(127))))
     for(const w of [invalid,...[...winners,...best.day].map(x=>and(reveal,x))])gate(w,z,'XOR')
     return [gates.length+' '+(width+gates.length),width+' 0 11','',...gates].join('\n')
   }
   for(const w of [bad,...winners.map(x=>and(inv(bad),x))])gate(w,z,'XOR')
   return [gates.length+' '+(width+gates.length),'846 0 4','',...gates].join('\n')
 }
 // Add the bit counts in a balanced tree. Reject sparse inputs inside MPC too.
 function enough(row){
   let counts=row.map(x=>[x])
   while(counts.length>1){
     const next=[]
     for(let i=0;i<counts.length;i+=2){
       if(!counts[i+1]){next.push(counts[i]);continue}
       const a=counts[i],b=counts[i+1],sum=[]
       let carry
       for(let j=0;j<a.length;j++){
         if(b[j]===undefined){
           sum.push(xor(a[j],carry));carry=and(a[j],carry)
         }else{
           const t=xor(a[j],b[j])
           sum.push(j?xor(t,carry):t)
           carry=j?xor(and(a[j],b[j]),and(t,carry)):and(a[j],b[j])
         }
       }
       next.push([...sum,carry])
     }
     counts=next
   }
   const v=counts[0]
   return or(reduce(v.slice(3),or),and(v[2],or(v[0],v[1])))
 }
 const wire=i=>bound?Math.floor(i/90)*282+i%90:i
 const rows=Array.from({length:parties},(_,i)=>90*i).map(base=>Array.from({length:90},(_,i)=>wire(base+i)))
 const valid=reduce(rows.map(enough),and)
 const matches=Array.from({length:90},(_,i)=>reduce(rows.map(row=>row[i]),and))
 const result=and(valid,reduce(matches,or))
 if(bound){
   if(signals.length!==parties)throw Error('One proof per member required')
   // Reject 1..4 shared days for any pair. Never open an individual pair count.
   const narrow=rows.flatMap((_,i)=>rows.slice(i+1).map((_,j)=>[i,i+j+1])).map(([a,b])=>{
     const pair=rows[a].map((x,j)=>and(x,rows[b][j]))
     return and(reduce(pair,or),inv(enough(pair)))
   })
   if(parties>3)narrow.push(and(reduce(matches,or),inv(enough(matches))))
   const bad=reduce([inv(valid),...narrow,...differences(signals,{and,xor,one,zero})],or)
   const ok=inv(bad)
   let outputs=[and(result,ok)]
   if(selectDay){
     // Balanced priority encoder. Choose a day from the left block when possible.
     const best=reduce(matches.map((hit,i)=>({hit,day:Array.from({length:7},(_,j)=>((i+1)>>j)&1?hit:zero)})),
       (a,b)=>({hit:or(a.hit,b.hit),day:a.day.map((x,j)=>xor(x,and(inv(a.hit),b.day[j])))}))
     outputs=best.day.map(w=>and(ok,w))
   }
   const z=gate(0,0,'XOR')
   for(const value of [bad,...outputs])gate(value,z,'XOR')
 }
 return [gates.length+' '+(width+gates.length),bound?width+(selectDay?' 0 8':' 0 2'):'270 0 1','',...gates].join('\n')
}
