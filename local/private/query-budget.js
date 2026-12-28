// Never spend on an unauthenticated request. Call only after all receipts,
// signatures, proofs and the common transcript have been verified.
export async function spendComparison(id) {
 if(!/^[a-f0-9]{64}$/.test(id))throw Error('Invalid approval digest')
 const db=await new Promise((resolve,reject)=>{
   const opening=indexedDB.open('dd-private-comparisons',1)
   opening.onupgradeneeded=()=>opening.result.createObjectStore('spent')
   opening.onsuccess=()=>resolve(opening.result)
   opening.onerror=()=>reject(opening.error)
   opening.onblocked=()=>reject(Error('Ledger unavailable'))
 })
 try{
   return await new Promise((resolve,reject)=>{
     const tx=db.transaction('spent','readwrite',{durability:'strict'})
     const request=tx.objectStore('spent').add(1,id)
     tx.oncomplete=()=>resolve(true)
     tx.onabort=()=>request.error?.name==='ConstraintError'?resolve(false):reject(tx.error)
   })
 }finally{db.close()}
}

