import {institution} from '../sandbox/bank.ts'
import {banks,parse} from '../sandbox/types.ts'
import {paymentInput} from '../sandbox/membership.ts'
import {signingEngine} from '../sdk/sign.ts'

const ids=Object.keys(banks)
const hex=n=>Buffer.from(crypto.getRandomValues(new Uint8Array(n))).toString('hex')
function account(bank){
 const id='sim://'+bank+'/'+hex(6)
 return {id,bank,opening:100000,balance:100000,holder:hex(31)}
}
function fresh(){
 return {banks,accounts:ids.map(account),keys:ids.map(()=>hex(32)),context:BigInt('0x'+hex(31)).toString(),
  payments:[],entries:[],events:[],selected:null,receipts:[],pending:null,credentials:{},requests:{}}
}
function journal(s,kind,ref){
 s.events.unshift({kind,ref,at:Date.now()})
 s.events.length=Math.min(30,s.events.length)
}
function view(s){
 const {payments,entries,events,selected}=s
 const accounts=s.accounts.map(({holder,...a})=>a)
 const reconciled=accounts.every(a=>a.balance===a.opening+entries.reduce((n,e)=>n+(e.account===a.id?e.delta:0),0))
 return {accounts,banks,payments,entries,events,selected,reconciled}
}
function find(s,id){
 const a=s.accounts.find(a=>a.id===id)
 if(!a)throw Error('Unknown account.')
 return a
}
function issueTools(s,ed){
 return ids.map((id,i)=>institution(ed,id,Buffer.from(s.keys[i],'hex')))
}
async function transfer(s,cmd){
 const a=find(s,cmd.sender),b=find(s,cmd.recipient)
 const id='TX-'+hex(16),amount=cmd.amount,ok=a.balance>=amount
 const p={id,sender:a.id,recipient:b.id,amount,at:Date.now(),status:ok?'settled':'declined',reason:ok?null:'Insufficient funds'}
 if(ok){
  const issuer=issueTools(s,await signingEngine())[ids.indexOf(a.bank)]
  s.credentials[id]=issuer.issue(p,a.holder)
  for(const [owner,delta] of [[a,-amount],[b,amount]]){
   owner.balance+=delta
   s.entries.push({payment:id,account:owner.id,bank:owner.bank,delta})
  }
 }
 s.payments.unshift(p)
 journal(s,p.status,id)
 return {id}
}
async function prepare(s,id){
 const p=s.payments.find(t=>t.id===id)
 if(p?.status!=='settled')throw Error('Select a settled payment.')
 const a=find(s,p.sender),ed=await signingEngine(),issuers=issueTools(s,ed)
 const credential=s.credentials[id]
 if(!issuers[ids.indexOf(a.bank)].verify(p,a.holder,credential))throw Error('Receipt signature mismatch.')
 return {credential,p,...paymentInput(ed,issuers.map(i=>i.publicKey),p,a.holder,credential)}
}
async function command(s,raw){
 const cmd=parse(raw)
 if(cmd.action==='verify'||cmd.action==='select'){
  const {credential,p}=await prepare(s,cmd.id)
  if(cmd.action==='verify')return {id:p.id,credential,verified:true}
  if(p.receipt)throw Error('Already reported.')
  if(s.selected!==p.id)s.pending=null
  s.selected=p.id
  return {id:p.id}
 }
 const prior=s.requests[cmd.key]
 if(prior){
  if(prior.body!==JSON.stringify(cmd))throw Error('Request key conflict.')
  return {...prior.result,replay:true}
 }
 if(s.accounts.length>=25&&cmd.action==='create'||s.payments.length>=100)throw Error('Session limit reached. Start a new sandbox.')
 let result
 if(cmd.action==='create'){
  const a=account(cmd.bank)
  s.accounts.push(a);journal(s,'account.created',a.id)
  result={id:a.id}
 }else result=await transfer(s,cmd)
 s.requests[cmd.key]={body:JSON.stringify(cmd),result}
 return result
}
const stage=stage=>self.postMessage({stage})
async function proof(s,action,id){
 if(!id||s.selected!==id)throw Error('Select the payment again.')
 stage('Credential selected')
 const {inputs,subject,nullifier,p}=await prepare(s,id)
 if(p.receipt||s.receipts.some(r=>r.report.publicSignals[0]===nullifier))throw Error('Already reported.')
 if(!self.snarkjs)importScripts('/zk/snarkjs.min.js')
 const {groth16,wtns}=self.snarkjs
 let data=s.pending
 if(action==='prove'){
  stage('Preparing witness')
  const witness={type:'mem'}
  const begin=performance.now()
  await wtns.calculate({...inputs,context:s.context},'/zk/payment.wasm',witness)
  stage('Witness prepared')
  stage('Circuit executed')
  const start=performance.now()
  stage('Generating proof')
  const report=await groth16.prove('/zk/payment.zkey',witness,undefined,{singleThread:true})
  data={report,witnessMs:Math.round(start-begin),proveMs:Math.round(performance.now()-start),bytes:JSON.stringify(report.proof).length}
  stage('Proof generated')
 }
 if(!data)throw Error('Generate a proof first.')
 const {publicSignals:v,proof}=data.report
 if(v.length!==5||v[0]!==nullifier||v[1]!==subject||v[3]!==inputs.root||v[4]!==s.context)throw Error('Proof scope mismatch.')
 stage('Verifying proof')
 const key=await (await fetch('/zk/payment.json')).json()
 const start=performance.now()
 if(!await groth16.verify(key,v,proof))throw Error('Proof rejected.')
 if(action==='restore')return data
 data.verifyMs=Number((performance.now()-start).toFixed(2))
 stage('Proof verified')
 if(action==='prove'){s.pending=data;return data}
 const receipt={...data,id:'R-'+hex(8),tx:'demo-'+hex(16),at:Date.now(),status:'Verified in browser',review:'Session only'}
 p.receipt=receipt.id
 s.receipts.unshift(receipt);s.pending=null;s.selected=null
 journal(s,'report.saved',receipt.id)
 stage('Report submitted')
 return receipt
}
self.onmessage=async({data:{state,op,cmd}})=>{
 try{
  const s=state||fresh()
  let value
  if(op==='lab'){
   if(s.pending)await proof(s,'restore',s.selected)
   value={draft:s.payments.find(p=>p.id===s.selected)||null,pending:s.pending,receipts:s.receipts}
  }else if(op==='prove'||op==='submit')value=await proof(s,op,cmd.id)
  else if(cmd){
   const result=await command(s,cmd)
   value={result,state:view(s)}
   if(!value.state.reconciled)throw Error('Ledger mismatch.')
  }else value=view(s)
  self.postMessage({value,state:s})
 }catch(e){self.postMessage({error:e.message||'Browser operation failed.'})}
}
