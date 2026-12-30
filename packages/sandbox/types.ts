import type {Credential} from '../sdk/index.ts'
export const banks={LUM:'Lumen Sim',ORB:'Orbit Sim',FER:'Fern Sim'} as const
export type Bank=keyof typeof banks
export type Account={id:string,bank:Bank,opening:number,balance:number}
export type Payment={id:string,sender:string,recipient:string,amount:number,at:number,status:'settled'|'declined',reason:string|null}
export type Entry={payment:string,account:string,bank:Bank,delta:number}
export type Signed={version:2,issuer:Bank,transaction:string,senderCommitment:string,recipientCommitment:string,
 amountMinor:number,timestamp:number,status:'settled',holderBinding:string,signature:Credential}
export type Command={action:'create',bank:Bank,key:string}|{action:'transfer',sender:string,recipient:string,amount:number,key:string}|{action:'select',id:string}|{action:'verify',id:string}
export type Snapshot={banks:typeof banks,seed:number,accounts:Account[],payments:Payment[],entries:Entry[],selected:string|null,reconciled:boolean,events:{kind:string,ref:string,at:number}[]}
export class InputError extends Error{}
export function parse(raw:unknown):Command{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new InputError('Expected a command.')
 const r=raw as Record<string,unknown>
 const exact=(names:string)=>Object.keys(r).sort().join(' ')===names
 const {action,key,id,bank,sender,recipient,amount}=r
 if((action==='select'||action==='verify')&&exact('action id')&&typeof id==='string'&&/^TX-[0-9a-f]{32}$/.test(id))return {action,id}
 if(typeof key!=='string'||!/^[-a-zA-Z0-9]{12,80}$/.test(key))throw new InputError('Invalid request key.')
 if(action==='create'&&exact('action bank key')&&typeof bank==='string'&&Object.hasOwn(banks,bank))return {action,bank:bank as Bank,key}
 if(action==='transfer'&&exact('action amount key recipient sender')){
  const valid=(v:unknown):v is string=>typeof v==='string'&&/^sim:\/\/(LUM|ORB|FER)\/[a-f0-9]{12}$/.test(v)
  if(!valid(sender)||!valid(recipient)||sender===recipient)throw new InputError('Choose two distinct sandbox accounts.')
  if(typeof amount!=='number'||!Number.isSafeInteger(amount)||amount<1||amount>100000000)throw new InputError('Amount must be 1–100,000,000 integer minor units.')
  return {action,sender,recipient,amount,key}
 }
 throw new InputError('Invalid command or bank.')
}
