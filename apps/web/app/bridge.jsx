'use client'
import {hosted,perform,readLab} from './runtime'
import {ProofFormation} from './kinetics/proof'
import {announce,emit} from './kinetics/core'
import {useState,useEffect,useRef} from 'react'
import {ArrowUpRight,ShieldCheck,ScanLine} from 'lucide-react'

const stages=['Credential selected','Witness prepared','Circuit executed','Proof generated','Proof verified','Report submitted']
export function useLedger(){
 const [state,set]=useState({receipts:[],draft:null,pending:null})
 const [busy,lock]=useState(false),[status,tell]=useState(''),[error,fail]=useState(''),[step,advance]=useState(-1)
 const [loaded,ready]=useState(false)
 const revision=useRef(0)
 async function refresh(){
  const request=++revision.current
  try{
   const data=await readLab()
   if(request!==revision.current)return
   emit({type:data.pending?.report?.proof&&Number.isFinite(data.pending.verifyMs)?'proof.verified':data.draft?'credential.selected':'proof.reset'})
   set(data);ready(true);fail('');tell('')
   advance(data.pending?4:data.draft?0:-1)
  }catch(e){if(request===revision.current)fail(e.message)}
 }
 useEffect(()=>{
  if(busy)return
  let timer
  const sync=()=>{clearTimeout(timer);if(!document.hidden)timer=setTimeout(refresh,120)}
  if(!loaded)refresh()
  window.addEventListener('focus',sync)
  document.addEventListener('visibilitychange',sync)
  return ()=>{clearTimeout(timer);window.removeEventListener('focus',sync);document.removeEventListener('visibilitychange',sync)}
 },[busy,loaded])
 async function execute(action){
  if(busy||!state.draft)return
  revision.current++
  emit({type:action==='prove'?'credential.selected':'verification.started'})
  lock(true);fail('');tell(hosted?'Preparing browser worker…':action==='prove'?'Preparing local prover…':'Checking the selected proof…')
  try{
   let verified=false
   const result=await perform(action,state.draft.id,stage=>{
    if(stage==='Proof verified')verified=true
    if(action==='prove'||stage==='Verifying proof')announce(stage)
    tell(stage)
    const idx=stages.indexOf(stage)
    if(idx>=0&&idx<4)advance(action==='submit'?4:idx)
   })
   if(!result)throw Error('No operation receipt returned. Refresh before retrying.')
   if(!verified||!result.report?.proof||!Number.isFinite(result.verifyMs))throw Error('Verification did not complete.')
   advance(action==='submit'?5:4)
   emit({type:'proof.verified'})
   if(action==='submit'){
    emit({type:'report.submitted'})
    emit({type:'registry.updated'})
    set({draft:null,pending:null,receipts:[result,...state.receipts]})
    tell(hosted?'Report saved in this tab. No external submission.':'Report '+result.id+' recorded. Awaiting review.')
   }else{
    set({...state,pending:result})
    tell(hosted?'Verified in this browser. Save a report in this tab to finish.':'Proof verified locally and on Anvil. Ready to submit.')
   }
  }catch(e){
   emit({type:/already reported|duplicate report/i.test(e.message)?'report.duplicate':action==='submit'?'report.rejected':'proof.rejected'})
   fail(e.message)
  }finally{lock(false)}
 }
 return {...state,loaded,step,status,error,busy,refresh,execute}
}
export function PaymentLab({ledger:l,disabled}){
 const {draft:d,pending:r,step}=l
 return <div className="panel connected">
  <div className="between"><strong>{d?'Selected payment':'Payment reporting'}</strong><a href={d?'/sandbox#explorer':'/sandbox'}>{d?'Change payment':'Choose payment'} ↗</a></div>
  {!l.loaded&&!l.error?<p>Loading the local ledger…</p>:d?<div>
   <p className="summaryLine">{d.sender.slice(6,9)} → {d.recipient.slice(6,9)} · ₹{(d.amount/100).toFixed(2)} · Synthetic</p>
   <details><summary>Private payment details</summary><code>{d.sender} → {d.recipient}</code><code>{d.id}</code></details>
  </div>:<p>{step===5?(hosted?'Report saved in this tab.':'Submission complete.'):'Send a simulated payment, then select its receipt in the transaction explorer.'}</p>}
  <ProofFormation/>
  {(d||step===5)&&<ol className="steps">{stages.map((name,i)=><li className={i<=step?'passed':''} key={name}>{i<=step?'✓':i+1} {hosted&&i===5?'Report saved in tab':name}</li>)}</ol>}
  {r&&<details><summary>Verified proof · {r.proveMs} ms proving · {r.verifyMs} ms verification</summary>
   <p>Public signals in order: nullifier, recipient commitment, binding, issuer root and relay context.</p>
   <pre>{JSON.stringify(r.report,null,2)}</pre></details>}
  <div className="actions">
   {d&&<button className="btn" disabled={disabled||l.busy} onClick={()=>l.execute(r?'submit':'prove')}>{r?<ShieldCheck/>:<ScanLine/>}{l.busy?'Working…':r?(hosted?'Save session report':'Submit report'):'Generate payment proof'}</button>}
   {step===5&&<a className="btn" href="#dashboard">View receipt <ArrowUpRight/></a>}
   <button className="btn alt" disabled={l.busy} onClick={l.refresh}>Refresh selection</button>
  </div>
  <p role="status" className={l.error?'error':''}>{l.error||l.status}</p>
  <p>{hosted?'Tab-only demo. Your browser signs and proves synthetic payments. No blockchain transaction is sent.':'The local simulator holds the witness. Anvil receives the proof and five public signals.'} A report is an allegation, not a finding of fraud.</p>
 </div>
}
export function Registry({ledger:l}){
 return <div className="panel connected">
  <div className="between"><strong>{hosted?'Tab reports':'Sandbox reports'} · {l.receipts.length}</strong><a href="/sandbox">Payment sandbox ↗</a></div>
  {!l.receipts.length&&<p>{l.error||(!l.loaded?'Reading registry…':'No reports yet. The Phase I examples below use a separate registry.')}</p>}
  {l.receipts.map(r=><details key={r.id}><summary>{r.id} · {r.status} · {r.review}</summary>
   <p>{new Date(r.at).toISOString()} · {r.gas!=null?r.gas+' gas · ':''} {r.verifyMs} ms verification</p>
   <pre>{JSON.stringify(r,null,2)}</pre></details>)}
  <a className="row" href="#lab">{l.pending?'Review verified proof':l.draft?'Prove selected payment':'Open proof lab'} ↓</a>
 </div>
}
