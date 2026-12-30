import {randomBytes} from 'node:crypto'
import {signer} from '../sdk/sign.ts'
import type {Bank,Payment,Signed} from './types.ts'

const encode=(s:string)=>BigInt('0x'+Buffer.from(s).toString('hex'))
export function institution(ed:any,id:Bank,key:Buffer){
 const bank=signer(ed,key)
 const hash=(...values:bigint[])=>BigInt(ed.babyJub.F.toObject(ed.poseidon(values)))
 function fields(p:Payment,holder:string){
  if(p.status!=='settled'||!p.sender.startsWith('sim://'+id+'/'))throw Error('Issuer or status mismatch')
  return {version:2 as const,issuer:id,transaction:p.id,
   senderCommitment:String(hash(201n,encode(p.sender))),recipientCommitment:String(hash(201n,encode(p.recipient))),
   amountMinor:p.amount,timestamp:p.at,status:p.status,holderBinding:String(hash(202n,BigInt('0x'+holder)))}
 }
 function reference(f:ReturnType<typeof fields>){
  return hash(203n,BigInt(f.version),encode(f.issuer),BigInt('0x'+f.transaction.slice(3)),
   BigInt(f.senderCommitment),BigInt(f.timestamp),1n,BigInt(f.holderBinding))
 }
 return {
  publicKey:{ax:bank.ax,ay:bank.ay},
  issue(p:Payment,holder:string):Signed{
   const f=fields(p,holder)
   return {...f,signature:bank.sign(reference(f),BigInt(p.amount),BigInt(f.recipientCommitment))}
  },
  verify(p:Payment,holder:string,c:Signed){
   try{
    const f=fields(p,holder),sig=c.signature
    return Object.entries(f).every(([k,v])=>c[k as keyof Signed]===v)
     &&sig.amount===String(p.amount)&&sig.subject===f.recipientCommitment&&sig.ref===String(reference(f))&&bank.verify(sig)
   }catch{return false}
  }
 }
}
export const freshHolder=()=>randomBytes(31).toString('hex')
