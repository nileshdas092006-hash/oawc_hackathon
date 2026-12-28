// Defense in depth for the current browser profile. A cleared profile resets the budget.
export async function reserveCase(id,now=Date.now()){
 const db=await new Promise((ok,fail)=>{
   const r=indexedDB.open('dd55-query-window',1)
   r.onupgradeneeded=()=>r.result.createObjectStore('cases')
   r.onsuccess=()=>ok(r.result)
   r.onerror=r.onblocked=()=>fail(Error('Budget unavailable'))
 })
 try{
   return await new Promise((ok,fail)=>{
     const tx=db.transaction('cases','readwrite',{durability:'strict'})
     const table=tx.objectStore('cases'),read=table.get(id)
     read.onsuccess=()=>{
       const recent=(read.result||[]).filter(t=>t>now-86400000)
       if(recent.length>=3||recent.some(t=>t>now))return tx.abort()
       table.put([...recent,now],id)
     }
     tx.oncomplete=()=>ok(true)
     tx.onabort=()=>fail(Error('Budget unavailable'))
   })
 }finally{db.close()}
}
