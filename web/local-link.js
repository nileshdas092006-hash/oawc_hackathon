// Optional same-machine path. Only sealed packets leave the worker.
export function link(worker,slot,n,stop){
 const peers=new Map()
 let ended=false
 function abort(){if(ended)return;close();stop()}
 function close(){
  ended=true
  for(const {pc,port} of peers.values()){port.close();pc.close()}
 }
 const check=ok=>{if(!ok)throw Error('Local transport unavailable')}
 function validate(desc){
  check(['offer','answer'].includes(desc.type)&&desc.sdp.length<12000)
  const lines=desc.sdp.split(/\r?\n/)
  check(lines.filter(x=>x.startsWith('m=')).length===1&&lines.some(x=>x.startsWith('m=application ')))
  check(lines.filter(x=>x.startsWith('c=')).every(x=>/^c=IN IP4 (0\.0\.0\.0|127\.0\.0\.1)$/.test(x)))
  const candidates=lines.filter(x=>x.startsWith('a=candidate:'))
  check(candidates.length>0&&candidates.length<=16)
  for(const c of candidates)check(/^a=candidate:\S+ 1 udp \d+ [a-f0-9-]+\.local \d+ typ host(?: (?:generation|network-id|network-cost) \d+)*$/i.test(c))
 }
 async function setup(i,remote){
  check(Number.isInteger(i)&&i>=0&&i<n&&i!==slot&&!ended)
  if(remote)validate(remote)
  if(peers.has(i)){
   check(slot<i&&remote.type==='answer')
   await peers.get(i).pc.setRemoteDescription(remote)
   return
  }
  check(slot<i?!remote:remote?.type==='offer')
  const pc=new RTCPeerConnection({iceServers:[]})
  const dc=pc.createDataChannel('sealed',{negotiated:true,id:0,ordered:true})
  const {port1:port,port2}=new MessageChannel()
  peers.set(i,{pc,port})
  dc.binaryType='arraybuffer'
  dc.onclose=dc.onerror=abort
  dc.onopen=()=>worker.postMessage({action:'linked',i},[port2])
  let parts=[],total=0,queue=[],queued=0,received=0
  dc.onmessage=e=>{
   try{
    const a=new Uint8Array(e.data)
    total+=a.length-1;received+=a.length-1
    check(a.length>1&&a.length<=49153&&a[0]<2&&total<=10485760&&received<=536870912)
    parts.push(a.subarray(1))
    if(a[0])return
    const bytes=new Uint8Array(total)
    let at=0
    for(const part of parts){bytes.set(part,at);at+=part.length}
    parts=[];total=0
    port.postMessage(bytes.buffer,[bytes.buffer])
   }catch{abort()}
  }
  function flush(){
   try{
    while(queue.length&&dc.bufferedAmount<2097152){
     const chunk=queue.shift()
     queued-=chunk.byteLength
     dc.send(chunk)
    }
   }catch{abort()}
  }
  dc.bufferedAmountLowThreshold=524288
  dc.onbufferedamountlow=flush
  port.onmessage=e=>{
   try{
    const bytes=new Uint8Array(e.data)
    check(bytes.length<=10485760&&queued+bytes.length<=100663296)
    for(let k=0;k<bytes.length;k+=49152){
     const part=bytes.subarray(k,k+49152),chunk=new Uint8Array(part.length+1)
     chunk[0]=Number(k+part.length<bytes.length);chunk.set(part,1)
     queue.push(chunk);queued+=chunk.length
    }
    flush()
   }catch{abort()}
  }
  if(remote)await pc.setRemoteDescription(remote)
  await pc.setLocalDescription()
  if(pc.iceGatheringState!=='complete')await new Promise((ok,no)=>{
   const timer=setTimeout(no,12000)
   pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete'){clearTimeout(timer);ok()}}
  })
  const desc=pc.localDescription.toJSON()
  validate(desc)
  worker.postMessage({action:'signal',i,desc})
 }
 return {close,handle:d=>setup(d.i,d.desc).catch(abort)}
}
