import {check,hash} from './schema.js'
import {advisory} from '../disclosure-desk/bulletin.js'
import {utc} from '../disclosure-desk/rules-engine.js'
import {verifyRoom} from './membership.js'
const json=JSON.stringify
const hex=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x)
const raw=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
export function notice(caseId,day){
 check(typeof caseId==='string'&&/^[A-Z0-9][A-Z0-9-]{2,31}$/.test(caseId)&&Number.isInteger(day)&&day>=1&&day<=90)
 const content=caseId==='DD-001'?advisory('full'):{
   exercise:caseId+' · Fictional exercise',kind:'full',guidance:'Review affected installations and verify the exercise update.'}
 return {...content,day,notBefore:utc(day)}
}
export const payload=(type,index,data)=>['dd55/'+type+'/v1',index,data]
export async function verifyRelease(receipt,room,issuer,now=Date.now()){
 const {body,dates,releases}=receipt
 const {agreement,evidence,advisory:content}=body
 const {id,caseId,day,commitment,expires}=agreement
 const {list,credential}=room
 check(id===room.id&&hex(id)&&hex(commitment)&&hex(evidence)&&list.length===room.claims.length)
 check(expires===await verifyRoom(issuer,id,list,credential,now)&&now>=Date.parse(utc(day)))
 check(json(receipt)===json({body:{agreement:{id,caseId,day,commitment,expires},evidence,advisory:notice(caseId,day)},dates,releases}))
 for(const sigs of [dates,releases])check(Array.isArray(sigs)&&sigs.length===list.length)
 for(const [i,hello] of list.entries()){
   const pub=await crypto.subtle.importKey('raw',raw(JSON.parse(hello)[0][0]),{name:'ECDSA',namedCurve:'P-256'},false,['verify'])
   for(const [type,data,s] of [['date',agreement,dates[i]],['publish',body,releases[i]]]){
     check(typeof s==='string'&&s.length===88&&await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},pub,raw(s),new TextEncoder().encode(json(payload(type,i,data)))))
   }
 }
 return hash(json(body))
}
