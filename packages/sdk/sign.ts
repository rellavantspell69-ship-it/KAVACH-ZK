import {buildEddsa} from 'circomlibjs'
import type {Credential} from './index.ts'

let engine:Promise<any>|undefined
export function signingEngine(){ return engine??=buildEddsa() as Promise<any> }

export function signer(ed:any,key:Buffer){
 const F=ed.babyJub.F
 const decimal=(v:Uint8Array):string=>F.toObject(v).toString()
 const pub=ed.prv2pub(key)
 const [ax,ay]=pub.map(decimal) as string[]
 return {
  ax,ay,
  sign(ref:bigint,amount:bigint,subject:bigint):Credential{
   const {R8,S}=ed.signPoseidon(key,ed.poseidon([101n,ref,amount,subject]))
   return {ax,ay,ref:String(ref),amount:String(amount),subject:String(subject),
    rx:decimal(R8[0]),ry:decimal(R8[1]),s:String(S)}
  },
  verify(c:Credential){
   if(c.ax!==ax||c.ay!==ay)return false
   const coords=[c.rx,c.ry].map(v=>F.e(BigInt(v)))
   if(decimal(coords[0])!==c.rx||decimal(coords[1])!==c.ry||!/^\d+$/.test(c.s))return false
   return ed.verifyPoseidon(ed.poseidon([101n,BigInt(c.ref),BigInt(c.amount),BigInt(c.subject)]),
     {R8:coords,S:BigInt(c.s)},pub) as boolean
  }
 }
}
