import type {Bank,Payment,Signed} from './types.ts'
import {banks} from './types.ts'

type Key={ax:string,ay:string}
const encode=(s:string)=>BigInt('0x'+Buffer.from(s).toString('hex'))
export function membership(ed:any,keys:Key[],issuer:Bank){
 const hash=(...v:bigint[])=>BigInt(ed.babyJub.F.toObject(ed.poseidon(v)))
 const ids=Object.keys(banks)
 const i=ids.indexOf(issuer)
 if(i<0||keys.length!==3)throw Error('Unknown institution')
 const leaves=keys.map((key,j)=>hash(204n,encode(ids[j]),BigInt(key.ax),BigInt(key.ay)))
 leaves.push(0n)
 const pairs=[hash(leaves[0],leaves[1]),hash(leaves[2],leaves[3])]
 return {root:String(hash(...pairs)),side:[i%2,i>>1],path:[String(leaves[i^1]),String(pairs[(i>>1)^1])]}
}

export function paymentTag(ed:any,issuer:string,id:string){
 return String(ed.babyJub.F.toObject(ed.poseidon([205n,encode(issuer),BigInt('0x'+id.slice(3))])))
}
export function paymentInput(ed:any,keys:Key[],p:Payment,secret:string,c:Signed){
 const {ax,ay,rx,ry,s,amount}=c.signature
 const tx=BigInt('0x'+p.id.slice(3))
 const issuer=encode(c.issuer)
 const nullifier=paymentTag(ed,c.issuer,p.id)
 const inputs={...membership(ed,keys,c.issuer),issuer:String(issuer),tx:String(tx),ax,ay,rx,ry,s,amount,
   sender:String(encode(p.sender)),recipient:String(encode(p.recipient)),timestamp:String(p.at),holder:String(BigInt('0x'+secret))}
 return {inputs,nullifier,subject:c.recipientCommitment}
}
